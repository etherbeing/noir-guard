import { CURVE_BY_ALGORITHM } from './constants';
import { decodeBase64, encodeBase64 } from './encoding';
import { decryptBytes, encryptBytes, generateSymmetricKey } from './symmetric';
import { AsymmetricVaultConfig, SupportedAsymmetricVaultAlgorithm } from './types';

/**
 * Resolves the Web Crypto curve name for an ECDH vault algorithm.
 *
 * @param algorithm The selected asymmetric vault algorithm.
 * @returns The named curve, or `null` for RSA because RSA does not use curves.
 */
export function getCurve(algorithm: SupportedAsymmetricVaultAlgorithm): NamedCurve | null {
  return algorithm === 'rsa-oaep' ? null : CURVE_BY_ALGORITHM[algorithm];
}

/**
 * Exports a CryptoKey into base64 text so it can be persisted.
 *
 * @param key The key to export.
 * @param format The export format required by Web Crypto.
 * @returns Base64-encoded key bytes.
 */
export async function exportKeyData(key: CryptoKey, format: 'raw' | 'spki' | 'pkcs8'): Promise<string> {
  const exported = await crypto.subtle.exportKey(format, key);
  return encodeBase64(exported);
}

/**
 * Generates a public/private key pair for protecting the vault key.
 *
 * @param config The asymmetric algorithm and size selected by the user.
 * @returns A new key pair suitable for the chosen algorithm.
 */
export async function generateAsymmetricKeypair(config: AsymmetricVaultConfig): Promise<CryptoKeyPair> {
  if (config.algorithm === 'rsa-oaep') {
    return crypto.subtle.generateKey(
      {
        name: 'RSA-OAEP',
        modulusLength: config.keySize,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: 'SHA-256'
      },
      true,
      ['encrypt', 'decrypt']
    ) as Promise<CryptoKeyPair>;
  }

  return crypto.subtle.generateKey(
    {
      name: 'ECDH',
      namedCurve: getCurve(config.algorithm)!
    },
    true,
    ['deriveKey']
  ) as Promise<CryptoKeyPair>;
}

/**
 * Wraps the vault AES key with RSA-OAEP.
 *
 * @param publicKey The RSA public key that will protect the vault key.
 * @param vaultKey The AES vault key to wrap.
 * @returns The wrapped vault key as base64.
 */
export async function wrapVaultKeyWithRsa(publicKey: CryptoKey, vaultKey: CryptoKey): Promise<string> {
  const rawVaultKey = await crypto.subtle.exportKey('raw', vaultKey);
  const encrypted = await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, publicKey, rawVaultKey);
  return encodeBase64(encrypted);
}

/**
 * Unwraps an RSA-protected vault AES key.
 *
 * @param privateKey The RSA private key that can recover the vault key.
 * @param wrappedVaultKey The wrapped vault key in base64 form.
 * @returns The restored AES vault key.
 */
export async function unwrapVaultKeyWithRsa(privateKey: CryptoKey, wrappedVaultKey: string): Promise<CryptoKey> {
  const rawVaultKey = await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, privateKey, decodeBase64(wrappedVaultKey));
  return crypto.subtle.importKey('raw', rawVaultKey, { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
}

/**
 * Creates temporary ECDH material used to derive a one-time wrapping key.
 *
 * @param publicKey The long-term recipient public key.
 * @param algorithm The selected ECDH vault algorithm.
 * @returns The temporary public key plus the derived AES wrapping key.
 */
export async function createEcdhWrappingMaterial(
  publicKey: CryptoKey,
  algorithm: Exclude<SupportedAsymmetricVaultAlgorithm, 'rsa-oaep'>
): Promise<{ ephemeralPublicKey: string; wrappingKey: CryptoKey }> {
  const ephemeralPair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: getCurve(algorithm)! },
    true,
    ['deriveKey']
  ) as CryptoKeyPair;
  const wrappingKey = await crypto.subtle.deriveKey(
    {
      name: 'ECDH',
      public: publicKey
    },
    ephemeralPair.privateKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );

  return {
    ephemeralPublicKey: await exportKeyData(ephemeralPair.publicKey, 'spki'),
    wrappingKey
  };
}

/**
 * Wraps the vault AES key with a temporary ECDH-derived AES key.
 *
 * @param publicKey The stored vault public key.
 * @param vaultKey The AES vault key to protect.
 * @param algorithm Which ECDH curve family should be used.
 * @returns The wrapped key plus the temporary public key needed for unwrapping.
 */
export async function wrapVaultKeyWithEcdh(
  publicKey: CryptoKey,
  vaultKey: CryptoKey,
  algorithm: Exclude<SupportedAsymmetricVaultAlgorithm, 'rsa-oaep'>
): Promise<{ wrappedVaultKey: string; ephemeralPublicKey: string }> {
  const { ephemeralPublicKey, wrappingKey } = await createEcdhWrappingMaterial(publicKey, algorithm);
  const rawVaultKey = await crypto.subtle.exportKey('raw', vaultKey);
  return {
    wrappedVaultKey: await encryptBytes(rawVaultKey, wrappingKey),
    ephemeralPublicKey
  };
}

/**
 * Recreates the one-time ECDH wrapping key and unwraps the vault AES key.
 *
 * @param privateKey The vault private key.
 * @param wrappedVaultKey The wrapped AES vault key.
 * @param ephemeralPublicKeyData The temporary public key saved during wrapping.
 * @param algorithm Which ECDH curve family should be used.
 * @returns The restored AES vault key.
 */
