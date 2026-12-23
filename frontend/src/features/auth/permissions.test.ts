import { describe, expect, it } from 'vitest'

import { hasPermission, PERMISSIONS } from './permissions'

const USER = { permissions: ['sales:create'] }

describe('hasPermission', () => {
  it('is false when there is no user', () => {
    expect(hasPermission(null, PERMISSIONS.SALES_CREATE)).toBe(false)
  })

  it('is true when the user holds the permission', () => {
    expect(hasPermission(USER, PERMISSIONS.SALES_CREATE)).toBe(true)
  })

  it('is false when the user lacks the permission', () => {
    expect(hasPermission(USER, PERMISSIONS.USERS_MANAGE)).toBe(false)
  })

  it('mirrors the 25 permission codes of the backend', () => {
    expect(Object.keys(PERMISSIONS)).toHaveLength(25)
  })
})
