import { formatPrice } from './format.js'
import { EmptyCartError, ShopError } from './shop.js'

const HELP_LINES = [
  'Commands:',
  '  list                         Show the product catalogue',
  '  add <product-id> <quantity>  Add units to the cart',
  '  cart                         Show the cart and its total',
  '  checkout                     Pay for the cart and exit',
  '  quit                         Exit without checking out'
]

function findProduct (shop, productId) {
  return shop.getProducts().find((product) => product.id === productId)
}

function printProducts (shop, print) {
  const products = shop.getProducts()

  if (products.length === 0) {
    print('The product catalogue is empty.')
    return
  }

  print('Products:')
  for (const product of products) {
    print(
      `[${product.id}] ${product.name} - ${formatPrice(product.price)} ` +
        `(${product.quantity} in stock)`
    )
    print(`    ${product.description}`)
  }
}

function printCart (shop, print) {
  const cart = shop.getCart()

  if (cart.length === 0) {
    print('Your shopping cart is empty.')
    return
  }

  print('Shopping cart:')
  for (const line of cart) {
    const product = findProduct(shop, line.productId)
    const name = product?.name ?? `Product ${line.productId}`
    print(`  ${name} x${line.quantity} = ${formatPrice(line.totalPrice)}`)
  }
  print(`Total: ${formatPrice(shop.getTotal())}`)
}

/**
 * Run the text-based shopping cart until the user checks out or quits.
 *
 * `askQuestion`, `print` and `printError` are injected so the whole
 * interaction can be tested without starting a real terminal session.
 */
export async function runCli ({
  shop,
  askQuestion,
  print = console.log,
  printError = console.error
}) {
  print('Welcome to the BTH012 shop!')
  print('Type "help" for available commands.')

  while (true) {
    const answer = await askQuestion('> ')
    const input = String(answer ?? '').trim()

    if (input === '') {
      continue
    }

    const [commandToken, ...args] = input.split(/\s+/)
    const command = commandToken.toLowerCase()

    switch (command) {
      case 'help':
        print(HELP_LINES.join('\n'))
        break

      case 'list':
      case 'products':
        printProducts(shop, print)
        break

      case 'add': {
        if (args.length !== 2) {
          printError('Invalid add command. Usage: add <product-id> <quantity>')
          break
        }

        try {
          const line = shop.addToCart(args[0], Number(args[1]))
          const product = findProduct(shop, line.productId)
          const name = product?.name ?? `Product ${line.productId}`
          print(
            `Added ${line.quantity} x ${name} to cart ` +
              `(${formatPrice(line.totalPrice)}).`
          )
        } catch (error) {
          if (!(error instanceof ShopError)) {
            throw error
          }

          printError(`Could not add product: ${error.message}`)
        }
        break
      }

      case 'cart':
        printCart(shop, print)
        break

      case 'checkout': {
        try {
          const receipt = shop.checkout()
          print('Checkout complete. Thank you!')
          for (const line of receipt.items) {
            const product = findProduct(shop, line.productId)
            const name = product?.name ?? `Product ${line.productId}`
            print(
              `  ${name} x${line.quantity} = ${formatPrice(line.totalPrice)}`
            )
          }
          print(`Total paid: ${formatPrice(receipt.totalPrice)}`)
          return { reason: 'checkout', receipt }
        } catch (error) {
          if (!(error instanceof EmptyCartError)) {
            throw error
          }

          printError(`Checkout failed: ${error.message}`)
        }
        break
      }

      case 'quit':
      case 'exit':
        print('Goodbye!')
        return { reason: 'quit' }

      default:
        printError(
          `Unknown command: "${commandToken}". Type "help" for available commands.`
        )
    }
  }
}
