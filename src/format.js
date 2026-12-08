/**
 * Format an amount in SEK for display in the command-line interface.
 *
 * The shop stores prices as JavaScript numbers. Amounts are rounded before
 * they reach this helper, so formatting only has to guarantee two decimals.
 */
export function formatPrice (amount) {
  if (!Number.isFinite(amount)) {
    throw new TypeError('Price must be a finite number.')
  }

  return `${amount.toFixed(2)} SEK`
}
