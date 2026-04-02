import { render, screen, fireEvent } from '@testing-library/react'
import { vi } from 'vitest'
import PasswordGeneratorModal from '../components/PasswordGeneratorModal'
import { PasswordOptions, PasswordStrength } from '../password'

describe('PasswordGeneratorModal', () => {
  const mockOptions: PasswordOptions = {
    length: 12,
    includeUppercase: true,
    includeLowercase: true,
    includeNumbers: true,
    includeSymbols: false,
    excludeSimilar: false,
    excludeAmbiguous: false
  }

  const mockStrength: PasswordStrength = {
    score: 3,
    entropy: 70,
    crackTime: 'centuries',
    feedback: []
  }

  const mockProps = {
    visible: true,
    options: mockOptions,
    generatedPassword: 'TestPass123',
    passwordStrength: mockStrength,
    setGeneratorOptions: vi.fn(),
    generateNewPassword: vi.fn(),
    useGeneratedPassword: vi.fn(),
    close: vi.fn()
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders modal when visible', () => {
    render(<PasswordGeneratorModal {...mockProps} />)
    expect(screen.getByText('Password Generator')).toBeInTheDocument()
    expect(screen.getByDisplayValue('TestPass123')).toBeInTheDocument()
  })

  it('does not render when not visible', () => {
    render(<PasswordGeneratorModal {...mockProps} visible={false} />)
    expect(screen.queryByText('Password Generator')).not.toBeInTheDocument()
  })

  it('calls close when clicking overlay', () => {
    render(<PasswordGeneratorModal {...mockProps} />)
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(mockProps.close).toHaveBeenCalled()
  })

  it('calls close when clicking close button', () => {
    render(<PasswordGeneratorModal {...mockProps} />)
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(mockProps.close).toHaveBeenCalled()
  })

  it('calls generateNewPassword when clicking Generate button', () => {
    render(<PasswordGeneratorModal {...mockProps} />)
    fireEvent.click(screen.getByText('Generate'))
    expect(mockProps.generateNewPassword).toHaveBeenCalled()
  })

  it('calls useGeneratedPassword when clicking Copy & Use Password', () => {
    render(<PasswordGeneratorModal {...mockProps} />)
    fireEvent.click(screen.getByText('Copy & Use Password'))
    expect(mockProps.useGeneratedPassword).toHaveBeenCalled()
  })

  it('updates options when changing length', () => {
    render(<PasswordGeneratorModal {...mockProps} />)
    const range = screen.getByDisplayValue('12')
    fireEvent.change(range, { target: { value: '16' } })
    expect(mockProps.setGeneratorOptions).toHaveBeenCalledWith({ ...mockOptions, length: 16 })
  })

  it('updates options when toggling checkboxes', () => {
    render(<PasswordGeneratorModal {...mockProps} />)
    const uppercaseCheckbox = screen.getByLabelText('Uppercase (A-Z)')
    fireEvent.click(uppercaseCheckbox)
    expect(mockProps.setGeneratorOptions).toHaveBeenCalledWith({ ...mockOptions, includeUppercase: false })
  })

  it('displays password strength', () => {
    render(<PasswordGeneratorModal {...mockProps} />)
    expect(screen.getByText('Good')).toBeInTheDocument()
    expect(screen.getByText('70 bits')).toBeInTheDocument()
    expect(screen.getByText('Crack time: centuries')).toBeInTheDocument()
  })

  it('renders feedback entries, custom copy, and disabled use state when no password is present', () => {
    render(
      <PasswordGeneratorModal
        {...mockProps}
        generatedPassword=""
        passwordStrength={{ score: 0, entropy: 12, crackTime: 'instantly', feedback: ['Too short'] }}
        useActionLabel="Use password input"
        description="Custom generator description"
      />
    )

    expect(screen.getByText('Custom generator description')).toBeInTheDocument()
    expect(screen.getByText('Very Weak')).toBeInTheDocument()
    expect(screen.getByText('Too short')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Use password input' })).toBeDisabled()
  })

  it('updates every generator checkbox option', () => {
    render(<PasswordGeneratorModal {...mockProps} />)

    fireEvent.click(screen.getByLabelText('Lowercase (a-z)'))
    fireEvent.click(screen.getByLabelText('Numbers (0-9)'))
    fireEvent.click(screen.getByLabelText('Symbols (!@#$%^&*)'))
    fireEvent.click(screen.getByLabelText('Exclude similar chars (i,l,1,L,o,0,O)'))
    fireEvent.click(screen.getByLabelText(/Exclude ambiguous chars/))

    expect(mockProps.setGeneratorOptions).toHaveBeenCalledWith({ ...mockOptions, includeLowercase: false })
    expect(mockProps.setGeneratorOptions).toHaveBeenCalledWith({ ...mockOptions, includeNumbers: false })
    expect(mockProps.setGeneratorOptions).toHaveBeenCalledWith({ ...mockOptions, includeSymbols: true })
    expect(mockProps.setGeneratorOptions).toHaveBeenCalledWith({ ...mockOptions, excludeSimilar: true })
    expect(mockProps.setGeneratorOptions).toHaveBeenCalledWith({ ...mockOptions, excludeAmbiguous: true })
  })

  it('renders the strongest score state', () => {
    render(
      <PasswordGeneratorModal
        {...mockProps}
        passwordStrength={{ score: 4, entropy: 144, crackTime: 'millennia', feedback: [] }}
      />
    )

    expect(screen.getByText('Strong')).toBeInTheDocument()
    expect(screen.getByText('144 bits')).toBeInTheDocument()
  })
})
