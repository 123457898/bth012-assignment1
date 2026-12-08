import { describe, expect, it } from 'vitest'

import {
  EmptyCartError,
  InsufficientStockError,
  InvalidQuantityError,
  ProductNotFoundError,
  createShop
} from '../src/shop.js'

/**
 * A small, explicit catalogue keeps each test independent from the
 * application's demo data.
 */
function makeProducts () {
  return [
    {
      id: '1',
      name: 'Keyboard',
      description: 'A mechanical keyboard',
      price: 500,
      quantity: 3
    },
    {
      id: '2',
      name: 'Mouse',
      description: 'A wireless mouse',
      price: 25.5,
      quantity: 4
    }
  ]
}

function thrownBy (callback) {
  try {
    callback()
  } catch (error) {
    return error
  }

  throw new Error('Expected the callback to throw, but it did not.')
}

function productIn (shop, id) {
  return shop.getProducts().find((product) => product.id === id)
}

describe('createShop', () => {
  it('starts with the supplied catalogue, an empty cart and a zero total', () => {
    const shop = createShop(makeProducts())

    expect(shop.getProducts()).toEqual(makeProducts())
    expect(shop.getCart()).toEqual([])
    expect(shop.getTotal()).toBe(0)
  })

  it('copies the supplied catalogue instead of mutating or sharing it', () => {
    const products = makeProducts()
    const shop = createShop(products)

    shop.getProducts()[0].quantity = 999

    expect(productIn(shop, '1').quantity).toBe(3)
    expect(products[0].quantity).toBe(3)
  })

  it('returns defensive copies of both the catalogue and the cart', () => {
    const shop = createShop(makeProducts())
    shop.addToCart('1', 2)

    const catalogueCopy = shop.getProducts()
    const cartCopy = shop.getCart()
    catalogueCopy[0].price = 1
    cartCopy[0].quantity = 99

    expect(productIn(shop, '1').price).toBe(500)
    expect(shop.getCart()).toEqual([
      { productId: '1', quantity: 2, totalPrice: 1000 }
    ])
  })

  it('keeps separate shops independent', () => {
    const first = createShop(makeProducts())
    const second = createShop(makeProducts())

    first.addToCart('1', 1)

    expect(first.getCart()).toHaveLength(1)
    expect(second.getCart()).toEqual([])
    expect(productIn(second, '1').quantity).toBe(3)
  })

  it('rejects an invalid initial catalogue', () => {
    expect(() => createShop('not an array')).toThrow(TypeError)
    expect(() => createShop([{ ...makeProducts()[0], price: -1 }])).toThrow(
      TypeError
    )
    expect(() => createShop([{ ...makeProducts()[0], quantity: 1.5 }])).toThrow(
      TypeError
    )
    expect(() =>
      createShop([makeProducts()[0], { ...makeProducts()[1], id: '1' }])
    ).toThrow(TypeError)
  })
})

describe('addToCart', () => {
  it('adds a product line with a calculated line total', () => {
    const shop = createShop(makeProducts())

    const line = shop.addToCart('1', 2)

    expect(line).toEqual({ productId: '1', quantity: 2, totalPrice: 1000 })
    expect(shop.getCart()).toEqual([line])
    expect(shop.getTotal()).toBe(1000)
  })

  it('does not decrease available stock before checkout', () => {
    const shop = createShop(makeProducts())

    shop.addToCart('1', 2)

    expect(productIn(shop, '1').quantity).toBe(3)
  })

  it('accepts numeric ids and trims string ids', () => {
    const shop = createShop(makeProducts())

    shop.addToCart(1, 1)
    shop.addToCart(' 1 ', 1)

    expect(shop.getCart()).toEqual([
      { productId: '1', quantity: 2, totalPrice: 1000 }
    ])
  })

  it('merges repeated additions of the same product into one cart line', () => {
    const shop = createShop(makeProducts())

    shop.addToCart('1', 1)
    shop.addToCart('1', 2)

    expect(shop.getCart()).toEqual([
      { productId: '1', quantity: 3, totalPrice: 1500 }
    ])
    expect(shop.getTotal()).toBe(1500)
  })

  it('allows adding exactly the number of units in stock', () => {
    const shop = createShop(makeProducts())

    shop.addToCart('1', 3)

    expect(shop.getCart()[0].quantity).toBe(3)
    expect(shop.getTotal()).toBe(1500)
  })

  it('throws a ProductNotFoundError for an unknown product', () => {
    const shop = createShop(makeProducts())

    const error = thrownBy(() => shop.addToCart('does-not-exist', 1))

    expect(error).toBeInstanceOf(ProductNotFoundError)
    expect(error.code).toBe('PRODUCT_NOT_FOUND')
    expect(error.message).toContain('does-not-exist')
    expect(shop.getCart()).toEqual([])
  })

  it.each([null, undefined, '', '   '])(
    'throws a ProductNotFoundError for an invalid product id (%p)',
    (productId) => {
      const shop = createShop(makeProducts())

      const error = thrownBy(() => shop.addToCart(productId, 1))

      expect(error).toBeInstanceOf(ProductNotFoundError)
      expect(shop.getCart()).toEqual([])
    }
  )

  it('throws an InsufficientStockError when more units are requested than exist', () => {
    const shop = createShop(makeProducts())

    const error = thrownBy(() => shop.addToCart('1', 4))

    expect(error).toBeInstanceOf(InsufficientStockError)
    expect(error.code).toBe('INSUFFICIENT_STOCK')
    expect(error.message).toContain('only 3 available')
    expect(shop.getCart()).toEqual([])
    expect(productIn(shop, '1').quantity).toBe(3)
  })

  it('counts units already in the cart when checking stock', () => {
    const shop = createShop(makeProducts())
    shop.addToCart('1', 2)

    const error = thrownBy(() => shop.addToCart('1', 2))

    expect(error).toBeInstanceOf(InsufficientStockError)
    expect(error.message).toContain('only 1 available')
    expect(shop.getCart()).toEqual([
      { productId: '1', quantity: 2, totalPrice: 1000 }
    ])
  })

  it.each([0, -1, 1.5, NaN, Infinity, '2', null, undefined])(
    'rejects an invalid quantity (%p) without changing the cart',
    (quantity) => {
      const shop = createShop(makeProducts())

      const error = thrownBy(() => shop.addToCart('1', quantity))

      expect(error).toBeInstanceOf(InvalidQuantityError)
      expect(error.code).toBe('INVALID_QUANTITY')
      expect(shop.getCart()).toEqual([])
      expect(shop.getTotal()).toBe(0)
    }
  )

  it('validates the quantity before looking up the product', () => {
    const shop = createShop(makeProducts())

    const error = thrownBy(() => shop.addToCart('missing', 0))

    expect(error).toBeInstanceOf(InvalidQuantityError)
  })
})

