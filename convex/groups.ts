import { ConvexError, v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx } from "./_generated/server";
import {
  getMembership,
  getUserId,
  requireMembership,
  requireUserId,
} from "./access";
import { remaining } from "./amounts";
import { authComponent } from "./auth";

const INVITE_ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";
const INVITE_LENGTH = 8;
const MAX_NAME_LENGTH = 48;

function randomInviteCode() {
  const bytes = new Uint8Array(INVITE_LENGTH);
  crypto.getRandomValues(bytes);
  return Array.from(
    bytes,
    (byte) => INVITE_ALPHABET[byte % INVITE_ALPHABET.length],
  ).join("");
}

async function uniqueInviteCode(ctx: MutationCtx) {
  for (;;) {
    const code = randomInviteCode();
    const taken = await ctx.db
      .query("groups")
      .withIndex("by_invite_code", (q) => q.eq("inviteCode", code))
      .unique();
    if (!taken) {
      return code;
    }
  }
}

function cleanGroupName(name: string) {
  const trimmed = name.trim().replace(/\s+/g, " ");
  if (!trimmed) {
    throw new ConvexError("Give the group a name.");
  }
  if (trimmed.length > MAX_NAME_LENGTH) {
    throw new ConvexError(
      `Keep the name under ${MAX_NAME_LENGTH} characters.`,
    );
  }
  return trimmed;
}

async function addMember(
  ctx: MutationCtx,
  groupId: Id<"groups">,
  userId: string,
) {
  const user = await authComponent.getAuthUser(ctx);
  await ctx.db.insert("members", {
    groupId,
    userId,
    name: user.name,
    image: user.image ?? undefined,
  });
}

/** Groups the current user belongs to, with their net balance in each. */
export const mine = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getUserId(ctx);
    if (!userId) {
      return [];
    }
    const memberships = await ctx.db
      .query("members")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();

    const [owedToMe, iOwe] = await Promise.all([
      ctx.db
        .query("debts")
        .withIndex("by_lender_and_status", (q) =>
          q.eq("lenderId", userId).eq("status", "active"),
        )
        .collect(),
      ctx.db
        .query("debts")
        .withIndex("by_borrower_and_status", (q) =>
          q.eq("borrowerId", userId).eq("status", "active"),
        )
        .collect(),
    ]);
    const net = new Map<Id<"groups">, number>();
    for (const debt of owedToMe) {
      net.set(debt.groupId, (net.get(debt.groupId) ?? 0) + remaining(debt));
    }
    for (const debt of iOwe) {
      net.set(debt.groupId, (net.get(debt.groupId) ?? 0) - remaining(debt));
    }

    const groups = await Promise.all(
      memberships.map(async (membership) => {
        const group = await ctx.db.get(membership.groupId);
        if (!group) {
          return null;
        }
        return {
          _id: group._id,
          name: group.name,
          joinedAt: membership._creationTime,
          net: net.get(group._id) ?? 0,
        };
      }),
    );
    return groups.filter((group) => group !== null);
  },
});

/** A group with its members, or null if it doesn't exist or you're not in it. */
export const get = query({
  args: { groupId: v.string() },
  handler: async (ctx, args) => {
    const userId = await getUserId(ctx);
    const groupId = ctx.db.normalizeId("groups", args.groupId);
    if (!userId || !groupId) {
      return null;
    }
    if (!(await getMembership(ctx, groupId, userId))) {
      return null;
    }
    const group = await ctx.db.get(groupId);
    if (!group) {
      return null;
    }
    const members = await ctx.db
      .query("members")
      .withIndex("by_group", (q) => q.eq("groupId", groupId))
      .collect();
    return {
      _id: group._id,
      name: group.name,
      inviteCode: group.inviteCode,
      viewerId: userId,
      members: members.map((member) => ({
        userId: member.userId,
        name: member.name,
        image: member.image,
        joinedAt: member._creationTime,
      })),
    };
  },
});

