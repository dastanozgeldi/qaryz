import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx } from "./_generated/server";
import {
  getMembership,
  getUserId,
  requireMembership,
  requireUserId,
} from "./access";
import { checkAmount, cleanNote, touch } from "./ledger";
import { recordAcceptedDebt } from "./statsLedger";

/** What the client needs about the bill a qaryz is a share of. */
function billSummary(bill: Doc<"bills">) {
  return {
    _id: bill._id,
    payerId: bill.payerId,
    total: bill.total,
    currency: bill.currency,
    note: bill.note,
    payerShare: bill.payerShare,
    shareCount: bill.shareCount,
  };
}

/**
 * Every qaryz in a group, newest first, each with its repayments (oldest
 * first) and the bill it's a share of, if any. Declined ones only show to
 * the two people involved.
 */
export const listForGroup = query({
  args: { groupId: v.id("groups") },
  handler: async (ctx, { groupId }) => {
    const userId = await getUserId(ctx);
    if (!userId || !(await getMembership(ctx, groupId, userId))) {
      return null;
    }
    const [debts, repayments, bills, group] = await Promise.all([
      ctx.db
        .query("debts")
        .withIndex("by_group", (q) => q.eq("groupId", groupId))
        .order("desc")
        .collect(),
      ctx.db
        .query("repayments")
        .withIndex("by_group", (q) => q.eq("groupId", groupId))
        .collect(),
      ctx.db
        .query("bills")
        .withIndex("by_group", (q) => q.eq("groupId", groupId))
        .collect(),
      ctx.db.get(groupId),
    ]);
    const billsById = new Map(bills.map((bill) => [bill._id, {
      ...billSummary(bill),
      currency: bill.currency === undefined ? (group?.currency ?? null) : bill.currency,
    }]));
    const repaymentsByDebt = new Map<Id<"debts">, Doc<"repayments">[]>();
    for (const repayment of repayments) {
      const list = repaymentsByDebt.get(repayment.debtId) ?? [];
      list.push(repayment);
      repaymentsByDebt.set(repayment.debtId, list);
    }
    return debts
      .filter(
        (debt) =>
          debt.status !== "declined" ||
          debt.lenderId === userId ||
          debt.borrowerId === userId,
      )
      .map((debt) => ({
        ...debt,
        currency: debt.currency === undefined ? (group?.currency ?? null) : debt.currency,
        repayments: repaymentsByDebt.get(debt._id) ?? [],
        bill: (debt.billId && billsById.get(debt.billId)) || null,
      }));
  },
});

/** Things waiting on the current user, across all their groups. */
export const inbox = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getUserId(ctx);
    if (!userId) {
      return [];
    }
    const [approvals, claims, settlements] = await Promise.all([
      ctx.db
        .query("debts")
        .withIndex("by_borrower_and_status", (q) =>
          q.eq("borrowerId", userId).eq("status", "pending"),
        )
        .collect(),
      ctx.db
        .query("repayments")
        .withIndex("by_lender_and_status", (q) =>
          q.eq("lenderId", userId).eq("status", "pending"),
        )
        .collect(),
      ctx.db
        .query("settlements")
        .withIndex("by_receiver_and_status", (q) =>
          q.eq("receiverId", userId).eq("status", "pending"),
        )
        .collect(),
    ]);

    const claimItems = await Promise.all(
      claims.map(async (repayment) => {
        const debt = await ctx.db.get(repayment.debtId);
        return debt
          ? {
              kind: "repayment" as const,
              groupId: debt.groupId,
              debt,
              repayment,
              counterpartId: debt.borrowerId,
              at: repayment._creationTime,
            }
          : null;
      }),
    );
    const items = [
      ...approvals.map((debt) => ({
        kind: "approval" as const,
        groupId: debt.groupId,
        debt,
        counterpartId: debt.lenderId,
        at: debt._creationTime,
      })),
      ...claimItems.filter((item) => item !== null),
      ...settlements.map((settlement) => ({
        kind: "settlement" as const,
        groupId: settlement.groupId,
        settlement,
        counterpartId: settlement.payerId,
        at: settlement._creationTime,
      })),
    ];

    const enriched = await Promise.all(
      items.map(async (item) => {
        const billId = "debt" in item ? item.debt.billId : undefined;
        const [group, counterpart, bill] = await Promise.all([
          ctx.db.get(item.groupId),
          getMembership(ctx, item.groupId, item.counterpartId),
          billId ? ctx.db.get(billId) : null,
        ]);
        return {
          ...item,
          bill: bill ? billSummary(bill) : null,
          // A one-on-one's stored name is only for its maker; it's with
          // the counterpart anyway.
          groupName:
            group?.kind === "pair"
              ? (counterpart?.name ?? "Someone")
              : (group?.name ?? "A group"),
          pair: group?.kind === "pair",
          currency: "debt" in item && item.debt.currency !== undefined
            ? item.debt.currency
            : (group?.currency ?? null),
          counterpart: {
            name: counterpart?.name ?? "Someone",
            image: counterpart?.image,
          },
        };
      }),
    );
    return enriched.sort((a, b) => b.at - a.at);
  },
});

