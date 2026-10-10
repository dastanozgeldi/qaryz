// Plain helpers shared by Convex functions and the client. No server imports
// here, so the client can import it without pulling in function code.

/** What's still owed on a qaryz, in hundredths. */
export function remaining(debt: { amount: number; repaid?: number }) {
  return Math.max(0, debt.amount - (debt.repaid ?? 0));
}
