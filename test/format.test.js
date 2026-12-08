import { describe, expect, it } from 'vitest'

import { formatPrice } from '../src/format.js'

describe('formatPrice', () => {
  it('formats whole amounts with two decimals and a currency suffix', () => {
    expect(formatPrice(500)).toBe('500.00 SEK')
  })

  it('formats fractional amounts with two decimals', () => {
    expect(formatPrice(25.5)).toBe('25.50 SEK')
    expect(formatPrice(0.3)).toBe('0.30 SEK')
  })

  it('formats zero', () => {
    expect(formatPrice(0)).toBe('0.00 SEK')
  })

  it.each([NaN, Infinity, -Infinity, '10', null, undefined])(
    'rejects an invalid amount (%p)',
    (amount) => {
      expect(() => formatPrice(amount)).toThrow(TypeError)
    }
  )
})
