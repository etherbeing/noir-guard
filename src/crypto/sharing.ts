import { VaultCredential } from '../models';
import { decodeBase64, encodeBase64 } from './encoding';
import {
  decryptWithPrivateKey,
  encryptWithPublicKey
} from './asymmetric';
import {
  exportSymmetricKey,
  generateSymmetricKey,
  importSymmetricKey
} from './symmetric';

/**
 * Encrypts credentials for sharing with another user's public key.
 *
 * In plain terms:
 * 1. Create a random AES key for this one share operation.
 * 2. Encrypt the credentials with that AES key.
 * 3. Encrypt the AES key with the recipient's RSA public key.
 *
 * @param credentials The credentials that should be shared.
 * @param recipientPublicKey The recipient's RSA public key.
 * @returns A JSON payload that can be downloaded and sent safely.
 */
export async function encryptCredentialsForSharing(
  credentials: VaultCredential[],
  recipientPublicKey: CryptoKey
): Promise<string> {
  const symmetricKey = await generateSymmetricKey();
  const credentialsJson = JSON.stringify(credentials);
  const encodedCredentials = new TextEncoder().encode(credentialsJson);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encryptedCredentials = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    symmetricKey,
    encodedCredentials
  );

  const symmetricKeyBase64 = await exportSymmetricKey(symmetricKey);
  const encryptedSymmetricKey = await encryptWithPublicKey(symmetricKeyBase64, recipientPublicKey);

  return JSON.stringify({
    encryptedSymmetricKey,
    iv: encodeBase64(iv),
    encryptedCredentials: encodeBase64(encryptedCredentials),
    timestamp: new Date().toISOString()
  });
}

/**
 * Decrypts a shared credential package using the recipient's RSA private key.
 *
 * @param payloadJson The downloaded shared payload.
 * @param privateKey The recipient's RSA private key.
 * @returns The decrypted list of shared credentials.
 */
export async function decryptSharedCredentials(
  payloadJson: string,
  privateKey: CryptoKey
): Promise<VaultCredential[]> {
  const payload = JSON.parse(payloadJson);
  const symmetricKeyBase64 = await decryptWithPrivateKey(payload.encryptedSymmetricKey, privateKey);
  const symmetricKey = await importSymmetricKey(symmetricKeyBase64);
  const iv = new Uint8Array(decodeBase64(payload.iv));
  const encryptedCredentials = decodeBase64(payload.encryptedCredentials);
  const decryptedCredentials = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    symmetricKey,
    encryptedCredentials
  );

  return JSON.parse(new TextDecoder().decode(decryptedCredentials));
}
