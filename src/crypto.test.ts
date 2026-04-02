import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  deriveKey,
  encryptVault,
  decryptVault,
  generateRSAKeypair,
  exportPublicKey,
  importPublicKey,
  encryptCredentialsForSharing,
  decryptSharedCredentials
} from './crypto'
import { Vault, VaultCredential } from './models'

// Mock the Web Crypto API
const mockCrypto = {
  subtle: {
    importKey: vi.fn(),
    deriveKey: vi.fn(),
    encrypt: vi.fn(),
    decrypt: vi.fn(),
    generateKey: vi.fn(),
    exportKey: vi.fn()
  },
  getRandomValues: vi.fn()
}

Object.defineProperty(window, 'crypto', {
  value: mockCrypto
})

describe('crypto', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('deriveKey', () => {
    it('derives a key from passphrase', async () => {
      const mockKey = {} as CryptoKey
      mockCrypto.subtle.importKey.mockResolvedValue('baseKey')
      mockCrypto.subtle.deriveKey.mockResolvedValue(mockKey)

      const result = await deriveKey('test-passphrase')

      const [format, passphraseBytes, algorithm, extractable, keyUsages] = mockCrypto.subtle.importKey.mock.calls[0]
      expect(format).toBe('raw')
      expect(ArrayBuffer.isView(passphraseBytes)).toBe(true)
      expect(Array.from(passphraseBytes)).toEqual([116, 101, 115, 116, 45, 112, 97, 115, 115, 112, 104, 114, 97, 115, 101])
      expect(algorithm).toEqual({ name: 'PBKDF2' })
      expect(extractable).toBe(false)
      expect(keyUsages).toEqual(['deriveKey'])
      expect(mockCrypto.subtle.deriveKey).toHaveBeenCalled()
      expect(result).toBe(mockKey)
    })
  })

  describe('encryptVault', () => {
    it('encrypts vault data', async () => {
      const mockKey = {} as CryptoKey
      const mockCipher = new ArrayBuffer(8)
      const mockIv = new Uint8Array(12)

      mockCrypto.getRandomValues.mockReturnValue(mockIv)
      mockCrypto.subtle.encrypt.mockResolvedValue(mockCipher)

      const vault: Vault = {
        folders: [{ id: 'root', name: 'Root', parentId: null }],
        credentials: []
      }

      const result = await encryptVault(vault, mockKey)

      expect(mockCrypto.subtle.encrypt).toHaveBeenCalled()
      expect(typeof result).toBe('string')
    })
  })

  describe('decryptVault', () => {
    it('decrypts vault data', async () => {
      const mockKey = {} as CryptoKey
      const vaultData = JSON.stringify({
        folders: [{ id: 'root', name: 'Root', parentId: null }],
        credentials: []
      })
      const mockDecrypted = new TextEncoder().encode(vaultData)

      mockCrypto.subtle.decrypt.mockResolvedValue(mockDecrypted)

      // Create a properly formatted encrypted payload: iv:cipher
      const mockIv = new Uint8Array(12).fill(0)
      const mockCipher = new Uint8Array(8).fill(1)
      const encrypted = `${btoa(String.fromCharCode(...mockIv))}:${btoa(String.fromCharCode(...mockCipher))}`

      const result = await decryptVault(encrypted, mockKey)

      expect(mockCrypto.subtle.decrypt).toHaveBeenCalled()
      expect(result).toEqual({
        folders: [{ id: 'root', name: 'Root', parentId: null }],
        credentials: []
      })
    })

    it('throws error for invalid encrypted data', async () => {
      const mockKey = {} as CryptoKey
      mockCrypto.subtle.decrypt.mockRejectedValue(new Error('Decryption failed'))

      await expect(decryptVault('invalid-data', mockKey)).rejects.toThrow('Invalid payload format')
    })
  })

  describe('generateRSAKeypair', () => {
    it('generates RSA keypair', async () => {
      const mockKeypair = {
        publicKey: {} as CryptoKey,
        privateKey: {} as CryptoKey
      }

      mockCrypto.subtle.generateKey.mockResolvedValue(mockKeypair)

      const result = await generateRSAKeypair()

      expect(mockCrypto.subtle.generateKey).toHaveBeenCalledWith(
        {
          name: 'RSA-OAEP',
          modulusLength: 2048,
          publicExponent: new Uint8Array([1, 0, 1]),
          hash: 'SHA-256'
        },
        true,
        ['encrypt', 'decrypt']
      )
      expect(result).toBe(mockKeypair)
    })
  })

  describe('exportPublicKey', () => {
    it('exports public key as base64', async () => {
      const mockKey = {} as CryptoKey
      const mockExported = new ArrayBuffer(8)

      mockCrypto.subtle.exportKey.mockResolvedValue(mockExported)

      const result = await exportPublicKey(mockKey)

      expect(mockCrypto.subtle.exportKey).toHaveBeenCalledWith('spki', mockKey)
      expect(typeof result).toBe('string')
    })
  })

  describe('importPublicKey', () => {
    it('imports base64 public key', async () => {
      const mockKey = {} as CryptoKey
      const pemKey = btoa('public-key-binary')

      mockCrypto.subtle.importKey.mockResolvedValue(mockKey)

      const result = await importPublicKey(pemKey)

      expect(mockCrypto.subtle.importKey).toHaveBeenCalled()
      expect(result).toBe(mockKey)
    })
  })

  describe('encryptCredentialsForSharing', () => {
    it('encrypts credentials for sharing', async () => {
      const mockPublicKey = {} as CryptoKey
      const mockEncrypted = new ArrayBuffer(8)

      mockCrypto.subtle.encrypt.mockResolvedValue(mockEncrypted)

      const credentials: VaultCredential[] = [{
        id: '1',
        name: 'Test',
        username: 'user',
        password: 'pass',
        folderId: 'root',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }]

      const result = await encryptCredentialsForSharing(credentials, mockPublicKey)

      expect(mockCrypto.subtle.encrypt).toHaveBeenCalled()
      expect(typeof result).toBe('string')
    })
  })

  describe('decryptSharedCredentials', () => {
    it('decrypts shared credentials', async () => {
      const mockPrivateKey = {} as CryptoKey
      const mockSymmetricKey = {} as CryptoKey
      const credentials: VaultCredential[] = [{
        id: '1',
        name: 'Test',
        username: 'user',
        password: 'pass',
        folderId: 'root',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }]
      const mockDecrypted = new TextEncoder().encode(JSON.stringify(credentials))
      const mockSymmetricKeyBase64 = btoa('raw-symmetric-key')

      mockCrypto.subtle.importKey.mockResolvedValue(mockSymmetricKey)
      mockCrypto.subtle.decrypt
        .mockResolvedValueOnce(new TextEncoder().encode(mockSymmetricKeyBase64))
        .mockResolvedValueOnce(mockDecrypted)

      const encrypted = JSON.stringify({
        encryptedSymmetricKey: btoa('encrypted-key'),
        iv: btoa('123456789012'),
        encryptedCredentials: btoa('cipher'),
        timestamp: new Date().toISOString()
      })
      const result = await decryptSharedCredentials(encrypted, mockPrivateKey)

      expect(mockCrypto.subtle.decrypt).toHaveBeenCalled()
      expect(result).toEqual(credentials)
    })
  })
})
