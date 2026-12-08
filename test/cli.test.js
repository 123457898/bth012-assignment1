import { describe, expect, it, vi } from 'vitest'

import { runCli } from '../src/cli.js'
import { createShop } from '../src/shop.js'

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

function setUpCli (answers) {
  const shop = createShop(makeProducts())
  const output = []
  const errors = []
  const queue = [...answers]
  const askQuestion = vi.fn(async () => queue.shift() ?? 'quit')

  return {
    shop,
    output,
    errors,
    askQuestion,
    run: () =>
      runCli({
        shop,
        askQuestion,
        print: (line = '') => output.push(String(line)),
        printError: (line = '') => errors.push(String(line))
      })
  }
}

describe('runCli', () => {
  it('lists products with id, description, price and stock', async () => {
    const cli = setUpCli(['list', 'quit'])

    const result = await cli.run()

    expect(result).toEqual({ reason: 'quit' })
    expect(cli.output.join('\n')).toContain(
      '[1] Keyboard - 500.00 SEK (3 in stock)'
    )
    expect(cli.output.join('\n')).toContain('A mechanical keyboard')
    expect(cli.output.join('\n')).toContain(
      '[2] Mouse - 25.50 SEK (4 in stock)'
    )
  })

  it('adds a product to the cart and shows its updated contents and total', async () => {
    const cli = setUpCli(['add 1 2', 'cart', 'quit'])

    const result = await cli.run()

    expect(result).toEqual({ reason: 'quit' })
    expect(cli.shop.getCart()).toEqual([
      { productId: '1', quantity: 2, totalPrice: 1000 }
    ])
    expect(cli.output.join('\n')).toContain(
      'Added 2 x Keyboard to cart (1000.00 SEK).'
    )
    expect(cli.output.join('\n')).toContain('Keyboard x2 = 1000.00 SEK')
    expect(cli.output.join('\n')).toContain('Total: 1000.00 SEK')
    expect(cli.errors).toEqual([])
  })

  it('accepts mixed-case commands and extra whitespace', async () => {
    const cli = setUpCli(['  ADD   1   2  ', 'CART', 'QUIT'])

    await cli.run()

    expect(cli.shop.getCart()).toHaveLength(1)
    expect(cli.errors).toEqual([])
  })

  it('reports an unknown product and keeps looping', async () => {
    const cli = setUpCli(['add 99 1', 'quit'])

    const result = await cli.run()

    expect(result).toEqual({ reason: 'quit' })
    expect(cli.errors.join('\n')).toContain(
      'Product with id "99" was not found.'
    )
    expect(cli.shop.getCart()).toEqual([])
  })

  it('reports insufficient stock and keeps looping', async () => {
    const cli = setUpCli(['add 1 99', 'quit'])

    await cli.run()

    expect(cli.errors.join('\n')).toContain('only 3 available')
    expect(cli.shop.getCart()).toEqual([])
  })

  it('reports malformed add commands and invalid quantities', async () => {
    const cli = setUpCli(['add', 'add 1', 'add 1 two', 'add 1 1.5', 'quit'])

    await cli.run()

    expect(cli.errors.join('\n')).toContain(
      'Usage: add <product-id> <quantity>'
    )
    expect(cli.errors.join('\n')).toContain(
      'Quantity must be a positive whole number.'
    )
    expect(cli.shop.getCart()).toEqual([])
  })

  it('shows a friendly message for an empty cart', async () => {
    const cli = setUpCli(['cart', 'quit'])

    await cli.run()

    expect(cli.output.join('\n')).toContain('Your shopping cart is empty.')
  })

  it('rejects checkout with an empty cart and remains in the loop', async () => {
    const cli = setUpCli(['checkout', 'quit'])

    const result = await cli.run()

    expect(result).toEqual({ reason: 'quit' })
    expect(cli.errors.join('\n')).toContain('Your cart is empty.')
    expect(cli.shop.getTotal()).toBe(0)
    expect(cli.askQuestion).toHaveBeenCalledTimes(2)
  })

  it('checks out, prints a receipt and exits the loop', async () => {
    const cli = setUpCli(['add 1 2', 'add 2 1', 'checkout'])

    const result = await cli.run()

    expect(result).toEqual({
      reason: 'checkout',
      receipt: {
        items: [
          { productId: '1', quantity: 2, totalPrice: 1000 },
          { productId: '2', quantity: 1, totalPrice: 25.5 }
        ],
        totalPrice: 1025.5
      }
    })
    expect(cli.shop.getCart()).toEqual([])
    expect(cli.shop.getProducts().find((product) => product.id === '1').quantity).toBe(1)
    expect(cli.shop.getProducts().find((product) => product.id === '2').quantity).toBe(3)
    expect(cli.output.join('\n')).toContain('Checkout complete.')
    expect(cli.output.join('\n')).toContain('Keyboard x2 = 1000.00 SEK')
    expect(cli.output.join('\n')).toContain('Mouse x1 = 25.50 SEK')
    expect(cli.output.join('\n')).toContain('Total paid: 1025.50 SEK')
    expect(cli.askQuestion).toHaveBeenCalledTimes(3)
    expect(cli.errors).toEqual([])
  })

  it('prints help instead of treating it as an unknown command', async () => {
    const cli = setUpCli(['help', 'quit'])

    await cli.run()

    expect(cli.output.join('\n')).toContain('add <product-id> <quantity>')
    expect(cli.output.join('\n')).toContain('checkout')
    expect(cli.errors).toEqual([])
  })

  it('reports unknown commands without exiting', async () => {
    const cli = setUpCli(['dance', 'quit'])

    const result = await cli.run()

    expect(result).toEqual({ reason: 'quit' })
    expect(cli.errors.join('\n')).toContain('Unknown command: "dance"')
  })

  it('supports exit as an alias for quit', async () => {
    const cli = setUpCli(['exit'])

    const result = await cli.run()

    expect(result).toEqual({ reason: 'quit' })
    expect(cli.output.join('\n')).toContain('Goodbye!')
  })
})
