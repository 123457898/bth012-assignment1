import { describe, expect, it } from 'vitest'

import { products } from '../src/products.js'

describe('default product catalogue', () => {
  it('contains several products ready for the CLI demo', () => {
    expect(products.length).toBeGreaterThanOrEqual(3)
  })

  it('gives every product the required properties', () => {
    for (const product of products) {
      expect(product).toEqual(
        expect.objectContaining({
          id: expect.any(String),
          name: expect.any(String),
          description: expect.any(String),
          price: expect.any(Number),
          quantity: expect.any(Number)
        })
      )
      expect(product.id.trim()).not.toBe('')
      expect(product.name.trim()).not.toBe('')
      expect(product.price).toBeGreaterThan(0)
      expect(Number.isInteger(product.quantity)).toBe(true)
      expect(product.quantity).toBeGreaterThan(0)
    }
  })

  it('uses unique product ids', () => {
    const ids = products.map((product) => product.id)

    expect(new Set(ids).size).toBe(ids.length)
  })
})
