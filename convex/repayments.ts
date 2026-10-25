import { ConvexError, v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { mutation, type MutationCtx } from "./_generated/server";
import { requireUserId } from "./access";
import { remaining } from "./amounts";
import { applyPayment, pendingRepayment, pendingSettlement, touch } from "./ledger";

/**
 * Records money paid back towards a qaryz. From the lender it counts right
 * away; from the borrower it waits for the lender to confirm.
 */
export const record = mutation({
  args: { debtId: v.id("debts"), amount: v.number() },
  handler: async (ctx, { debtId, amount }) => {
    const userId = await requireUserId(ctx);
    const debt = await ctx.db.get(debtId);
    if (!debt) {
      throw new ConvexError("This qaryz no longer exists.");
    }
    const role =
      debt.lenderId === userId
        ? "lender"
        : debt.borrowerId === userId
          ? "borrower"
          : null;
    if (!role) {
      throw new ConvexError("Only the two people in this qaryz can do that.");
    }
    if (debt.status !== "active") {
      throw new ConvexError("This qaryz isn't open anymore.");
    }
    if (!Number.isInteger(amount) || amount <= 0) {
      throw new ConvexError("Enter an amount greater than zero.");
    }

    if (await pendingSettlement(ctx, debt.groupId, debt.lenderId, debt.borrowerId)) {
      throw new ConvexError(
        "There's a settle-up between you two waiting to be confirmed. Answer that first.",
      );
    }
    const pending = await pendingRepayment(ctx, debtId);
    await touch(ctx, debt.groupId);
    if (role === "borrower") {
      if (pending) {
        throw new ConvexError(
          "You already have a payment waiting to be confirmed.",
        );
      }
      if (amount > remaining(debt)) {
        throw new ConvexError("That's more than what's still owed.");
      }
      await ctx.db.insert("repayments", {
        debtId,
        groupId: debt.groupId,
        lenderId: debt.lenderId,
        amount,
        recordedBy: "borrower",
        status: "pending",
      });
      return { paidOff: false };
    }

    // The borrower's pending payment may be this same money, so leave room
    // for it rather than risk counting it twice.
    if (amount > remaining(debt) - (pending?.amount ?? 0)) {
      throw new ConvexError(
        pending
          ? "That's more than what's owed once the payment waiting for you is counted. Confirm or reject that one first."
          : "That's more than what's still owed.",
      );
    }
    await ctx.db.insert("repayments", {
      debtId,
      groupId: debt.groupId,
      lenderId: debt.lenderId,
      amount,
      recordedBy: "lender",
      status: "confirmed",
      respondedAt: Date.now(),
    });
    return { paidOff: await applyPayment(ctx, debt, amount) };
  },
});

async function loadPendingForLender(
  ctx: MutationCtx,
  repaymentId: Id<"repayments">,
) {
  const userId = await requireUserId(ctx);
  const repayment = await ctx.db.get(repaymentId);
  if (!repayment) {
    throw new ConvexError("This payment no longer exists.");
  }
  if (repayment.lenderId !== userId) {
    throw new ConvexError("Only the person who's owed can do that.");
  }
  if (repayment.status !== "pending") {
    throw new ConvexError("This payment has already been answered.");
  }
  const debt = await ctx.db.get(repayment.debtId);
  if (!debt || debt.status !== "active") {
    throw new ConvexError("This qaryz isn't open anymore.");
  }
  return { repayment, debt };
}

/** Lender confirms they received a payment the borrower recorded. */
export const confirm = mutation({
  args: { repaymentId: v.id("repayments") },
  handler: async (ctx, { repaymentId }) => {
    const { repayment, debt } = await loadPendingForLender(ctx, repaymentId);
    await ctx.db.patch(repaymentId, {
      status: "confirmed",
      respondedAt: Date.now(),
    });
    await touch(ctx, debt.groupId);
    return { paidOff: await applyPayment(ctx, debt, repayment.amount) };
  },
});

/** Lender says they haven't received a payment the borrower recorded. */
export const reject = mutation({
  args: { repaymentId: v.id("repayments") },
  handler: async (ctx, { repaymentId }) => {
    const { debt } = await loadPendingForLender(ctx, repaymentId);
    await ctx.db.patch(repaymentId, {
      status: "rejected",
      respondedAt: Date.now(),
    });
    await touch(ctx, debt.groupId);
  },
});