/** The signed-in user, after checking they and `otherId` are both in the group. */
async function requirePair(
  ctx: MutationCtx,
  groupId: Id<"groups">,
  otherId: string,
) {
  const userId = await requireUserId(ctx);
  await requireMembership(ctx, groupId, userId);
  if (otherId === userId) {
    throw new ConvexError("You can't owe yourself.");
  }
  if (!(await getMembership(ctx, groupId, otherId))) {
    throw new ConvexError("That person isn't in this group.");
  }
  return userId;
}

/** Lender asks `borrowerId` to approve that they owe them. */
export const create = mutation({
  args: {
    groupId: v.id("groups"),
    borrowerId: v.string(),
    amount: v.number(),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await requirePair(ctx, args.groupId, args.borrowerId);
    checkAmount(args.amount);
    await touch(ctx, args.groupId);
    return await ctx.db.insert("debts", {
      groupId: args.groupId,
      lenderId: userId,
      borrowerId: args.borrowerId,
      amount: args.amount,
      currency: (await ctx.db.get(args.groupId))?.currency ?? null,
      note: cleanNote(args.note),
      status: "pending",
      recordedBy: "lender",
    });
  },
});

/**
 * Borrower adds that they owe `lenderId`. It counts right away: saying you
 * owe someone only works against you, so there's nothing for them to approve.
 */
export const owe = mutation({
  args: {
    groupId: v.id("groups"),
    lenderId: v.string(),
    amount: v.number(),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await requirePair(ctx, args.groupId, args.lenderId);
    checkAmount(args.amount);
    await touch(ctx, args.groupId);
    const debtId = await ctx.db.insert("debts", {
      groupId: args.groupId,
      lenderId: args.lenderId,
      borrowerId: userId,
      amount: args.amount,
      currency: (await ctx.db.get(args.groupId))?.currency ?? null,
      note: cleanNote(args.note),
      status: "active",
      recordedBy: "borrower",
    });
    await recordAcceptedDebt(ctx, debtId);
    return debtId;
  },
});

type Role = "lender" | "borrower";

async function loadDebtFor(
  ctx: MutationCtx,
  debtId: Id<"debts">,
  role: Role,
  expectedStatus: Doc<"debts">["status"],
) {
  const userId = await requireUserId(ctx);
  const debt = await ctx.db.get(debtId);
  if (!debt) {
    throw new ConvexError("This qaryz no longer exists.");
  }
  const ownerId = role === "lender" ? debt.lenderId : debt.borrowerId;
  if (ownerId !== userId) {
    throw new ConvexError("Only the other person can do that.");
  }
  if (debt.status !== expectedStatus) {
    throw new ConvexError("This qaryz has already been updated.");
  }
  return debt;
}

/** Borrower confirms they owe the money. */
export const approve = mutation({
  args: { debtId: v.id("debts") },
  handler: async (ctx, { debtId }) => {
    const debt = await loadDebtFor(ctx, debtId, "borrower", "pending");
    await ctx.db.patch(debtId, { status: "active", respondedAt: Date.now() });
    await recordAcceptedDebt(ctx, debtId);
    await touch(ctx, debt.groupId);
  },
});

/** Borrower says they don't owe this. */
export const decline = mutation({
  args: { debtId: v.id("debts") },
  handler: async (ctx, { debtId }) => {
    const debt = await loadDebtFor(ctx, debtId, "borrower", "pending");
    await ctx.db.patch(debtId, {
      status: "declined",
      respondedAt: Date.now(),
    });
    await touch(ctx, debt.groupId);
  },
});

/**
 * Lender takes back a request before it's answered. Cancelling the last
 * share of a split bill removes the bill too.
 */
export const cancel = mutation({
  args: { debtId: v.id("debts") },
  handler: async (ctx, { debtId }) => {
    const debt = await loadDebtFor(ctx, debtId, "lender", "pending");
    await ctx.db.delete(debtId);
    await touch(ctx, debt.groupId);
    if (debt.billId) {
      const billId = debt.billId;
      const otherShare = await ctx.db
        .query("debts")
        .withIndex("by_bill", (q) => q.eq("billId", billId))
        .first();
      if (!otherShare) {
        await ctx.db.delete(billId);
      }
    }
  },
});
