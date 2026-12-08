# BTH012 Assignment 1, part A: Text-based shopping cart

A small Node.js shopping cart that runs in the terminal. The exercise is
implemented with standard JavaScript, Node's built-in `readline` module and
Vitest (both already present in the course template).

## Run the application

```bash
npm install
npm start
```

Alternatively, with Docker installed:

```bash
docker build --no-cache -t bth-a1 .
docker run --rm -it bth-a1
```

The application prints the product catalogue and then accepts commands:

```text
Welcome to the BTH012 shop!
Type "help" for available commands.
> list
Products:
[1] Mechanical Keyboard - 899.00 SEK (5 in stock)
...
> add 1 2
Added 2 x Mechanical Keyboard to cart (1798.00 SEK).
> cart
Shopping cart:
  Mechanical Keyboard x2 = 1798.00 SEK
Total: 1798.00 SEK
> checkout
Checkout complete. Thank you!
  Mechanical Keyboard x2 = 1798.00 SEK
Total paid: 1798.00 SEK
```

### Commands

| Command | Description |
| --- | --- |
| `list` (or `products`) | Show ids, descriptions, prices and available stock. |
| `add <product-id> <quantity>` | Add a positive whole number of units. |
| `cart` | Show cart lines and the current total. |
| `checkout` | Validate the cart, pay, decrease stock, clear the cart and exit. |
| `quit` (or `exit`) | Exit without checking out. |
| `help` | Show the command list. |

Errors (unknown product, too few units in stock, invalid quantity, empty
checkout) are printed and the command loop continues so the user can try again.

## Run the tests

```bash
npm test          # one-off Vitest run
npm run tests     # alias for the command used in the course instructions
npm run test:watch
npm run lint
```

There are 57 unit/integration tests. They cover the catalogue, cart totals,
rounding, stock validation, successful and empty checkout, defensive copies,
and complete command-line flows (including all error paths). The tests were
written before the implementation; the initial run failed because the modules
did not exist yet.

## Documentation

- [Design document](docs/DESIGN.md): architecture, data model, flow, error
  handling, requirement traceability and test strategy.
- [Video walkthrough script](docs/VIDEO_WALKTHROUGH.md): a timed 16–18 minute
  explanation that covers tests first and then the corresponding implementation.

## Structure

```text
src/
  products.js    Demo catalogue (ids, descriptions, prices and stock)
  shop.js        Testable domain: cart, stock validation, totals, checkout
  format.js      SEK formatting for the terminal
  cli.js         Command parsing and user interaction, with injected I/O
  askQuestion.js Readline wrapper supplied by the template
  index.js       Application entry point / wiring
test/
  products.test.js
  shop.test.js
  cli.test.js
  format.test.js
docs/
  DESIGN.md
  VIDEO_WALKTHROUGH.md
```

`shop.js` knows nothing about terminals, which is what makes the business rules
straightforward to test. `runCli()` receives `shop`, `askQuestion`, `print` and
`printError` as dependencies, so the CLI can be exercised with a scripted list
of answers instead of a real stdin stream.

## Assumptions recorded for ambiguous parts of the specification

The assignment deliberately leaves some details open. The implementation makes
these assumptions, all of which are covered by tests:

1. **Stock changes at checkout, not when adding to the cart.** Adding units
   validates availability against both the catalogue and units already in the
   cart, but inventory is decreased exactly once, during successful checkout.
   Two shops created from the same catalogue are independent.
2. **Checkout with an empty cart is an error, not a zero-value purchase.** The
   CLI displays the reason and returns to the command loop.
3. **A successful checkout ends the command loop** because the specification
   says the loop continues “unless the user chooses to quit or check out”. The
   cart is cleared and the receipt is printed before returning.
4. **Quantities are positive whole numbers.** Zero, negative, fractional,
   non-finite and non-numeric values are rejected.
5. **Requests are cumulative.** Adding two units and then two more of the same
   product requires four units in stock; repeated additions are merged into one
   cart line whose `totalPrice` is recalculated.
6. **The cart stores `productId`, `quantity` and `totalPrice`** exactly as
   requested. The line total is `price × quantity`; the cart total is the sum of
   line totals. Both are rounded to two decimals to avoid floating-point
   artefacts.
7. **Prices are displayed in SEK** and are represented as plain numbers. No
   currency library or additional dependency is used.
8. **Product ids are strings.** Numeric ids supplied by tests are converted to
   strings; blank and unknown ids produce `ProductNotFoundError`.
9. **Invalid initial catalogues are rejected** with `TypeError`: duplicate ids,
   negative prices and non-integer/negative stock make the shop state unsafe.
10. **Defensive copies are returned** by `getProducts()`, `getCart()` and
    `addToCart()`, so callers cannot mutate shop state accidentally.
