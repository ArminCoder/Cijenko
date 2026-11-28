import { describe, expect, it } from 'vitest'

import { km } from './money'

describe('km', () => {
  it('formats the premium prices the Bosnian way', () => {
    expect(km(3.99)).toBe('3,99 KM')
    expect(km(29.99)).toBe('29,99 KM')
    expect(km(5)).toBe('5,00 KM')
  })
})
