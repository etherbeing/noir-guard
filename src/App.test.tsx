import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import App from './App'

// Mock the crypto module
vi.mock('./crypto', () => ({
  deriveKey: vi.fn(),
  decryptVault: vi.fn(),
  encryptVault: vi.fn(),
  createAsymmetricVault: vi.fn(),
  unlockAsymmetricVault: vi.fn(),
  persistAsymmetricVault: vi.fn(),
  isAsymmetricVaultPayload: vi.fn(() => false),
  generateRSAKeypair: vi.fn(),
  exportPublicKey: vi.fn(),
  importPublicKey: vi.fn(),
  encryptCredentialsForSharing: vi.fn(),
  decryptSharedCredentials: vi.fn()
}))

// Mock the password module
vi.mock('./password', () => ({
  generatePassword: vi.fn(),
  evaluatePassword: vi.fn(),
  findDuplicatePasswords: vi.fn()
}))

// Mock localStorage
const localStorageMock = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn()
}
Object.defineProperty(window, 'localStorage', {
  value: localStorageMock
})

// Mock crypto.randomUUID
Object.defineProperty(window.crypto, 'randomUUID', {
  value: vi.fn(() => 'test-uuid')
})

describe('App', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorageMock.getItem.mockReturnValue(null)
    localStorageMock.setItem.mockImplementation(() => {})
  })

  it('renders the login form initially', () => {
    render(<App />)

    expect(screen.getByRole('heading', { name: /create your encrypted vault/i })).toBeInTheDocument()
    expect(screen.getByPlaceholderText(/enter passphrase/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/vault algorithm/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/vault key size/i)).toBeInTheDocument()
    expect(screen.getByLabelText('Theme switcher')).toBeInTheDocument()
    expect(screen.getByLabelText('Language switcher')).toBeInTheDocument()
  })

  it('renders promotional copy on the login view', () => {
    render(<App />)
    expect(screen.getByText(/local-only encryption/i)).toBeInTheDocument()
    expect(screen.getByText(/mit licensed/i)).toBeInTheDocument()
  })

  it('requires three confirmations and the typed phrase before resetting the vault', () => {
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: /reset vault/i }))
    expect(screen.getByText(/this will permanently erase the current local vault/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /continue/i }))
    expect(screen.getByText(/a second confirmation is required/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /continue/i }))
    expect(screen.getByText(/final confirmation/i)).toBeInTheDocument()

    const confirmButton = screen.getByRole('button', { name: /delete vault/i })
    expect(confirmButton).toBeDisabled()

    fireEvent.change(screen.getByLabelText(/type the confirmation phrase/i), {
      target: { value: 'the matrix has you' }
    })

    expect(confirmButton).not.toBeDisabled()
    fireEvent.click(confirmButton)

    expect(localStorageMock.removeItem).toHaveBeenCalledWith('noir-guard:vault')
    expect(screen.queryByText(/final confirmation/i)).not.toBeInTheDocument()
  })
})
