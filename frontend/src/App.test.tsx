import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import App from './App'

describe('App', () => {
  it('renders the EMERGER heading on the home route', () => {
    render(<App />)

    expect(screen.getByRole('heading', { name: 'EMERGER' })).toBeInTheDocument()
  })
})
