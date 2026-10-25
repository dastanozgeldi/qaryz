import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import {
  getMembership,
  getUserId,
  requireMembership,
  requireUserId,
} from "./access";
import {
  allocate,
  openDebts,
  pendingRepayment,
  pendingSettlement,
  totalRemaining,
  touch,
} from "./ledger";

/** What `a` and `b` owe each other in a group, on approved qaryz. */
async function position(
  ctx: QueryCtx | MutationCtx,
  groupId: Id<"groups">,
  a: string,
  b: string,
) {
  const [aOwes, bOwes] = await Promise.all([
    openDebts(ctx, groupId, a, b),
    openDebts(ctx, groupId, b, a),
  ]);
  return {
    aOwes,
    bOwes,
    aOwesTotal: totalRemaining(aOwes),
    bOwesTotal: totalRemaining(bOwes),
  };
}

/**
 * Cancels out what the two owe each other, then spreads the cash over what
 * the payer owes. Returns whether nothing is left open between them.
 */
async function apply(
  ctx: MutationCtx,
  settlement: Doc<"settlements">,
  recordedById: string,
) {
  const {
    aOwes: payerOwes,
    bOwes: receiverOwes,
    aOwesTotal: payerOwesTotal,
    bOwesTotal: receiverOwesTotal,
  } = await position(ctx, settlement.groupId, settlement.payerId, settlement.receiverId);
  if (
    settlement.offset > Math.min(payerOwesTotal, receiverOwesTotal) ||
    settlement.offset + settlement.cash > payerOwesTotal
  ) {
    throw new ConvexError(
      "What's owed between you two has changed since this settle-up was sent. Say not yet, and settle up again.",
    );
  }
  const meta = { recordedById, settlementId: settlement._id };
  if (settlement.offset > 0) {
    await allocate(ctx, receiverOwes, settlement.offset, { ...meta, kind: "offset" });
    await allocate(ctx, payerOwes, settlement.offset, { ...meta, kind: "offset" });
  }
  if (settlement.cash > 0) {
    await allocate(ctx, payerOwes, settlement.cash, { ...meta, kind: "payment" });
  }
  return (
    payerOwesTotal === settlement.offset + settlement.cash &&
    receiverOwesTotal === settlement.offset
  );
}

/** Pending settle-ups in a group that involve the current user. */
export const listPending = query({
  args: { groupId: v.id("groups") },
  handler: async (ctx, { groupId }) => {
    const userId = await getUserId(ctx);
    if (!userId || !(await getMembership(ctx, groupId, userId))) {
      return [];
    }
    const pending = await ctx.db
      .query("settlements")
      .withIndex("by_group", (q) => q.eq("groupId", groupId))
      .filter((q) => q.eq(q.field("status"), "pending"))
      .collect();
    return pending.filter(
      (settlement) =>
        settlement.payerId === userId || settlement.receiverId === userId,
    );
  },
});

/**
 * Settles up with someone in the group. What you owe each other always
 * cancels out in full; `cash` is how much of the rest was paid (it can be
 * less than all of it). If you're the one paying and some cash changed
 * hands, the other person has to confirm it first.
 */
export const create = mutation({
  args: {
    groupId: v.id("groups"),
    counterpartId: v.string(),
    cash: v.number(),
  },
  handler: async (ctx, { groupId, counterpartId, cash }) => {
    const userId = await requireUserId(ctx);
    await requireMembership(ctx, groupId, userId);
    if (counterpartId === userId) {
      throw new ConvexError("You can't settle up with yourself.");
    }
    if (!(await getMembership(ctx, groupId, counterpartId))) {
      throw new ConvexError("That person isn't in this group.");
    }
    if (!Number.isInteger(cash) || cash < 0) {
      throw new ConvexError("Enter an amount of zero or more.");
    }

    const {
      aOwes: iOwe,
      bOwes: theyOwe,
      aOwesTotal: iOweTotal,
      bOwesTotal: theyOweTotal,
    } = await position(ctx, groupId, userId, counterpartId);
    if (iOweTotal === 0 && theyOweTotal === 0) {
      throw new ConvexError("There's nothing open between you two.");
    }
    if (await pendingSettlement(ctx, groupId, userId, counterpartId)) {
      throw new ConvexError(
        "There's already a settle-up between you two waiting to be confirmed.",
      );
    }
    for (const debt of [...iOwe, ...theyOwe]) {
      if (await pendingRepayment(ctx, debt._id)) {
        throw new ConvexError(
          "There's a payment between you two waiting to be confirmed. Answer that first.",
        );
      }
    }

    const offset = Math.min(iOweTotal, theyOweTotal);
    const net = iOweTotal - theyOweTotal;
    // When you owe each other the same, nothing changes hands; treat the
    // person settling up as the payer.
    const iAmPayer = net >= 0;
    if (cash > Math.abs(net)) {
      throw new ConvexError("That's more than what's owed overall.");
    }
    if (offset === 0 && cash === 0) {
      throw new ConvexError("Enter how much was paid.");
    }

    await touch(ctx, groupId);
    const needsConfirmation = iAmPayer && cash > 0;
    const settlementId = await ctx.db.insert("settlements", {
      groupId,
      payerId: iAmPayer ? userId : counterpartId,
      receiverId: iAmPayer ? counterpartId : userId,
      offset,
      cash,
      recordedBy: iAmPayer ? "payer" : "receiver",
      status: needsConfirmation ? "pending" : "confirmed",
      respondedAt: needsConfirmation ? undefined : Date.now(),
    });
    if (needsConfirmation) {
      return { status: "pending" as const, allSquare: false };
    }
    const settlement = (await ctx.db.get(settlementId))!;
    return {
      status: "confirmed" as const,
      allSquare: await apply(ctx, settlement, userId),
    };
  },
});

async function loadPendingForReceiver(
  ctx: MutationCtx,
  settlementId: Id<"settlements">,
) {
  const userId = await requireUserId(ctx);
  const settlement = await ctx.db.get(settlementId);
  if (!settlement) {
    throw new ConvexError("This settle-up no longer exists.");
  }
  if (settlement.receiverId !== userId) {
    throw new ConvexError("Only the person being paid can do that.");
  }
  if (settlement.status !== "pending") {
    throw new ConvexError("This settle-up has already been answered.");
  }
  return settlement;
}

/** The receiver confirms they got the money from a settle-up. */
export const confirm = mutation({
  args: { settlementId: v.id("settlements") },
  handler: async (ctx, { settlementId }) => {
    const settlement = await loadPendingForReceiver(ctx, settlementId);
    await ctx.db.patch(settlementId, {
      status: "confirmed",
      respondedAt: Date.now(),
    });
    await touch(ctx, settlement.groupId);
    return { allSquare: await apply(ctx, settlement, settlement.payerId) };
  },
});

/** The receiver says they haven't received the money from a settle-up. */
export const reject = mutation({
  args: { settlementId: v.id("settlements") },
  handler: async (ctx, { settlementId }) => {
    const settlement = await loadPendingForReceiver(ctx, settlementId);
    await ctx.db.patch(settlementId, {
      status: "rejected",
      respondedAt: Date.now(),
    });
    await touch(ctx, settlement.groupId);
  },
});
