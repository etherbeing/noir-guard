import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import App from './App'
import NoirGuardianProvider from './components/provider/provider'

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
  const renderApp = () =>
    render(
      <NoirGuardianProvider>
        <App />
      </NoirGuardianProvider>
    )

  beforeEach(() => {
    vi.clearAllMocks()
    localStorageMock.getItem.mockReturnValue(null)
    localStorageMock.setItem.mockImplementation(() => {})
  })

  it('renders the login form initially', () => {
    renderApp()

    expect(screen.getByRole('heading', { name: /create your encrypted vault/i })).toBeInTheDocument()
    expect(screen.getByPlaceholderText(/enter passphrase/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/vault algorithm/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/vault key size/i)).toBeInTheDocument()
    expect(screen.getByLabelText('Theme switcher')).toBeInTheDocument()
    expect(screen.getByLabelText('Language switcher')).toBeInTheDocument()
  })

  it('renders promotional copy on the login view', () => {
    renderApp()
    expect(screen.getByText(/local-only encryption/i)).toBeInTheDocument()
    expect(screen.getByText(/mit licensed/i)).toBeInTheDocument()
  })

  it('autofocuses the unlock passphrase input', () => {
    renderApp()
    expect(screen.getByPlaceholderText(/enter passphrase/i)).toHaveFocus()
  })

  it('renders the reset vault action on the login view', () => {
    renderApp()
    expect(screen.getByRole('button', { name: /reset vault/i })).toBeInTheDocument()
  })
})
