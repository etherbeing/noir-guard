import { Vault } from '../models';
import { decoder, encoder, LEGACY_SALT } from './constants';
import { packAesPayload, unpackAesPayload } from './encoding';

/**
 * Copies a byte view into a plain `ArrayBuffer` so strict TypeScript Web Crypto typings accept it.
 *
 * @param bytes The byte view to normalize.
 * @returns A standalone `ArrayBuffer` containing the same bytes.
 */
function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return Uint8Array.from(bytes).buffer as ArrayBuffer;
}

/**
 * Derives a reusable AES key from the user's vault passphrase.
 *
 * In simple terms: we stretch the passphrase with PBKDF2 so it becomes much harder to brute-force.
 *
 * @param passphrase The password the user types to protect or unlock the vault.
 * @returns A Web Crypto AES-GCM key suitable for encrypting secrets.
 */
export async function deriveKey(passphrase: string): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: LEGACY_SALT,
      iterations: 150000,
      hash: 'SHA-256'
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Creates a fresh random AES key.
 *
 * This key is the main lock used to encrypt the vault contents themselves.
 *
 * @returns A new AES-GCM key.
 */
export async function generateSymmetricKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  ) as Promise<CryptoKey>;
}

/**
 * Exports an AES key as base64 so it can be wrapped, stored, or transported.
 *
 * @param key The AES key to export.
 * @returns The raw key bytes encoded as base64.
 */
export async function exportSymmetricKey(key: CryptoKey): Promise<string> {
  const exported = await crypto.subtle.exportKey('raw', key);
  return btoa(String.fromCharCode(...new Uint8Array(exported)));
}

/**
 * Restores a previously exported AES key from base64.
 *
 * @param keyData The base64-encoded raw AES key.
 * @returns A usable AES-GCM key.
 */
export async function importSymmetricKey(keyData: string): Promise<CryptoKey> {
  const keyBuffer = Uint8Array.from(atob(keyData), (character) => character.charCodeAt(0)).buffer;
  return crypto.subtle.importKey(
    'raw',
    keyBuffer,
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypts arbitrary bytes with AES-GCM and returns a storage-friendly payload.
 *
 * @param bytes The raw content to protect.
 * @param key The AES key used for encryption.
 * @returns A packed `iv:ciphertext` string.
 */
export async function encryptBytes(bytes: ArrayBuffer | Uint8Array, key: CryptoKey): Promise<string> {
  const iv = Uint8Array.from(crypto.getRandomValues(new Uint8Array(12)));
  const source = bytes instanceof Uint8Array ? Uint8Array.from(bytes) : new Uint8Array(bytes);
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, source);
  return packAesPayload(iv, cipher);
}

/**
 * Decrypts a packed AES payload back into raw bytes.
 *
 * @param payload The packed `iv:ciphertext` string.
 * @param key The AES key used during encryption.
 * @returns The decrypted raw bytes.
 */
export async function decryptBytes(payload: string, key: CryptoKey): Promise<ArrayBuffer> {
  const { iv, ciphertext } = unpackAesPayload(payload);
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv: toArrayBuffer(iv) }, key, ciphertext);
}

/**
 * Encrypts the full vault object so it can be stored safely.
 *
 * @param vault The folders and credentials currently in the vault.
 * @param key The AES key that should lock the vault contents.
 * @returns A packed encrypted payload.
 */
export async function encryptVault(vault: Vault, key: CryptoKey): Promise<string> {
  const data = encoder.encode(JSON.stringify(vault));
  const iv = Uint8Array.from(crypto.getRandomValues(new Uint8Array(12)));
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data);
  return packAesPayload(iv, cipher);
}

/**
 * Decrypts a stored vault payload back into a normal JavaScript object.
 *
 * @param payload The packed encrypted vault payload.
 * @param key The AES key that can unlock the payload.
 * @returns The decrypted vault data.
 */
export async function decryptVault(payload: string, key: CryptoKey): Promise<Vault> {
  const { iv, ciphertext } = unpackAesPayload(payload);
  const clear = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: toArrayBuffer(iv) }, key, ciphertext);
  return JSON.parse(decoder.decode(clear));
}
