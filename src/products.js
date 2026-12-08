/**
 * Demo catalogue used by the command-line application.
 *
 * Prices are expressed in SEK and `quantity` is the number of units
 * currently available. The array is frozen so that the demo data cannot
 * be changed accidentally; `createShop()` makes its own working copy.
 */
export const products = Object.freeze([
  Object.freeze({
    id: '1',
    name: 'Mechanical Keyboard',
    description: 'Compact mechanical keyboard with brown switches.',
    price: 899,
    quantity: 5
  }),
  Object.freeze({
    id: '2',
    name: 'Wireless Mouse',
    description: 'Ergonomic wireless mouse with a silent click.',
    price: 349,
    quantity: 10
  }),
  Object.freeze({
    id: '3',
    name: 'USB-C Hub',
    description: 'Seven-port USB-C hub with HDMI and card readers.',
    price: 499,
    quantity: 3
  }),
  Object.freeze({
    id: '4',
    name: 'Laptop Stand',
    description: 'Adjustable aluminium stand for laptops up to 17 inches.',
    price: 249.5,
    quantity: 4
  })
])
