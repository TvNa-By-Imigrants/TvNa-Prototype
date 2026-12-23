import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { FieldDescription, FieldError } from '@/components/ui/field'

describe('Field text colours (T15)', () => {
  it('F1: colours FieldError with the destructive theme token', () => {
    render(<FieldError>Broken</FieldError>)

    const { classList } = screen.getByRole('alert')
    expect(classList.contains('text-destructive')).toBe(true)
    expect(classList.contains('text-red-500')).toBe(false)
  })

  it('F2: colours FieldDescription with the muted theme token', () => {
    render(<FieldDescription>Helpful</FieldDescription>)

    const { classList } = screen.getByText('Helpful')
    expect(classList.contains('text-muted-foreground')).toBe(true)
    expect(classList.contains('text-slate-500')).toBe(false)
  })
})
