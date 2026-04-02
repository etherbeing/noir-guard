/**
 * The asymmetric algorithms the vault can actually use for protecting its main key.
 *
 * `rsa-oaep` encrypts the vault key directly.
 * The `ecdh-*` variants derive a shared wrapping key first, then protect the vault key with it.
 */
export type SupportedAsymmetricVaultAlgorithm = 'rsa-oaep' | 'ecdh-p256' | 'ecdh-p384' | 'ecdh-p521';

/**
 * The choices shown to the user during vault creation.
 *
 * `dsa` is intentionally kept as a visible choice so the UI can explain why it is not available
 * for vault encryption. DSA is a signing algorithm, not an encryption algorithm.
 */
export type VaultAlgorithmChoice = SupportedAsymmetricVaultAlgorithm | 'dsa';

/**
 * Human-readable configuration describing how a new asymmetric vault should be created.
 */
export type AsymmetricVaultConfig = {
  /**
   * Which asymmetric algorithm family should protect the vault key.
   */
  algorithm: SupportedAsymmetricVaultAlgorithm;
  /**
   * The selected key size or curve strength label represented as a number.
   */
  keySize: number;
};

/**
 * The live cryptographic materials we keep in memory after a vault is created or unlocked.
 */
export type AsymmetricVaultSession = {
  /**
   * The symmetric AES key that actually encrypts the vault contents.
   */
  vaultKey: CryptoKey;
  /**
   * The public half of the asymmetric key pair.
   */
  publicKey: CryptoKey;
  /**
   * The private half of the asymmetric key pair.
   */
  privateKey: CryptoKey;
  /**
   * The encrypted key material payload that protects the private key bytes at rest.
   */
  encryptedPayload: string;
  /**
   * The exported public key encoded as base64 so it can be stored or shared easily.
   */
  publicKeyData: string;
  /**
   * The asymmetric algorithm used for this vault session.
   */
  algorithm: SupportedAsymmetricVaultAlgorithm;
  /**
   * The selected key size or curve strength label.
   */
  keySize: number;
};

/**
 * The serialized structure saved in storage for version 2 asymmetric vaults.
 */
export type StoredVaultEnvelope = {
  /**
   * Payload format version so future migrations can tell formats apart safely.
   */
  version: 2;
  /**
   * A type marker used to recognize asymmetric vault payloads.
   */
  type: 'asymmetric-vault';
  /**
   * Which asymmetric algorithm protects the wrapped vault key.
   * This may be omitted from exported backups if the user chooses to keep key parameters out of the file.
   */
  algorithm?: SupportedAsymmetricVaultAlgorithm;
  /**
   * The selected key size or curve strength label.
   * This may be omitted from exported backups if the user chooses to keep key parameters out of the file.
   */
  keySize?: number;
  /**
   * The encrypted key material needed to reopen the vault later.
   */
  encryptedPayload: string;
  /**
   * Legacy field kept only so older backups remain readable.
   */
  encryptedPrivateKey?: string;
  /**
   * The public key encoded as base64.
   */
  publicKey: string;
  /**
   * The vault AES key after being wrapped by the asymmetric scheme.
   */
  wrappedVaultKey: string;
  /**
   * Reserved for compatibility with older wrappers.
   */
  wrappingIv?: string;
  /**
   * The temporary ECDH public key used when the vault key is wrapped with ECDH.
   */
  ephemeralPublicKey?: string;
  /**
   * The encrypted vault contents.
   */
  vaultPayload: string;
};
