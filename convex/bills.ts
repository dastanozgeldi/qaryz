import { ConvexError, v } from "convex/values";
import { mutation } from "./_generated/server";
import { getMembership, requireMembership, requireUserId } from "./access";
import { checkAmount, cleanNote, touch } from "./ledger";

const MAX_SHARES = 100;

/**
 * Splits a bill the current user paid. `shares` lists everyone who was part
 * of it, the payer included if they took part, and must add up to `total`.
 * Each other person gets a pending qaryz for their share to approve.
 */
export const create = mutation({
  args: {
    groupId: v.id("groups"),
    total: v.number(),
    note: v.optional(v.string()),
    shares: v.array(v.object({ userId: v.string(), amount: v.number() })),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    await requireMembership(ctx, args.groupId, userId);
    const group = await ctx.db.get(args.groupId);
    const currency = group?.currency ?? null;
    checkAmount(args.total);
    const note = cleanNote(args.note);

    if (args.shares.length > MAX_SHARES) {
      throw new ConvexError(`Split it between at most ${MAX_SHARES} people.`);
    }
    const seen = new Set<string>();
    let sum = 0;
    for (const share of args.shares) {
      if (seen.has(share.userId)) {
        throw new ConvexError("Someone is in the split twice.");
      }
      seen.add(share.userId);
      checkAmount(share.amount);
      sum += share.amount;
      if (
        share.userId !== userId &&
        !(await getMembership(ctx, args.groupId, share.userId))
      ) {
        throw new ConvexError("Someone in the split isn't in this group.");
      }
    }
    if (sum !== args.total) {
      throw new ConvexError("The shares don't add up to the total.");
    }
    const others = args.shares.filter((share) => share.userId !== userId);
    if (others.length === 0) {
      throw new ConvexError("Add at least one other person to the split.");
    }

    const billId = await ctx.db.insert("bills", {
      groupId: args.groupId,
      payerId: userId,
      total: args.total,
      currency,
      note,
      payerShare: args.shares.find((share) => share.userId === userId)?.amount ?? 0,
      shareCount: args.shares.length,
    });
    for (const share of others) {
      await ctx.db.insert("debts", {
        groupId: args.groupId,
        lenderId: userId,
        borrowerId: share.userId,
        amount: share.amount,
        currency,
        note,
        status: "pending",
        recordedBy: "lender",
        billId,
      });
    }
    await touch(ctx, args.groupId);
    return { billId, requests: others.length };
  },
});
