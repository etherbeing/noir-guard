/**
 * Public crypto module for Noir Guard.
 *
 * The exports here are intentionally grouped so the rest of the app can keep one stable import
 * path while the internal crypto code stays split into smaller, easier-to-review files.
 */
export type {
  AsymmetricVaultConfig,
  AsymmetricVaultSession,
  StoredVaultEnvelope,
  SupportedAsymmetricVaultAlgorithm,
  VaultAlgorithmChoice
} from './types';

export {
  decryptWithPrivateKey,
  decryptPrivateKey,
  encryptPrivateKey,
  encryptWithPublicKey,
  exportPublicKey,
  generateAsymmetricKeypair,
  generateRSAKeypair,
  getCurve,
  importPublicKey,
  importStoredPublicKey,
  unwrapVaultKeyWithEcdh,
  unwrapVaultKeyWithRsa,
  wrapVaultKeyWithEcdh,
  wrapVaultKeyWithRsa
} from './asymmetric';

export {
  decodeBase64,
  encodeBase64,
  packAesPayload,
  unpackAesPayload
} from './encoding';

export {
  decryptBytes,
  decryptVault,
  deriveKey,
  encryptBytes,
  encryptVault,
  exportSymmetricKey,
  generateSymmetricKey,
  importSymmetricKey
} from './symmetric';

export {
  createAsymmetricVault,
  isAsymmetricVaultPayload,
  persistAsymmetricVault,
  unlockAsymmetricVault
} from './vault';

export {
  decryptSharedCredentials,
  encryptCredentialsForSharing
} from './sharing';
