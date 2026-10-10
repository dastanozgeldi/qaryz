/**
 * Splits `total` (hundredths) equally between `userIds`. A whole total is
 * split in whole units, so 10 000 three ways is 3 334 + 3 333 + 3 333
 * rather than 3 333.33 each. Whatever doesn't divide evenly goes to the
 * payer first, so friends never pay the odd extra.
 */
export function splitEqually(total: number, userIds: string[], payerId: string) {
  const shares = new Map<string, number>();
  if (userIds.length === 0 || total <= 0) {
    return shares;
  }
  // Payer first, so they take any leftover.
  const order = [
    ...userIds.filter((id) => id === payerId),
    ...userIds.filter((id) => id !== payerId),
  ];
  let unit = total % 100 === 0 ? 100 : 1;
  if (Math.floor(total / unit / order.length) === 0) {
    unit = 1;
  }
  const units = total / unit;
  const base = Math.floor(units / order.length);
  let leftover = units - base * order.length;
  for (const id of order) {
    const extra = leftover > 0 ? 1 : 0;
    leftover -= extra;
    shares.set(id, (base + extra) * unit);
  }
  return shares;
}
