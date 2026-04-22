import { render, screen, fireEvent } from '@testing-library/react'
import { vi } from 'vitest'
import ImportModal from '../components/ImportModal'

describe('ImportModal', () => {
  const mockProps = {
    visible: true,
    importPayload: 'mock-encrypted-data',
    importFileName: '',
    importPassphrase: '',
    importFileFormat: 'noir' as const,
    onPayloadChange: vi.fn(),
    onPassphraseChange: vi.fn(),
    onPickFile: vi.fn(),
    onFileImport: vi.fn(),
    onClose: vi.fn(),
    onImport: vi.fn()
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders modal when visible', () => {
    render(<ImportModal {...mockProps} />)
    expect(screen.getByRole('heading', { name: 'Import Credentials' })).toBeInTheDocument()
  })

  it('does not render when not visible', () => {
    render(<ImportModal {...mockProps} visible={false} />)
    expect(screen.queryByText('Import Credentials')).not.toBeInTheDocument()
  })

  it('displays import payload textarea', () => {
    render(<ImportModal {...mockProps} />)
    expect(screen.getByDisplayValue('mock-encrypted-data')).toBeInTheDocument()
  })

  it('calls onPayloadChange when textarea changes', () => {
    render(<ImportModal {...mockProps} />)
    const textarea = screen.getByDisplayValue('mock-encrypted-data')
    fireEvent.change(textarea, { target: { value: 'new-data' } })
    expect(mockProps.onPayloadChange).toHaveBeenCalledWith('new-data')
  })

  it('calls onPickFile when the chooser button is clicked', () => {
    render(<ImportModal {...mockProps} />)
    fireEvent.click(screen.getByRole('button', { name: /choose \.noir, \.kdbx, or \.kdb file/i }))
    expect(mockProps.onPickFile).toHaveBeenCalled()
  })

  it('calls onFileImport when file is selected', () => {
    render(<ImportModal {...mockProps} />)
    const fileInput = screen.getByTestId('credential-import-file-input')
    const file = new File(['content'], 'test.noir', { type: 'application/json' })
    fireEvent.change(fileInput, { target: { files: [file] } })
    expect(mockProps.onFileImport).toHaveBeenCalled()
  })

  it('shows KeePass passphrase input for .kdbx imports', () => {
    render(
      <ImportModal
        {...mockProps}
        importPayload=""
        importFileName="vault.kdbx"
        importFileFormat="kdbx"
      />
    )

    expect(screen.getByLabelText(/keepass passphrase/i)).toBeInTheDocument()
  })

  it('calls onImport when Import button is clicked', () => {
    render(<ImportModal {...mockProps} />)
    fireEvent.click(screen.getByRole('button', { name: 'Import Credentials' }))
    expect(mockProps.onImport).toHaveBeenCalled()
  })

  it('calls onClose when Cancel is clicked', () => {
    render(<ImportModal {...mockProps} />)
    fireEvent.click(screen.getByText('Cancel'))
    expect(mockProps.onClose).toHaveBeenCalled()
  })
})