export async function unwrapVaultKeyWithEcdh(
  privateKey: CryptoKey,
  wrappedVaultKey: string,
  ephemeralPublicKeyData: string,
  algorithm: Exclude<SupportedAsymmetricVaultAlgorithm, 'rsa-oaep'>
): Promise<CryptoKey> {
  const ephemeralPublicKey = await crypto.subtle.importKey(
    'spki',
    decodeBase64(ephemeralPublicKeyData),
    { name: 'ECDH', namedCurve: getCurve(algorithm)! },
    true,
    []
  );
  const wrappingKey = await crypto.subtle.deriveKey(
    { name: 'ECDH', public: ephemeralPublicKey },
    privateKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
  const rawVaultKey = await decryptBytes(wrappedVaultKey, wrappingKey);
  return crypto.subtle.importKey('raw', rawVaultKey, { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
}

/**
 * Encrypts a private key with the passphrase-derived AES key.
 *
 * @param privateKey The private key to protect.
 * @param passphraseKey The AES key derived from the user's passphrase.
 * @returns An encrypted payload containing the private key bytes.
 */
export async function encryptPrivateKey(privateKey: CryptoKey, passphraseKey: CryptoKey): Promise<string> {
  const exported = await crypto.subtle.exportKey('pkcs8', privateKey);
  return encryptBytes(exported, passphraseKey);
}

/**
 * Decrypts a stored private key back into a usable `CryptoKey`.
 *
 * @param encryptedPrivateKey The encrypted private key payload.
 * @param passphraseKey The AES key derived from the user's passphrase.
 * @param algorithm Which asymmetric algorithm the private key belongs to.
 * @param keySize The selected key size or curve strength label.
 * @returns The restored private key.
 */
export async function decryptPrivateKey(
  encryptedPrivateKey: string,
  passphraseKey: CryptoKey,
  algorithm: SupportedAsymmetricVaultAlgorithm,
  keySize: number
): Promise<CryptoKey> {
  const privateKeyData = await decryptBytes(encryptedPrivateKey, passphraseKey);
  if (algorithm === 'rsa-oaep') {
    return crypto.subtle.importKey(
      'pkcs8',
      privateKeyData,
      {
        name: 'RSA-OAEP',
        hash: 'SHA-256'
      },
      true,
      ['decrypt']
    );
  }

  return crypto.subtle.importKey(
    'pkcs8',
    privateKeyData,
    {
      name: 'ECDH',
      namedCurve: getCurve(algorithm)!
    },
    true,
    ['deriveKey']
  );
}

/**
 * Restores the public key saved in the vault payload.
 *
 * @param algorithm Which asymmetric algorithm the public key belongs to.
 * @param publicKeyData Base64-encoded public key data.
 * @param keySize The selected key size or curve strength label.
 * @returns The restored public key.
 */
export async function importStoredPublicKey(
  algorithm: SupportedAsymmetricVaultAlgorithm,
  publicKeyData: string,
  keySize: number
): Promise<CryptoKey> {
  if (algorithm === 'rsa-oaep') {
    return crypto.subtle.importKey(
      'spki',
      decodeBase64(publicKeyData),
      {
        name: 'RSA-OAEP',
        hash: 'SHA-256'
      },
      true,
      ['encrypt']
    );
  }

  return crypto.subtle.importKey(
    'spki',
    decodeBase64(publicKeyData),
    { name: 'ECDH', namedCurve: getCurve(algorithm)! },
    true,
    []
  );
}

/**
 * Generates a default RSA key pair for the credential-sharing feature.
 *
 * @returns A new RSA public/private key pair.
 */
export async function generateRSAKeypair(): Promise<{ publicKey: CryptoKey; privateKey: CryptoKey }> {
  return crypto.subtle.generateKey(
    {
      name: 'RSA-OAEP',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256'
    },
    true,
    ['encrypt', 'decrypt']
  ) as Promise<{ publicKey: CryptoKey; privateKey: CryptoKey }>;
}

/**
 * Exports an RSA public key for sharing with other users.
 *
 * @param key The public key to export.
 * @returns A base64 string that can be copied and shared.
 */
export async function exportPublicKey(key: CryptoKey): Promise<string> {
  return exportKeyData(key, 'spki');
}

/**
 * Imports a shared RSA public key from base64 text.
 *
 * @param keyData The base64-encoded public key.
 * @returns A usable RSA public key for encryption.
 */
export async function importPublicKey(keyData: string): Promise<CryptoKey> {
  const keyBuffer = decodeBase64(keyData);
  return crypto.subtle.importKey(
    'spki',
    keyBuffer,
    {
      name: 'RSA-OAEP',
      hash: 'SHA-256'
    },
    true,
    ['encrypt']
  );
}

/**
 * Encrypts a small piece of text with an RSA public key.
 *
 * @param data The readable text to encrypt.
 * @param publicKey The recipient's RSA public key.
 * @returns Base64 encrypted text.
 */
export async function encryptWithPublicKey(data: string, publicKey: CryptoKey): Promise<string> {
  const encodedData = new TextEncoder().encode(data);
  const encrypted = await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, publicKey, encodedData);
  return encodeBase64(encrypted);
}

/**
 * Decrypts RSA-encrypted text back into readable form.
 *
 * @param encryptedData The base64 encrypted text.
 * @param privateKey The matching RSA private key.
 * @returns The original readable text.
 */
export async function decryptWithPrivateKey(encryptedData: string, privateKey: CryptoKey): Promise<string> {
  const encryptedBuffer = decodeBase64(encryptedData);
  const decrypted = await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, privateKey, encryptedBuffer);
  return new TextDecoder().decode(decrypted);
}
