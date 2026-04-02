import { fireEvent, render, screen } from '@testing-library/react'
import { vi } from 'vitest'
import RotationWizardModal from '../components/RotationWizardModal'
import { VaultCredential } from '../models'

describe('RotationWizardModal', () => {
  const credentials: VaultCredential[] = [
    {
      id: 'cred-1',
      name: 'GitHub',
      username: 'octo',
      password: 'secret',
      url: 'https://github.com/login',
      folderId: 'root',
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-02T00:00:00.000Z',
      kind: 'http-basic',
      config: {}
    }
  ]

  it('renders selected credential details and callbacks fire', () => {
    const onSelectCredential = vi.fn()
    const onPlannedPasswordChange = vi.fn()
    const onClose = vi.fn()
    const onApply = vi.fn()

    render(
      <RotationWizardModal
        visible
        credentials={credentials}
        selectedCredentialId="cred-1"
        plannedPassword="next-secret"
        planSteps={['Open settings', 'Change password']}
        onSelectCredential={onSelectCredential}
        onPlannedPasswordChange={onPlannedPasswordChange}
        onClose={onClose}
        onApply={onApply}
      />
    )

    expect(screen.getByText(/credential rotation plan/i)).toBeInTheDocument()
    expect(screen.getByText(/github.com/i)).toBeInTheDocument()
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'cred-1' } })
    expect(onSelectCredential).toHaveBeenCalledWith('cred-1')
    fireEvent.change(screen.getByPlaceholderText(/paste or type the rotated password/i), { target: { value: 'fresh' } })
    expect(onPlannedPasswordChange).toHaveBeenCalledWith('fresh')
    fireEvent.click(screen.getByRole('button', { name: /apply rotation/i }))
    expect(onApply).toHaveBeenCalled()
    fireEvent.click(screen.getAllByRole('button', { name: /close/i })[0])
    expect(onClose).toHaveBeenCalled()
  })

  it('shows empty guidance when there are no credentials', () => {
    render(
      <RotationWizardModal
        visible
        credentials={[]}
        selectedCredentialId=""
        plannedPassword=""
        planSteps={[]}
        onSelectCredential={vi.fn()}
        onPlannedPasswordChange={vi.fn()}
        onClose={vi.fn()}
        onApply={vi.fn()}
      />
    )

    expect(screen.getByText(/add a credential with a url/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /apply rotation/i })).toBeDisabled()
  })

  it('falls back to the first credential and preserves invalid urls as labels', () => {
    render(
      <RotationWizardModal
        visible
        credentials={[
          {
            ...credentials[0],
            url: 'not-a-url'
          }
        ]}
        selectedCredentialId="missing-id"
        plannedPassword="rotated"
        planSteps={['Rotate now']}
        onSelectCredential={vi.fn()}
        onPlannedPasswordChange={vi.fn()}
        onClose={vi.fn()}
        onApply={vi.fn()}
      />
    )

    expect(screen.getByText('not-a-url')).toBeInTheDocument()
    expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('cred-1')
  })

  it('shows a no-url label when the selected credential has no address', () => {
    render(
      <RotationWizardModal
        visible
        credentials={[
          {
            ...credentials[0],
            url: undefined
          }
        ]}
        selectedCredentialId="cred-1"
        plannedPassword="rotated"
        planSteps={['Rotate now']}
        onSelectCredential={vi.fn()}
        onPlannedPasswordChange={vi.fn()}
        onClose={vi.fn()}
        onApply={vi.fn()}
      />
    )

    expect(screen.getByText('No URL available')).toBeInTheDocument()
  })
})
