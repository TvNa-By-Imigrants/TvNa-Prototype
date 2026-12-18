import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { FieldDescription, FieldError } from '@/components/ui/field'

describe('Field text classes characterization (T15)', () => {
  it('F1: renders the FieldError class list', () => {
    render(<FieldError>Broken</FieldError>)

    expect(screen.getByRole('alert').className).toBe('text-xs font-medium text-red-500')
  })

  it('F2: renders the FieldDescription class list', () => {
    render(<FieldDescription>Helpful</FieldDescription>)

    expect(screen.getByText('Helpful').className).toBe(
      'text-left text-xs leading-normal font-normal text-slate-500 [&>a]:underline [&>a]:underline-offset-4 [&>a:hover]:text-primary',
    )
  })
})
