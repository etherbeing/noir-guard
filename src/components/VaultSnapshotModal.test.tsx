import { fireEvent, render, screen } from '@testing-library/react'
import { vi } from 'vitest'
import VaultSnapshotModal from '../components/VaultSnapshotModal'

describe('VaultSnapshotModal', () => {
  const defaultProps = {
    includeKeyParams: true,
    currentVaultAlgorithmLabel: 'rsa-oaep',
    currentVaultKeySize: 3072,
    importAlgorithm: 'rsa-oaep',
    importKeySize: 3072,
    importAlgorithmOptions: [
      { value: 'rsa-oaep', label: 'RSA-OAEP' },
      { value: 'ecdh-p256', label: 'ECDH P-256' }
    ],
    importKeySizeOptions: [2048, 3072, 4096],
    onIncludeKeyParamsChange: vi.fn(),
    onImportAlgorithmChange: vi.fn(),
    onImportKeySizeChange: vi.fn()
  }

  it('renders and triggers export/import controls', () => {
    const onPayloadChange = vi.fn()
    const onModeChange = vi.fn()
    const onPickFile = vi.fn()
    const onFileImport = vi.fn()
    const onClose = vi.fn()
    const onExport = vi.fn()
    const onImport = vi.fn()

    render(
      <VaultSnapshotModal
        {...defaultProps}
        visible
        payload="encrypted-payload"
        importMode="replace"
        onPayloadChange={onPayloadChange}
        onModeChange={onModeChange}
        onPickFile={onPickFile}
        onFileImport={onFileImport}
        onClose={onClose}
        onExport={onExport}
        onImport={onImport}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /export encrypted snapshot/i }))
    expect(onExport).toHaveBeenCalled()
    fireEvent.click(screen.getByRole('checkbox'))
    expect(defaultProps.onIncludeKeyParamsChange).toHaveBeenCalledWith(false)
    fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: 'merge' } })
    expect(onModeChange).toHaveBeenCalledWith('merge')
    fireEvent.change(screen.getAllByRole('combobox')[1], { target: { value: 'ecdh-p256' } })
    expect(defaultProps.onImportAlgorithmChange).toHaveBeenCalledWith('ecdh-p256')
    fireEvent.change(screen.getAllByRole('combobox')[2], { target: { value: '4096' } })
    expect(defaultProps.onImportKeySizeChange).toHaveBeenCalledWith(4096)
    fireEvent.change(screen.getByPlaceholderText(/paste an encrypted vault snapshot payload here/i), {
      target: { value: 'next-payload' }
    })
    expect(onPayloadChange).toHaveBeenCalledWith('next-payload')
    fireEvent.click(screen.getByRole('button', { name: /import snapshot file/i }))
    expect(onPickFile).toHaveBeenCalled()
    const fileInput = screen.getByTestId('vault-snapshot-file-input')
    fireEvent.change(fileInput, { target: { files: [new File(['data'], 'backup.noirvault', { type: 'text/plain' })] } })
    expect(onFileImport).toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: /^import snapshot$/i }))
    expect(onImport).toHaveBeenCalled()
    fireEvent.click(screen.getAllByRole('button', { name: /close/i })[0])
    expect(onClose).toHaveBeenCalled()
  })

  it('disables import when payload is empty', () => {
    render(
      <VaultSnapshotModal
        {...defaultProps}
        visible
        payload=""
        importMode="replace"
        onPayloadChange={vi.fn()}
        onModeChange={vi.fn()}
        onPickFile={vi.fn()}
        onFileImport={vi.fn()}
        onClose={vi.fn()}
        onExport={vi.fn()}
        onImport={vi.fn()}
      />
    )

    expect(screen.getByRole('button', { name: /^import snapshot$/i })).toBeDisabled()
  })
})
