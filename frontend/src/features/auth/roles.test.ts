import { describe, expect, it } from 'vitest'

import { roleLabel } from './roles'

describe('roleLabel', () => {
  it('translates the three roles of the system', () => {
    expect(roleLabel('admin')).toBe('Administrador')
    expect(roleLabel('manager')).toBe('Gerente')
    expect(roleLabel('cashier')).toBe('Cajero')
  })

  it('shows an unknown role as it comes', () => {
    expect(roleLabel('auditor')).toBe('auditor')
  })
})
