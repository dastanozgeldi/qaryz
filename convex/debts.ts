import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx } from "./_generated/server";
import {
  getMembership,
  getUserId,
  requireMembership,
  requireUserId,
} from "./access";

const MAX_AMOUNT = 100_000_000_000_000; // one trillion, in hundredths
const MAX_NOTE_LENGTH = 140;

/** Every qaryz in a group, newest first. Declined ones only show to the two people involved. */
export const listForGroup = query({
  args: { groupId: v.id("groups") },
  handler: async (ctx, { groupId }) => {
    const userId = await getUserId(ctx);
    if (!userId || !(await getMembership(ctx, groupId, userId))) {
      return null;
    }
    const debts = await ctx.db
      .query("debts")
      .withIndex("by_group", (q) => q.eq("groupId", groupId))
      .order("desc")
      .collect();
    return debts.filter(
      (debt) =>
        debt.status !== "declined" ||
        debt.lenderId === userId ||
        debt.borrowerId === userId,
    );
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
    const [approvals, lent] = await Promise.all([
      ctx.db
        .query("debts")
        .withIndex("by_borrower_and_status", (q) =>
          q.eq("borrowerId", userId).eq("status", "pending"),
        )
        .collect(),
      ctx.db
        .query("debts")
        .withIndex("by_lender_and_status", (q) =>
          q.eq("lenderId", userId).eq("status", "active"),
        )
        .collect(),
    ]);
    const repayments = lent.filter(
      (debt) => debt.repaymentClaimedAt !== undefined,
    );

    const items = [
      ...approvals.map((debt) => ({
        kind: "approval" as const,
        debt,
        counterpartId: debt.lenderId,
        at: debt._creationTime,
      })),
      ...repayments.map((debt) => ({
        kind: "repayment" as const,
        debt,
        counterpartId: debt.borrowerId,
        at: debt.repaymentClaimedAt!,
      })),
    ];

    const enriched = await Promise.all(
      items.map(async (item) => {
        const [group, counterpart] = await Promise.all([
          ctx.db.get(item.debt.groupId),
          getMembership(ctx, item.debt.groupId, item.counterpartId),
        ]);
        return {
          ...item,
          groupName: group?.name ?? "A group",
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

export const create = mutation({
  args: {
    groupId: v.id("groups"),
    borrowerId: v.string(),
    amount: v.number(),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    await requireMembership(ctx, args.groupId, userId);
    if (args.borrowerId === userId) {
      throw new ConvexError("You can't owe yourself.");
    }
    if (!(await getMembership(ctx, args.groupId, args.borrowerId))) {
      throw new ConvexError("That person isn't in this group.");
    }
    if (
      !Number.isInteger(args.amount) ||
      args.amount <= 0 ||
      args.amount > MAX_AMOUNT
    ) {
      throw new ConvexError("Enter an amount greater than zero.");
    }
    const note = args.note?.trim();
    if (note && note.length > MAX_NOTE_LENGTH) {
      throw new ConvexError(
        `Keep the note under ${MAX_NOTE_LENGTH} characters.`,
      );
    }
    return await ctx.db.insert("debts", {
      groupId: args.groupId,
      lenderId: userId,
      borrowerId: args.borrowerId,
      amount: args.amount,
      note: note || undefined,
      status: "pending",
    });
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
    await loadDebtFor(ctx, debtId, "borrower", "pending");
    await ctx.db.patch(debtId, { status: "active", respondedAt: Date.now() });
  },
});

/** Borrower says they don't owe this. */
export const decline = mutation({
  args: { debtId: v.id("debts") },
  handler: async (ctx, { debtId }) => {
    await loadDebtFor(ctx, debtId, "borrower", "pending");
    await ctx.db.patch(debtId, {
      status: "declined",
      respondedAt: Date.now(),
    });
  },
});

/** Lender takes back a request before it's answered. */
export const cancel = mutation({
  args: { debtId: v.id("debts") },
  handler: async (ctx, { debtId }) => {
    await loadDebtFor(ctx, debtId, "lender", "pending");
    await ctx.db.delete(debtId);
  },
});

/** Borrower says they've paid it back; the lender has to confirm. */
export const claimRepayment = mutation({
  args: { debtId: v.id("debts") },
  handler: async (ctx, { debtId }) => {
    const debt = await loadDebtFor(ctx, debtId, "borrower", "active");
    if (debt.repaymentClaimedAt === undefined) {
      await ctx.db.patch(debtId, { repaymentClaimedAt: Date.now() });
    }
  },
});

/** Lender says they haven't received the repayment yet. */
export const rejectRepayment = mutation({
  args: { debtId: v.id("debts") },
  handler: async (ctx, { debtId }) => {
    await loadDebtFor(ctx, debtId, "lender", "active");
    await ctx.db.patch(debtId, { repaymentClaimedAt: undefined });
  },
});

/** Lender marks it paid back, with or without a claim from the borrower. */
export const settle = mutation({
  args: { debtId: v.id("debts") },
  handler: async (ctx, { debtId }) => {
    await loadDebtFor(ctx, debtId, "lender", "active");
    await ctx.db.patch(debtId, { status: "settled", settledAt: Date.now() });
  },
});
