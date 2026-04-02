import { SupportedAsymmetricVaultAlgorithm } from './types';

/**
 * Shared text encoder used to convert human-readable strings into bytes.
 */
export const encoder = new TextEncoder();

/**
 * Shared text decoder used to convert bytes back into readable text.
 */
export const decoder = new TextDecoder();

/**
 * Legacy salt kept stable so existing passphrase-derived keys remain unlockable.
 */
export const LEGACY_SALT = encoder.encode('noir-guard-salt');

/**
 * Maps each ECDH algorithm label to the Web Crypto named curve it needs.
 */
export const CURVE_BY_ALGORITHM: Record<Exclude<SupportedAsymmetricVaultAlgorithm, 'rsa-oaep'>, NamedCurve> = {
  'ecdh-p256': 'P-256',
  'ecdh-p384': 'P-384',
  'ecdh-p521': 'P-521'
};
