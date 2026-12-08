# Design Document — BTH012 Assignment 1, Part A

## 1. Purpose and scope

The application is a text-based shopping cart for a small fixed product
catalogue. A user can inspect products, add a chosen quantity of a product to a
cart, inspect the cart and its total, and check out. Checkout computes the final
price, decreases the available stock, prints a receipt and ends the session.
The user can also quit without buying anything.

The implementation deliberately separates business rules from terminal I/O so
that the rules can be tested without a real keyboard, terminal or child process.
Only standard JavaScript, Node.js built-in modules and the dependencies that
were already present in the course template are used.

## 2. Requirement traceability

| Assignment requirement | Implementation | Primary tests |
| --- | --- | --- |
| Product list with id, name, description, price and available quantity | `src/products.js` | `test/products.test.js` |
| Read user input with Node's `readline` module | `src/askQuestion.js`, `src/cli.js` | `test/cli.test.js` (injected prompt) |
| Add a product by id and quantity | `Shop.addToCart()` | `test/shop.test.js` |
| Cart is an array of `{ productId, quantity, totalPrice }` | `createShop()` closure | `test/shop.test.js` |
| `checkout` command, stock decrease, total calculation | `Shop.checkout()` | `test/shop.test.js`, `test/cli.test.js` |
| Display the cart total | `Shop.getTotal()`, `printCart()` | `test/shop.test.js`, `test/cli.test.js` |
| Loop after each action except quit/checkout | `runCli()` command loop | `test/cli.test.js` |
| Vitest unit tests including error and edge cases | `test/` (57 tests) | all test files |

## 3. Architecture

```text
src/index.js
  └── creates one Shop and starts the CLI
        ├── src/cli.js       command parsing, formatting, loop
        │     ├── src/format.js     two-decimal SEK formatting
        │     └── src/shop.js       business rules and state
        │           └── src/products.js    default catalogue
        └── src/askQuestion.js   readline adapter
```

The domain (`shop.js`) has no knowledge of `readline`, `process`, or console
output. `runCli()` receives its four collaborators as arguments:

```js
runCli({ shop, askQuestion, print, printError })
```

This dependency injection is the key testability decision. CLI tests can supply
a scripted `askQuestion()` and collect printed lines instead of starting a real
terminal. The production entry point supplies the real readline functions.

### Shop API

| Member | Responsibility |
| --- | --- |
| `addToCart(productId, quantity)` | Validate and add/merge a cart line. Returns a copy of the line. |
| `getCart()` | Return defensive copies of cart lines. |
| `getProducts()` | Return defensive copies of catalogue products. |
| `getTotal()` | Sum line totals and round to two decimals. |
| `checkout()` | Validate cart, create receipt, decrease stock, clear cart. |

Each call to `createShop()` creates a separate catalogue copy and cart. There is
no module-level mutable state, so tests and future concurrent sessions cannot
leak state into each other.

## 4. Data model

```js
Product {
  id: string
  name: string
  description: string
  price: number        // SEK, non-negative
  quantity: number     // available units, non-negative integer
}

CartLine {
  productId: string
  quantity: number
  totalPrice: number   // price × quantity, rounded to 2 decimals
}

Receipt {
  items: CartLine[]
  totalPrice: number
}
```

The cart and receipt intentionally contain only the fields required by the
assignment. The CLI looks up the product name for display rather than storing a
duplicated name in every cart line.

## 5. Control flow

### Adding a product

1. Reject a quantity that is not a positive integer.
2. Normalise the product id and find the product.
3. If no product exists, throw `ProductNotFoundError`.
4. Count units of the same product already in the cart.
5. If requested units exceed `stock - alreadyInCart`, throw
   `InsufficientStockError`.
6. Merge with the existing line or append a new line.
7. Recalculate the line total and return a defensive copy.

Stock itself is not changed in this step.

### Checkout

1. If the cart is empty, throw `EmptyCartError`; nothing else changes.
2. Snapshot the receipt lines and calculate the total.
3. Verify every line against stock before changing any product.
4. Decrease each product's quantity exactly once.
5. Clear the cart.
6. Return `{ items, totalPrice }`.

The validate-all-then-decrement order keeps checkout atomic if an internal
invariant is ever broken.

### CLI loop

The CLI prints a short welcome, reads a command, dispatches it, and repeats.
`quit`/`exit` and successful `checkout` return from the loop and close readline
in `index.js`'s `finally` block. Expected shop errors are converted into
friendly messages and the loop continues. Unexpected errors are re-thrown and
handled by the entry point.

## 6. Error handling

