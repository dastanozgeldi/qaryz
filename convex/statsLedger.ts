import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";

/** Freeze a legacy row before its group can change currency or disappear. */
export async function snapshotDebtCurrency(
  ctx: MutationCtx,
  debt: Doc<"debts">,
  groupCurrency: string | null,
) {
  if (debt.currency !== undefined) return debt;
  await ctx.db.patch(debt._id, { currency: groupCurrency });
  return { ...debt, currency: groupCurrency };
}

/**
 * Count accepted principal once, independently of repayments or membership.
 * The year starts when it counts as owed: approval, or creation for "I owe".
 * All writes share the debt mutation's transaction, including the marker.
 */
export async function recordAcceptedDebt(
  ctx: MutationCtx,
  debtId: Id<"debts">,
) {
  let debt = await ctx.db.get(debtId);
  if (
    !debt ||
    debt.statsRecorded ||
    (debt.status !== "active" && debt.status !== "settled")
  )
    return;

  if (debt.currency === undefined) {
    const group = await ctx.db.get(debt.groupId);
    debt = await snapshotDebtCurrency(ctx, debt, group?.currency ?? null);
  }
  const currency = debt.currency ?? null;
  // No meaningful sum can combine amounts whose currencies are unknown.
  // Keep their explicit null snapshots, but omit them from monetary totals.
  if (currency === null) {
    await ctx.db.patch(debtId, { statsRecorded: true });
    return;
  }
  const acceptedAt =
    debt.recordedBy === "borrower"
      ? debt._creationTime
      : (debt.respondedAt ?? debt._creationTime);
  const year = new Date(acceptedAt).getUTCFullYear();

  for (const [userId, role] of [
    [debt.lenderId, "lent"],
    [debt.borrowerId, "borrowed"],
  ] as const) {
    const row = await ctx.db
      .query("yearlyStats")
      .withIndex("by_user_and_year_and_currency", (q) =>
        q.eq("userId", userId).eq("year", year).eq("currency", currency),
      )
      .unique();
    const count = role === "lent" ? "lentCount" : "borrowedCount";
    if (row) {
      await ctx.db.patch(row._id, {
        [role]: row[role] + debt.amount,
        [count]: row[count] + 1,
      });
    } else {
      await ctx.db.insert("yearlyStats", {
        userId,
        year,
        currency,
        lent: role === "lent" ? debt.amount : 0,
        borrowed: role === "borrowed" ? debt.amount : 0,
        lentCount: role === "lent" ? 1 : 0,
        borrowedCount: role === "borrowed" ? 1 : 0,
      });
    }
  }
  await ctx.db.patch(debtId, { statsRecorded: true });
}

/** Preserve all legacy monetary history before changing a group's currency. */
export async function snapshotGroupCurrency(
  ctx: MutationCtx,
  group: Doc<"groups">,
) {
  const [debts, bills] = await Promise.all([
    ctx.db
      .query("debts")
      .withIndex("by_group", (q) => q.eq("groupId", group._id))
      .collect(),
    ctx.db
      .query("bills")
      .withIndex("by_group", (q) => q.eq("groupId", group._id))
      .collect(),
  ]);
  for (const debt of debts) {
    await snapshotDebtCurrency(ctx, debt, group.currency ?? null);
    await recordAcceptedDebt(ctx, debt._id);
  }
  for (const bill of bills) {
    if (bill.currency === undefined) {
      await ctx.db.patch(bill._id, { currency: group.currency ?? null });
    }
  }
}
