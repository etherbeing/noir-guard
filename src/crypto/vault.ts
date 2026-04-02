import { Vault } from '../models';
import {
  decryptPrivateKey,
  encryptPrivateKey,
  exportKeyData,
  generateAsymmetricKeypair,
  importStoredPublicKey,
  unwrapVaultKeyWithEcdh,
  unwrapVaultKeyWithRsa,
  wrapVaultKeyWithEcdh,
  wrapVaultKeyWithRsa
} from './asymmetric';
import { decryptVault, deriveKey, encryptVault, generateSymmetricKey } from './symmetric';
import { AsymmetricVaultConfig, AsymmetricVaultSession, StoredVaultEnvelope } from './types';

type PersistVaultOptions = {
  includeKeyParams?: boolean;
};

/**
 * Creates a brand-new asymmetric vault payload and returns the live session keys needed in memory.
 *
 * @param vault The starting vault content to store.
 * @param passphrase The passphrase chosen by the user.
 * @param config The asymmetric algorithm configuration chosen by the user.
 * @returns The serialized vault payload plus the in-memory session state.
 */
export async function createAsymmetricVault(
  vault: Vault,
  passphrase: string,
  config: AsymmetricVaultConfig,
  options: PersistVaultOptions = {}
): Promise<{ payload: string; session: AsymmetricVaultSession }> {
  const { includeKeyParams = true } = options;
  const passphraseKey = await deriveKey(passphrase);
  const vaultKey = await generateSymmetricKey();
  const keypair = await generateAsymmetricKeypair(config);
  const encryptedPayload = await encryptPrivateKey(keypair.privateKey, passphraseKey);
  const publicKeyData = await exportKeyData(keypair.publicKey, 'spki');

  let wrappedVaultKey = '';
  let ephemeralPublicKey: string | undefined;
  if (config.algorithm === 'rsa-oaep') {
    wrappedVaultKey = await wrapVaultKeyWithRsa(keypair.publicKey, vaultKey);
  } else {
    const wrapped = await wrapVaultKeyWithEcdh(keypair.publicKey, vaultKey, config.algorithm);
    wrappedVaultKey = wrapped.wrappedVaultKey;
    ephemeralPublicKey = wrapped.ephemeralPublicKey;
  }

  const vaultPayload = await encryptVault(vault, vaultKey);
  const storedPayload: StoredVaultEnvelope = {
    version: 2,
    type: 'asymmetric-vault',
    algorithm: includeKeyParams ? config.algorithm : undefined,
    keySize: includeKeyParams ? config.keySize : undefined,
    encryptedPayload,
    publicKey: publicKeyData,
    wrappedVaultKey,
    ephemeralPublicKey,
    vaultPayload
  };

  return {
    payload: JSON.stringify(storedPayload),
    session: {
      vaultKey,
      publicKey: keypair.publicKey,
      privateKey: keypair.privateKey,
      encryptedPayload,
      publicKeyData,
      algorithm: config.algorithm,
      keySize: config.keySize
    }
  };
}

/**
 * Unlocks a stored asymmetric vault payload using the user's passphrase.
 *
 * @param payload The serialized stored vault payload.
 * @param passphrase The passphrase entered by the user.
 * @returns The decrypted vault plus the live cryptographic session state.
 */
export async function unlockAsymmetricVault(
  payload: string,
  passphrase: string,
  fallbackConfig?: AsymmetricVaultConfig
): Promise<{ vault: Vault; session: AsymmetricVaultSession }> {
  const storedPayload = JSON.parse(payload) as StoredVaultEnvelope;
  const algorithm = storedPayload.algorithm ?? fallbackConfig?.algorithm;
  const keySize = storedPayload.keySize ?? fallbackConfig?.keySize;
  if (!algorithm || !keySize) {
    throw new Error('Missing key parameters for this vault payload.');
  }
  const passphraseKey = await deriveKey(passphrase);
  const privateKey = await decryptPrivateKey(
    storedPayload.encryptedPayload ?? storedPayload.encryptedPrivateKey ?? '',
    passphraseKey,
    algorithm,
    keySize
  );
  const publicKey = await importStoredPublicKey(algorithm, storedPayload.publicKey, keySize);

  const vaultKey = algorithm === 'rsa-oaep'
    ? await unwrapVaultKeyWithRsa(privateKey, storedPayload.wrappedVaultKey)
    : await unwrapVaultKeyWithEcdh(
        privateKey,
        storedPayload.wrappedVaultKey,
        storedPayload.ephemeralPublicKey ?? '',
        algorithm
      );

  const vault = await decryptVault(storedPayload.vaultPayload, vaultKey);
  return {
    vault,
    session: {
      vaultKey,
      publicKey,
      privateKey,
      encryptedPayload: storedPayload.encryptedPayload ?? storedPayload.encryptedPrivateKey ?? '',
      publicKeyData: storedPayload.publicKey,
      algorithm,
      keySize
    }
  };
}

/**
 * Re-encrypts the current vault state using an existing live session.
 *
 * @param vault The latest in-memory vault state.
 * @param session The active session containing the already-unlocked keys.
 * @returns A fresh serialized payload ready to save in storage.
 */
export async function persistAsymmetricVault(
  vault: Vault,
  session: AsymmetricVaultSession,
  options: PersistVaultOptions = {}
): Promise<string> {
  const { includeKeyParams = true } = options;
  const vaultPayload = await encryptVault(vault, session.vaultKey);
  if (session.algorithm === 'rsa-oaep') {
    return JSON.stringify({
      version: 2,
      type: 'asymmetric-vault',
      algorithm: includeKeyParams ? session.algorithm : undefined,
      keySize: includeKeyParams ? session.keySize : undefined,
      encryptedPayload: session.encryptedPayload,
      publicKey: session.publicKeyData,
      wrappedVaultKey: await wrapVaultKeyWithRsa(session.publicKey, session.vaultKey),
      vaultPayload
    } satisfies StoredVaultEnvelope);
  }

  const wrapped = await wrapVaultKeyWithEcdh(session.publicKey, session.vaultKey, session.algorithm);
  return JSON.stringify({
    version: 2,
    type: 'asymmetric-vault',
    algorithm: includeKeyParams ? session.algorithm : undefined,
    keySize: includeKeyParams ? session.keySize : undefined,
    encryptedPayload: session.encryptedPayload,
    publicKey: session.publicKeyData,
    wrappedVaultKey: wrapped.wrappedVaultKey,
    ephemeralPublicKey: wrapped.ephemeralPublicKey,
    vaultPayload
  } satisfies StoredVaultEnvelope);
}

/**
 * Checks whether a stored string looks like a version 2 asymmetric vault payload.
 *
 * @param payload The raw stored text to inspect.
 * @returns `true` when the payload matches the expected asymmetric vault shape.
 */
export function isAsymmetricVaultPayload(payload: string): boolean {
  try {
    const parsed = JSON.parse(payload) as Partial<StoredVaultEnvelope>;
    return parsed?.type === 'asymmetric-vault' && parsed?.version === 2;
  } catch {
    return false;
  }
}
