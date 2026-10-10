import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { remaining } from "./amounts";

type Ctx = QueryCtx | MutationCtx;

/** Approved qaryz where `borrowerId` owes `lenderId`, oldest first. */
export async function openDebts(
  ctx: Ctx,
  groupId: Id<"groups">,
  borrowerId: string,
  lenderId: string,
) {
  const debts = await ctx.db
    .query("debts")
    .withIndex("by_lender_and_status", (q) =>
      q.eq("lenderId", lenderId).eq("status", "active"),
    )
    .filter((q) =>
      q.and(
        q.eq(q.field("groupId"), groupId),
        q.eq(q.field("borrowerId"), borrowerId),
      ),
    )
    .collect();
  return debts.sort(
    (a, b) =>
      (a.respondedAt ?? a._creationTime) - (b.respondedAt ?? b._creationTime),
  );
}

export function totalRemaining(debts: Doc<"debts">[]) {
  return debts.reduce((sum, debt) => sum + remaining(debt), 0);
}

export async function pendingRepayment(ctx: Ctx, debtId: Id<"debts">) {
  return await ctx.db
    .query("repayments")
    .withIndex("by_debt", (q) => q.eq("debtId", debtId))
    .filter((q) => q.eq(q.field("status"), "pending"))
    .first();
}

/** A settle-up between the two people that's waiting to be confirmed. */
export async function pendingSettlement(
  ctx: Ctx,
  groupId: Id<"groups">,
  a: string,
  b: string,
) {
  return await ctx.db
    .query("settlements")
    .withIndex("by_group", (q) => q.eq("groupId", groupId))
    .filter((q) =>
      q.and(
        q.eq(q.field("status"), "pending"),
        q.or(
          q.and(q.eq(q.field("payerId"), a), q.eq(q.field("receiverId"), b)),
          q.and(q.eq(q.field("payerId"), b), q.eq(q.field("receiverId"), a)),
        ),
      ),
    )
    .first();
}

/** Adds a confirmed payment to the qaryz, settling it once it's paid off. */
export async function applyPayment(
  ctx: MutationCtx,
  debt: Doc<"debts">,
  amount: number,
) {
  const repaid = (debt.repaid ?? 0) + amount;
  const paidOff = repaid >= debt.amount;
  await ctx.db.patch(debt._id, {
    repaid,
    ...(paidOff ? { status: "settled" as const, settledAt: Date.now() } : {}),
  });
  return paidOff;
}

/**
 * Spreads `amount` across `debts` oldest first, as confirmed repayments.
 * Re-reads each qaryz, since earlier writes in the same mutation may have
 * changed it.
 */
export async function allocate(
  ctx: MutationCtx,
  debts: Doc<"debts">[],
  amount: number,
  meta: {
    kind: "payment" | "offset";
    recordedById: string;
    settlementId: Id<"settlements">;
  },
) {
  let left = amount;
  for (const { _id } of debts) {
    if (left <= 0) {
      break;
    }
    const debt = await ctx.db.get(_id);
    if (!debt || debt.status !== "active") {
      continue;
    }
    const take = Math.min(remaining(debt), left);
    if (take <= 0) {
      continue;
    }
    await ctx.db.insert("repayments", {
      debtId: debt._id,
      groupId: debt.groupId,
      lenderId: debt.lenderId,
      amount: take,
      recordedBy: debt.lenderId === meta.recordedById ? "lender" : "borrower",
      status: "confirmed",
      respondedAt: Date.now(),
      kind: meta.kind,
      settlementId: meta.settlementId,
    });
    await applyPayment(ctx, debt, take);
    left -= take;
  }
  return amount - left;
}
