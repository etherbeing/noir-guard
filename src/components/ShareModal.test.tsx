import { render, screen, fireEvent } from '@testing-library/react'
import { vi } from 'vitest'
import ShareModal from '../components/ShareModal'
import { VaultCredential } from '../models'

describe('ShareModal', () => {
  const mockCredentials: VaultCredential[] = [
    {
      id: '1',
      name: 'Test Site',
      username: 'user1',
      password: 'pass1',
      folderId: 'root',
      createdAt: '2023-01-01T00:00:00.000Z',
      updatedAt: '2023-01-01T00:00:00.000Z'
    },
    {
      id: '2',
      name: 'Another Site',
      username: 'user2',
      password: 'pass2',
      folderId: 'root',
      createdAt: '2023-01-01T00:00:00.000Z',
      updatedAt: '2023-01-01T00:00:00.000Z'
    }
  ]

  const mockProps = {
    visible: true,
    credentials: mockCredentials,
    selectedIds: ['1'],
    recipientPublicKey: 'mock-public-key',
    publicKey: 'my-public-key',
    copyHint: '',
    onSelect: vi.fn(),
    onRecipientChange: vi.fn(),
    onClose: vi.fn(),
    onShare: vi.fn(),
    onCopyPublicKey: vi.fn()
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders modal when visible', () => {
    render(<ShareModal {...mockProps} />)
    expect(screen.getByText('Share Credentials')).toBeInTheDocument()
    expect(screen.getByDisplayValue('my-public-key')).toBeInTheDocument()
  })

  it('does not render when not visible', () => {
    render(<ShareModal {...mockProps} visible={false} />)
    expect(screen.queryByText('Share Credentials')).not.toBeInTheDocument()
  })

  it('displays credentials with checkboxes', () => {
    render(<ShareModal {...mockProps} />)
    expect(screen.getByText('Test Site')).toBeInTheDocument()
    expect(screen.getByText('user1')).toBeInTheDocument()
    expect(screen.getByText('Another Site')).toBeInTheDocument()
    expect(screen.getByText('user2')).toBeInTheDocument()
  })

  it('calls onSelect when checkbox is clicked', () => {
    render(<ShareModal {...mockProps} />)
    const checkbox = screen.getByRole('checkbox', { name: /test site/i })
    fireEvent.click(checkbox)
    expect(mockProps.onSelect).toHaveBeenCalledWith('1', false)
  })

  it('calls onRecipientChange when recipient key changes', () => {
    render(<ShareModal {...mockProps} />)
    const textarea = screen.getByPlaceholderText('Paste recipient\'s public key')
    fireEvent.change(textarea, { target: { value: 'new-key' } })
    expect(mockProps.onRecipientChange).toHaveBeenCalledWith('new-key')
  })

  it('calls onShare when Share button is clicked', () => {
    render(<ShareModal {...mockProps} />)
    fireEvent.click(screen.getByText('Share & Download .noir'))
    expect(mockProps.onShare).toHaveBeenCalled()
  })

  it('calls onClose when Cancel is clicked', () => {
    render(<ShareModal {...mockProps} />)
    fireEvent.click(screen.getByText('Cancel'))
    expect(mockProps.onClose).toHaveBeenCalled()
  })

  it('calls onCopyPublicKey when copy button is clicked', () => {
    render(<ShareModal {...mockProps} />)
    fireEvent.click(screen.getByText('Copy Public Key'))
    expect(mockProps.onCopyPublicKey).toHaveBeenCalled()
  })

  it('disables share button when no credentials selected', () => {
    render(<ShareModal {...mockProps} selectedIds={[]} />)
    expect(screen.getByText('Share & Download .noir')).toBeDisabled()
  })

  it('disables share button when no recipient key', () => {
    render(<ShareModal {...mockProps} recipientPublicKey="" />)
    expect(screen.getByText('Share & Download .noir')).toBeDisabled()
  })

  it('renders the copy hint when one is provided', () => {
    render(<ShareModal {...mockProps} copyHint="Copied to clipboard" />)
    expect(screen.getByText('Copied to clipboard')).toBeInTheDocument()
  })
})