describe('getTotal', () => {
  it('sums several cart lines', () => {
    const shop = createShop(makeProducts())

    shop.addToCart('1', 2)
    shop.addToCart('2', 2)

    expect(shop.getTotal()).toBe(1051)
  })

  it('rounds line totals and the cart total to two decimal places', () => {
    const shop = createShop([
      {
        id: 'cheap',
        name: 'Cheap item',
        description: 'Used to exercise floating point rounding',
        price: 0.1,
        quantity: 10
      },
      {
        id: 'also-cheap',
        name: 'Another cheap item',
        description: 'Used to exercise floating point rounding',
        price: 0.2,
        quantity: 10
      }
    ])

    shop.addToCart('cheap', 3)
    shop.addToCart('also-cheap', 1)

    expect(shop.getCart()).toEqual([
      { productId: 'cheap', quantity: 3, totalPrice: 0.3 },
      { productId: 'also-cheap', quantity: 1, totalPrice: 0.2 }
    ])
    expect(shop.getTotal()).toBe(0.5)
  })
})

describe('checkout', () => {
  it('throws an EmptyCartError when the cart is empty', () => {
    const shop = createShop(makeProducts())

    const error = thrownBy(() => shop.checkout())

    expect(error).toBeInstanceOf(EmptyCartError)
    expect(error.code).toBe('EMPTY_CART')
    expect(shop.getCart()).toEqual([])
    expect(productIn(shop, '1').quantity).toBe(3)
  })

  it('returns a receipt, decreases stock and empties the cart', () => {
    const shop = createShop(makeProducts())
    shop.addToCart('1', 2)
    shop.addToCart('2', 1)

    const receipt = shop.checkout()

    expect(receipt).toEqual({
      items: [
        { productId: '1', quantity: 2, totalPrice: 1000 },
        { productId: '2', quantity: 1, totalPrice: 25.5 }
      ],
      totalPrice: 1025.5
    })
    expect(productIn(shop, '1').quantity).toBe(1)
    expect(productIn(shop, '2').quantity).toBe(3)
    expect(shop.getCart()).toEqual([])
    expect(shop.getTotal()).toBe(0)
  })

  it('decreases stock by each cart quantity only once', () => {
    const shop = createShop(makeProducts())
    shop.addToCart('1', 2)

    shop.checkout()

    expect(productIn(shop, '1').quantity).toBe(1)
    expect(thrownBy(() => shop.checkout())).toBeInstanceOf(EmptyCartError)
    expect(productIn(shop, '1').quantity).toBe(1)
  })

  it('keeps the receipt independent from the cleared cart', () => {
    const shop = createShop(makeProducts())
    shop.addToCart('1', 1)

    const receipt = shop.checkout()
    receipt.items[0].quantity = 99

    expect(shop.getCart()).toEqual([])
    expect(receipt.totalPrice).toBe(500)
  })

  it('uses remaining stock for additions after checkout', () => {
    const shop = createShop(makeProducts())
    shop.addToCart('1', 2)
    shop.checkout()

    expect(shop.addToCart('1', 1)).toEqual({
      productId: '1',
      quantity: 1,
      totalPrice: 500
    })
    expect(thrownBy(() => shop.addToCart('1', 1))).toBeInstanceOf(
      InsufficientStockError
    )
  })
})
