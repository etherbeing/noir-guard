import React from 'react'
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Checkbox } from './checkbox'

describe('Checkbox', () => {
  it('renders unchecked by default', () => {
    render(<Checkbox />)

    const checkbox = screen.getByRole('checkbox')
    expect(checkbox).toBeInTheDocument()
    expect(checkbox).not.toBeChecked()
  })

  it('renders checked when checked prop is true', () => {
    render(<Checkbox checked />)

    const checkbox = screen.getByRole('checkbox')
    expect(checkbox).toBeChecked()
  })

  it('handles check/uncheck interactions', async () => {
    const user = userEvent.setup()
    const handleChange = vi.fn()

    render(<Checkbox onCheckedChange={handleChange} />)

    const checkbox = screen.getByRole('checkbox')
    await user.click(checkbox)

    expect(handleChange).toHaveBeenCalledWith(true)
  })

  it('can be controlled', async () => {
    const user = userEvent.setup()
    const handleChange = vi.fn()

    const { rerender } = render(<Checkbox checked={false} onCheckedChange={handleChange} />)
    const checkbox = screen.getByRole('checkbox')
    expect(checkbox).not.toBeChecked()

    await user.click(checkbox)
    expect(handleChange).toHaveBeenCalledWith(true)

    rerender(<Checkbox checked={true} onCheckedChange={handleChange} />)
    expect(screen.getByRole('checkbox')).toBeChecked()
  })

  it('can be disabled', () => {
    render(<Checkbox disabled />)

    const checkbox = screen.getByRole('checkbox')
    expect(checkbox).toBeDisabled()
    expect(checkbox).toHaveClass('disabled:cursor-not-allowed', 'disabled:opacity-50')
  })

  it('supports indeterminate state', () => {
    render(<Checkbox checked="indeterminate" />)

    const checkbox = screen.getByRole('checkbox')
    expect(checkbox).toHaveAttribute('aria-checked', 'mixed')
  })

  it('forwards additional props', () => {
    render(<Checkbox data-testid="custom-checkbox" />)

    const checkbox = screen.getByTestId('custom-checkbox')
    expect(checkbox).toBeInTheDocument()
  })

  it('supports ref forwarding', () => {
    const ref = React.createRef<HTMLButtonElement>()
    render(<Checkbox ref={ref} />)

    expect(ref.current).toBeInstanceOf(HTMLButtonElement)
  })
})