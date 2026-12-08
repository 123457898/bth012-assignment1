import { products as defaultProducts } from './products.js'

/** Base class for expected, user-facing shop errors. */
export class ShopError extends Error {
  constructor (code, message) {
    super(message)
    this.name = new.target.name
    this.code = code
  }
}

export class ProductNotFoundError extends ShopError {
  constructor (productId) {
    super(
      'PRODUCT_NOT_FOUND',
      `Product with id "${String(productId ?? '')}" was not found.`
    )
  }
}

export class InvalidQuantityError extends ShopError {
  constructor (quantity) {
    super('INVALID_QUANTITY', 'Quantity must be a positive whole number.')
    this.quantity = quantity
  }
}

export class InsufficientStockError extends ShopError {
  constructor (productId, requested, available) {
    super(
      'INSUFFICIENT_STOCK',
      `Cannot add ${requested} unit(s) of product "${productId}"; ` +
        `only ${available} available.`
    )
    this.productId = productId
    this.requested = requested
    this.available = available
  }
}

export class EmptyCartError extends ShopError {
  constructor () {
    super(
      'EMPTY_CART',
      'Your cart is empty. Add at least one product before checking out.'
    )
  }
}

const CENTS_PER_CURRENCY_UNIT = 100

/**
 * Round a monetary amount to two decimals.
 *
 * Prices are simple JavaScript numbers because the assignment does not ask
 * for a currency library. Rounding each line and the final total avoids the
 * familiar floating-point artefacts (for example 0.1 * 3 becoming
 * 0.30000000000000004).
 */
function roundMoney (amount) {
  return (
    Math.round((amount + Number.EPSILON) * CENTS_PER_CURRENCY_UNIT) /
    CENTS_PER_CURRENCY_UNIT
  )
}

function assertValidCatalogue (initialProducts) {
  if (!Array.isArray(initialProducts)) {
    throw new TypeError('The product catalogue must be an array.')
  }

  const ids = new Set()

  initialProducts.forEach((product, index) => {
    if (product === null || typeof product !== 'object' || Array.isArray(product)) {
      throw new TypeError(`Product at index ${index} must be an object.`)
    }

    if (typeof product.id !== 'string' || product.id.trim() === '') {
      throw new TypeError(`Product at index ${index} must have a non-empty string id.`)
    }

    const id = product.id.trim()

    if (ids.has(id)) {
      throw new TypeError(`Product id "${id}" must be unique.`)
    }

    if (typeof product.name !== 'string' || product.name.trim() === '') {
      throw new TypeError(`Product "${id}" must have a non-empty name.`)
    }

    if (typeof product.description !== 'string') {
      throw new TypeError(`Product "${id}" must have a string description.`)
    }

    if (
      typeof product.price !== 'number' ||
      !Number.isFinite(product.price) ||
      product.price < 0
    ) {
      throw new TypeError(`Product "${id}" must have a non-negative price.`)
    }

    if (!Number.isInteger(product.quantity) || product.quantity < 0) {
      throw new TypeError(
        `Product "${id}" must have a non-negative integer quantity.`
      )
    }

    ids.add(id)
  })
}

function normaliseProductId (productId) {
  if (typeof productId === 'number') {
    return Number.isFinite(productId) ? String(productId) : ''
  }

  return typeof productId === 'string' ? productId.trim() : ''
}

function assertValidQuantity (quantity) {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new InvalidQuantityError(quantity)
  }
}

/**
 * Create an independent shop with its own catalogue and cart.
 *
 * The returned API is intentionally small and free of readline/CLI concerns,
 * which keeps all business rules easy to unit test.
 */
export function createShop (initialProducts = defaultProducts) {
  assertValidCatalogue(initialProducts)

  const catalogue = initialProducts.map((product) => ({
    ...product,
    id: product.id.trim()
  }))
  let cart = []

  function getProducts () {
    return catalogue.map((product) => ({ ...product }))
  }

  function getCart () {
    return cart.map((line) => ({ ...line }))
  }

  function addToCart (productId, quantity) {
    assertValidQuantity(quantity)

    const id = normaliseProductId(productId)
    const product = catalogue.find((candidate) => candidate.id === id)

    if (!product) {
      throw new ProductNotFoundError(productId)
    }

    const existingLine = cart.find((line) => line.productId === id)
    const quantityAlreadyInCart = existingLine?.quantity ?? 0
    const availableForThisCart = product.quantity - quantityAlreadyInCart

    if (quantity > availableForThisCart) {
      throw new InsufficientStockError(id, quantity, availableForThisCart)
    }

    if (existingLine) {
      existingLine.quantity += quantity
      existingLine.totalPrice = roundMoney(
        existingLine.quantity * product.price
      )
      return { ...existingLine }
    }

    const line = {
      productId: product.id,
      quantity,
      totalPrice: roundMoney(quantity * product.price)
    }
    cart.push(line)

    return { ...line }
  }

  function getTotal () {
    return roundMoney(
      cart.reduce((total, line) => total + line.totalPrice, 0)
    )
  }

  function checkout () {
    if (cart.length === 0) {
      throw new EmptyCartError()
    }

    const items = getCart()
    const totalPrice = getTotal()
    const productsToDecrement = cart.map((line) => {
      const product = catalogue.find(
        (candidate) => candidate.id === line.productId
      )

      // The cart is only changed through addToCart(), which validates stock.
      // Verify every line before changing inventory so checkout is atomic if
      // an internal bug ever breaks that invariant.
      if (!product || product.quantity < line.quantity) {
        throw new Error(
          `Cannot check out product "${line.productId}": stock invariant broken.`
        )
      }

      return { product, quantity: line.quantity }
    })

    for (const { product, quantity } of productsToDecrement) {
      product.quantity -= quantity
    }

    cart = []

    return { items, totalPrice }
  }

  return {
    addToCart,
    checkout,
    getCart,
    getProducts,
    getTotal
  }
}
