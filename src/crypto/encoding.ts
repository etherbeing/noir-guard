/**
 * Converts raw bytes into a base64 string so binary data can be stored in JSON safely.
 *
 * @param buffer Binary data to encode.
 * @returns A base64 string representation of the same bytes.
 */
export function encodeBase64(buffer: ArrayBuffer | ArrayBufferView): string {
  let binary = '';
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer as ArrayBuffer);
  for (let index = 0; index < bytes.byteLength; index += 1) {
    binary += String.fromCharCode(bytes[index]);
  }
  return btoa(binary);
}

/**
 * Converts a base64 string back into raw bytes.
 *
 * @param base64 The base64 text to decode.
 * @returns The original binary content as an `ArrayBuffer`.
 */
export function decodeBase64(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes.buffer;
}

/**
 * Packages an AES-GCM initialization vector together with its ciphertext.
 *
 * @param iv The random IV used during encryption.
 * @param ciphertext The encrypted output bytes.
 * @returns A compact string that can be stored in JSON.
 */
export function packAesPayload(iv: Uint8Array, ciphertext: ArrayBuffer): string {
  return `${encodeBase64(iv)}:${encodeBase64(ciphertext)}`;
}

/**
 * Splits a stored AES payload back into the IV and ciphertext pieces needed for decryption.
 *
 * @param payload The packed `iv:ciphertext` string.
 * @returns The extracted IV and ciphertext bytes.
 * @throws When the payload is malformed.
 */
export function unpackAesPayload(payload: string): { iv: Uint8Array; ciphertext: ArrayBuffer } {
  const [ivb64, cipherb64] = payload.split(':');
  if (!ivb64 || !cipherb64) {
    throw new Error('Invalid payload format');
  }

  return {
    iv: new Uint8Array(decodeBase64(ivb64)),
    ciphertext: decodeBase64(cipherb64)
  };
}