| Error class | Code | Trigger | CLI behaviour |
| --- | --- | --- | --- |
| `ProductNotFoundError` | `PRODUCT_NOT_FOUND` | Unknown or blank product id | Print reason, continue |
| `InvalidQuantityError` | `INVALID_QUANTITY` | Zero, negative, fractional, non-finite or non-number quantity | Print reason, continue |
| `InsufficientStockError` | `INSUFFICIENT_STOCK` | Requested units exceed remaining stock | Print reason, continue |
| `EmptyCartError` | `EMPTY_CART` | `checkout` with no lines | Print reason, continue |
| `TypeError` | — | Invalid initial catalogue | Fail fast at startup |

All expected domain errors inherit from `ShopError`. This gives the CLI a single
safe catch boundary while allowing tests to assert the specific error type and
machine-readable code. The CLI deliberately re-throws unknown errors so real
programming bugs are not silently swallowed.

## 7. Testing strategy

Tests were written before the implementation. The first run failed because the
modules did not exist yet; implementation started only after the expected
behaviour was specified.

### Test layers

| Layer | File | Focus |
| --- | --- | --- |
| Catalogue | `test/products.test.js` | Required properties, positive values, unique ids |
| Domain unit tests | `test/shop.test.js` | Add/merge, stock boundaries, invalid input, totals, rounding, checkout, isolation, defensive copies |
| Formatting | `test/format.test.js` | Two decimals, currency suffix, invalid amounts |
| CLI integration | `test/cli.test.js` | Full command loop, successful checkout, every error path, aliases, whitespace/case |

### Important edge cases covered

- Adding exactly the available stock succeeds; one more fails.
- Existing cart units count towards the stock limit.
- A failed add leaves the cart and stock unchanged.
- Empty checkout does not change stock.
- Checkout decreases each product only once.
- A second checkout after a successful one is rejected as empty.
- Price `0.1 × 3` produces `0.30`, not a floating-point artefact.
- Returned catalogue/cart objects cannot mutate internal state.
- Invalid quantities include `0`, negatives, fractions, `NaN`, `Infinity`,
  numeric strings, `null` and `undefined`.
- Invalid initial catalogues (duplicate ids, negative price, fractional stock)
  fail fast.
- Unknown commands and malformed `add` commands do not terminate the loop.

The suite contains 57 tests: 33 domain, 12 CLI integration, 3 catalogue and 9
formatting tests. `npm test` and `npm run tests` both execute the suite once;
`npm run test:watch` is available during development.

## 8. Simplicity and deliberate trade-offs

- **Closure over class hierarchy:** `createShop()` returns a small object. State
  is private, and there is no inheritance to explain.
- **One domain module:** cart, totals and checkout share the same invariants, so
  splitting them would add files without reducing complexity.
- **Small error classes:** they make error handling explicit without a generic
  error-code string scattered through the code.
- **Plain numbers for money:** the assignment does not require a currency
  library or integer-cent accounting. Rounding is centralised in `roundMoney()`
  and covered by tests. A production system with tax/currency conversion should
  use integer minor units or a decimal library.
- **No persistence or concurrency:** the course brief describes one interactive
  process. State is intentionally in memory and starts fresh on every run.

## 9. Assumptions

The full list is also in `README.md`. The main decisions are:

1. Inventory decreases at checkout, not when an item is added.
2. Empty checkout is an error and returns to the command loop.
3. Successful checkout ends the loop, as required by the brief.
4. Quantities must be positive integers.
5. Repeated additions merge and are checked cumulatively against stock.
6. Prices are in SEK and displayed with two decimals.
7. Product ids are strings; numeric ids are accepted for robustness in tests.
8. A malformed initial catalogue is rejected immediately.
9. Public getters and add return defensive copies.
10. A checkout receipt is independent of the cleared cart.

## 10. Running and verification

```bash
npm install
npm test
npm run tests
npm run lint
npm start
```

Docker, following the course submission workflow:

```bash
docker build --no-cache -t assignment1 .
docker run --rm -it assignment1
```

The Dockerfile clones this project's public GitHub repository inside the image,
as required by the course instructions:

```text
https://github.com/123457898/bth012-assignment1.git
```

The image uses Node 24 because the course template's current ESLint 10 /
Vitest 4 toolchain requires a supported Node release (the original Node 23
image produced engine warnings).

Verification completed for this submission:

| Check | Result |
| --- | --- |
| `npm run tests` on the host | 57/57 passed |
| `npm run lint` | passed |
| Fresh clone of the public repository | succeeded |
| `docker build --no-cache -t assignment1 .` | succeeded |
| `npm run tests` inside the built image | 57/57 passed |
| Full CLI flow in the container | `list → add 1 2 → cart → checkout`, correct `1798.00 SEK` total, exit code 0 |