/** What an invite link points to. Works signed out, for the join page. */
export const preview = query({
  args: { inviteCode: v.string() },
  handler: async (ctx, { inviteCode }) => {
    const group = await ctx.db
      .query("groups")
      .withIndex("by_invite_code", (q) =>
        q.eq("inviteCode", inviteCode.toLowerCase()),
      )
      .unique();
    if (!group) {
      return null;
    }
    const members = await ctx.db
      .query("members")
      .withIndex("by_group", (q) => q.eq("groupId", group._id))
      .collect();
    const userId = await getUserId(ctx);
    const isMember =
      userId !== null && members.some((member) => member.userId === userId);
    return {
      // Only reveal the id to members; everyone else has to join first.
      groupId: isMember ? group._id : null,
      name: group.name,
      memberCount: members.length,
      members: members.slice(0, 6).map((member) => ({
        name: member.name,
        image: member.image,
      })),
    };
  },
});

export const create = mutation({
  args: { name: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const groupId = await ctx.db.insert("groups", {
      name: cleanGroupName(args.name),
      inviteCode: await uniqueInviteCode(ctx),
      createdBy: userId,
    });
    await addMember(ctx, groupId, userId);
    return groupId;
  },
});

export const join = mutation({
  args: { inviteCode: v.string() },
  handler: async (ctx, { inviteCode }) => {
    const userId = await requireUserId(ctx);
    const group = await ctx.db
      .query("groups")
      .withIndex("by_invite_code", (q) =>
        q.eq("inviteCode", inviteCode.toLowerCase()),
      )
      .unique();
    if (!group) {
      throw new ConvexError(
        "This invite link doesn't work anymore. Ask for a new one.",
      );
    }
    if (!(await getMembership(ctx, group._id, userId))) {
      await addMember(ctx, group._id, userId);
    }
    return group._id;
  },
});

export const rename = mutation({
  args: { groupId: v.id("groups"), name: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    await requireMembership(ctx, args.groupId, userId);
    await ctx.db.patch(args.groupId, { name: cleanGroupName(args.name) });
  },
});

/** Replaces the invite link, so the old one stops working. */
export const resetInviteCode = mutation({
  args: { groupId: v.id("groups") },
  handler: async (ctx, { groupId }) => {
    const userId = await requireUserId(ctx);
    await requireMembership(ctx, groupId, userId);
    const inviteCode = await uniqueInviteCode(ctx);
    await ctx.db.patch(groupId, { inviteCode });
    return inviteCode;
  },
});

export const leave = mutation({
  args: { groupId: v.id("groups") },
  handler: async (ctx, { groupId }) => {
    const userId = await requireUserId(ctx);
    const membership = await requireMembership(ctx, groupId, userId);
    const debts = await ctx.db
      .query("debts")
      .withIndex("by_group", (q) => q.eq("groupId", groupId))
      .collect();
    const hasOpenDebts = debts.some(
      (debt) =>
        (debt.status === "active" || debt.status === "pending") &&
        (debt.lenderId === userId || debt.borrowerId === userId),
    );
    if (hasOpenDebts) {
      throw new ConvexError(
        "Settle or cancel your open qaryz in this group before leaving.",
      );
    }
    await ctx.db.delete(membership._id);

    const stillInGroup = await ctx.db
      .query("members")
      .withIndex("by_group", (q) => q.eq("groupId", groupId))
      .first();
    if (!stillInGroup) {
      const repayments = await ctx.db
        .query("repayments")
        .withIndex("by_group", (q) => q.eq("groupId", groupId))
        .collect();
      for (const repayment of repayments) {
        await ctx.db.delete(repayment._id);
      }
      const settlements = await ctx.db
        .query("settlements")
        .withIndex("by_group", (q) => q.eq("groupId", groupId))
        .collect();
      for (const settlement of settlements) {
        await ctx.db.delete(settlement._id);
      }
      const bills = await ctx.db
        .query("bills")
        .withIndex("by_group", (q) => q.eq("groupId", groupId))
        .collect();
      for (const bill of bills) {
        await ctx.db.delete(bill._id);
      }
      for (const debt of debts) {
        await ctx.db.delete(debt._id);
      }
      await ctx.db.delete(groupId);
    }
  },
});
