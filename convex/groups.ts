import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import {
  internalMutation,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import {
  getMembership,
  getUserId,
  requireAdmin,
  requireMembership,
  requireUserId,
} from "./access";
import { remaining } from "./amounts";
import { authComponent } from "./auth";
import { findCurrency } from "./currencies";
import { checkAmount, cleanNote, touch } from "./ledger";
import { recordAcceptedDebt, snapshotGroupCurrency } from "./statsLedger";

const INVITE_ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";
const INVITE_LENGTH = 8;
const MAX_NAME_LENGTH = 48;
const MAX_PERSON_NAME_LENGTH = 40;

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

/** What you call the person a one-on-one is with, until they open the link. */
function cleanPairName(name: string) {
  const trimmed = name.trim().replace(/\s+/g, " ");
  if (!trimmed) {
    throw new ConvexError("Say who it's with.");
  }
  if (trimmed.length > MAX_PERSON_NAME_LENGTH) {
    throw new ConvexError(
      `Keep the name under ${MAX_PERSON_NAME_LENGTH} characters.`,
    );
  }
  return trimmed;
}

function checkCurrency(currency: string | undefined) {
  if (currency !== undefined && !findCurrency(currency)) {
    throw new ConvexError("Pick a currency from the list.");
  }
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

/** Everyone in the group, oldest first. */
async function membersOf(ctx: QueryCtx | MutationCtx, groupId: Id<"groups">) {
  return await ctx.db
    .query("members")
    .withIndex("by_group", (q) => q.eq("groupId", groupId))
    .collect();
}

/**
 * What the group is called for `viewerId`. A one-on-one goes by the other
 * person's name: before they've opened the link, by what its maker calls
 * them, and once they've left, by nothing of theirs.
 */
function displayName(
  group: Doc<"groups">,
  members: Doc<"members">[],
  viewerId: string,
) {
  if (group.kind !== "pair") {
    return group.name;
  }
  const other = members.find((member) => member.userId !== viewerId);
  if (other) {
    return other.name;
  }
  return group.draft ? group.name : "Former member";
}

/**
 * The groups and one-on-ones the current user is in, latest activity first,
 * with where they stand in each.
 */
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

    const [owedToMe, iOwe, requested] = await Promise.all([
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
      ctx.db
        .query("debts")
        .withIndex("by_lender_and_status", (q) =>
          q.eq("lenderId", userId).eq("status", "pending"),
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
    const awaiting = new Map<Id<"groups">, number>();
    for (const debt of requested) {
      awaiting.set(debt.groupId, (awaiting.get(debt.groupId) ?? 0) + debt.amount);
    }

    const groups = await Promise.all(
      memberships.map(async (membership) => {
        const group = await ctx.db.get(membership.groupId);
        if (!group) {
          return null;
        }
        const members = await membersOf(ctx, group._id);
        const others = members.filter((member) => member.userId !== userId);
        const name = displayName(group, members, userId);
        // Who the row shows: the other person in a one-on-one, and two
        // people in a group (you too, if it takes you to make two), so a
        // group never looks like a one-on-one.
        const you = members.filter((member) => member.userId === userId);
        const faces =
          group.kind === "pair"
            ? [{ name, image: others[0]?.image }]
            : [...others, ...you]
                .slice(0, 2)
                .map((member) => ({ name: member.name, image: member.image }));
        return {
          _id: group._id,
          kind: group.kind ?? "group",
          name,
          currency: group.currency ?? null,
          activityAt: group.activityAt ?? group._creationTime,
          memberCount: members.length,
          faces,
          // A one-on-one whose link nobody has opened yet.
          invited: group.draft !== undefined,
          net: net.get(group._id) ?? 0,
          // What you've asked of others here that they haven't approved yet.
          awaiting: awaiting.get(group._id) ?? 0,
        };
      }),
    );
    return groups
      .filter((group) => group !== null)
      .sort((a, b) => b.activityAt - a.activityAt);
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
    const members = await membersOf(ctx, groupId);
    return {
      _id: group._id,
      kind: group.kind ?? "group",
      name: displayName(group, members, userId),
      currency: group.currency ?? null,
      inviteCode: group.inviteCode,
      viewerId: userId,
      // Members come oldest first, so the first one runs the group (see
      // `getAdmin`).
      adminId: members[0].userId,
      members: members.map((member) => ({
        userId: member.userId,
        name: member.name,
        image: member.image,
        joinedAt: member._creationTime,
      })),
      // The qaryz a one-on-one's link carries. Only its maker is in it
      // until the link is opened, so only they ever get this.
      draft: group.draft ?? null,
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
    const members = await membersOf(ctx, group._id);
    const userId = await getUserId(ctx);
    const isMember =
      userId !== null && members.some((member) => member.userId === userId);
    // Only reveal the id to members; everyone else has to join first.
    const groupId = isMember ? group._id : null;

    if (group.kind === "pair") {
      // A one-on-one's link works once. After that it only takes the two
      // people in it back there.
      if (!isMember && !group.draft) {
        return null;
      }
      const maker = members[0];
      return {
        kind: "pair" as const,
        groupId,
        from: { name: maker.name, image: maker.image },
        currency: group.currency ?? null,
        draft: group.draft ?? null,
      };
    }
    return {
      kind: "group" as const,
      groupId,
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
  // No currency is fine: the group then shows bare numbers until the admin
  // picks one.
  args: { name: v.string(), currency: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    checkCurrency(args.currency);
    const groupId = await ctx.db.insert("groups", {
      name: cleanGroupName(args.name),
      inviteCode: await uniqueInviteCode(ctx),
      createdBy: userId,
      currency: args.currency,
      activityAt: Date.now(),
    });
    await addMember(ctx, groupId, userId);
    return groupId;
  },
});

/**
 * Starts a one-on-one by writing down its first qaryz. You're the only one
 * in it until the other person opens the link; the qaryz waits on the group
 * (`draft`) and becomes a real one when they do (`joinPair`).
 */
export const createPair = mutation({
  args: {
    // What you call them, for telling your links apart.
    name: v.string(),
    currency: v.optional(v.string()),
    // "lender" when they owe you, "borrower" when you owe them.
    recordedBy: v.union(v.literal("lender"), v.literal("borrower")),
    amount: v.number(),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    checkCurrency(args.currency);
    checkAmount(args.amount);
    const inviteCode = await uniqueInviteCode(ctx);
    const groupId = await ctx.db.insert("groups", {
      kind: "pair",
      name: cleanPairName(args.name),
      inviteCode,
      createdBy: userId,
      currency: args.currency,
      activityAt: Date.now(),
      draft: {
        recordedBy: args.recordedBy,
        amount: args.amount,
        note: cleanNote(args.note),
      },
    });
    await addMember(ctx, groupId, userId);
    return { groupId, inviteCode };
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
    if (await getMembership(ctx, group._id, userId)) {
      return group._id;
    }
    if (group.kind === "pair") {
      return await joinPair(ctx, group, userId);
    }
    await addMember(ctx, group._id, userId);
    await touch(ctx, group._id);
    return group._id;
  },
});

/**
 * Opening a one-on-one's link: you become the other person in it, and the
 * qaryz it carried becomes a real one, under the usual rule. If its maker
 * says you owe, it waits for you to approve; if they owe you, it counts at
 * once. When the two of you already have a one-on-one in the same currency,
 * the qaryz goes there instead and this one is dropped.
 */
async function joinPair(ctx: MutationCtx, pair: Doc<"groups">, userId: string) {
  const members = await membersOf(ctx, pair._id);
  if (!pair.draft || members.length !== 1) {
    throw new ConvexError(
      "Someone else already opened this link. Ask for a new one.",
    );
  }
  const maker = members[0];
  const existing = await sharedPair(ctx, maker.userId, userId, pair.currency);
  let groupId = pair._id;
  if (existing) {
    groupId = existing;
    await ctx.db.delete(maker._id);
    await ctx.db.delete(pair._id);
  } else {
    await addMember(ctx, pair._id, userId);
    await ctx.db.patch(pair._id, { draft: undefined });
  }

  const { recordedBy, amount, note } = pair.draft;
  const makerLent = recordedBy === "lender";
  const debtId = await ctx.db.insert("debts", {
    groupId,
    lenderId: makerLent ? maker.userId : userId,
    borrowerId: makerLent ? userId : maker.userId,
    amount,
    currency: pair.currency ?? null,
    note,
    status: makerLent ? "pending" : "active",
    recordedBy,
  });
  await recordAcceptedDebt(ctx, debtId);
  await touch(ctx, groupId);
  return groupId;
}

/** A one-on-one that `a` and `b` are both in, counted in `currency`. */
async function sharedPair(
  ctx: MutationCtx,
  a: string,
  b: string,
  currency: string | undefined,
) {
  const memberships = await ctx.db
    .query("members")
    .withIndex("by_user", (q) => q.eq("userId", a))
    .collect();
  for (const membership of memberships) {
    const group = await ctx.db.get(membership.groupId);
    if (
      group?.kind === "pair" &&
      group.currency === currency &&
      (await getMembership(ctx, group._id, b))
    ) {
      return group._id;
    }
  }
  return null;
}

/**
 * Saves the group's settings. Only the admin can. Currency changes apply to
 * future qaryz; existing history keeps its currency. Nothing may be open.
 */
export const update = mutation({
  args: {
    groupId: v.id("groups"),
    // Left out for a one-on-one, which has no name of its own.
    name: v.optional(v.string()),
    currency: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    await requireAdmin(ctx, args.groupId, userId);
    const group = (await ctx.db.get(args.groupId))!;
    const name =
      group.kind === "pair"
        ? group.name
        : cleanGroupName(args.name ?? group.name);
    const currency = args.currency ?? group.currency;
    if (currency !== group.currency) {
      checkCurrency(currency);
      // The qaryz a one-on-one's link carries counts as open too: changing
      // it would change what the link says.
      const open = group.draft !== undefined || (await hasOpenDebts(ctx, args.groupId));
      if (open) {
        throw new ConvexError(
          "The currency can only change while no qaryz here is open.",
        );
      }
      await snapshotGroupCurrency(ctx, group);
    }
    await ctx.db.patch(args.groupId, { name, currency });
  },
});

/** Whether anything in the group is still pending or being paid back. */
async function hasOpenDebts(ctx: MutationCtx, groupId: Id<"groups">) {
  const debts = await ctx.db
    .query("debts")
    .withIndex("by_group", (q) => q.eq("groupId", groupId))
    .collect();
  return debts.some(
    (debt) => debt.status === "pending" || debt.status === "active",
  );
}

/** Replaces the invite link, so the old one stops working. */
export const resetInviteCode = mutation({
  args: { groupId: v.id("groups") },
  handler: async (ctx, { groupId }) => {
    const userId = await requireUserId(ctx);
    await requireMembership(ctx, groupId, userId);
    const group = (await ctx.db.get(groupId))!;
    if (group.kind === "pair" && !group.draft) {
      throw new ConvexError("This link has already been opened.");
    }
    const inviteCode = await uniqueInviteCode(ctx);
    await ctx.db.patch(groupId, { inviteCode });
    return inviteCode;
  },
});

/** Removes a member without deleting or transferring any of their qaryz. */
export const removeMember = mutation({
  args: { groupId: v.id("groups"), memberId: v.string() },
  handler: async (ctx, { groupId, memberId }) => {
    const userId = await requireUserId(ctx);
    await requireAdmin(ctx, groupId, userId);
    const group = (await ctx.db.get(groupId))!;
    if (group.kind === "pair") {
      throw new ConvexError("Members can only be removed from groups.");
    }
    if (memberId === userId) {
      throw new ConvexError("Use Leave group to leave yourself.");
    }
    const membership = await getMembership(ctx, groupId, memberId);
    if (!membership) {
      throw new ConvexError("This person is no longer in the group.");
    }
    const debts = await ctx.db
      .query("debts")
      .withIndex("by_group", (q) => q.eq("groupId", groupId))
      .collect();
    if (memberHasOpenDebts(debts, memberId)) {
      throw new ConvexError(
        "Resolve this member's open qaryz before removing them.",
      );
    }
    await ctx.db.delete(membership._id);
    await touch(ctx, groupId);
  },
});

function memberHasOpenDebts(debts: Doc<"debts">[], userId: string) {
  return debts.some(
    (debt) =>
      (debt.status === "active" || debt.status === "pending") &&
      (debt.lenderId === userId || debt.borrowerId === userId),
  );
}

export const leave = mutation({
  args: { groupId: v.id("groups") },
  handler: async (ctx, { groupId }) => {
    const userId = await requireUserId(ctx);
    const membership = await requireMembership(ctx, groupId, userId);
    const debts = await ctx.db
      .query("debts")
      .withIndex("by_group", (q) => q.eq("groupId", groupId))
      .collect();
    if (memberHasOpenDebts(debts, userId)) {
      throw new ConvexError(
        "Settle or cancel your open qaryz here before leaving.",
      );
    }
    await ctx.db.delete(membership._id);

    const stillInGroup = await ctx.db
      .query("members")
      .withIndex("by_group", (q) => q.eq("groupId", groupId))
      .first();
    if (!stillInGroup) {
      // Detailed history is deleted, but each person's accepted principal
      // remains in their private yearly totals, including pre-backfill rows.
      for (const debt of debts) {
        await recordAcceptedDebt(ctx, debt._id);
      }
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

/**
 * Fills in `activityAt` on groups from before it was kept, from the latest
 * thing that happened in each. Run once after deploying:
 * `npx convex run groups:backfillActivity` (with `--prod` for production).
 */
export const backfillActivity = internalMutation({
  args: {},
  handler: async (ctx) => {
    const groups = await ctx.db.query("groups").collect();
    let filled = 0;
    for (const group of groups) {
      if (group.activityAt !== undefined) {
        continue;
      }
      const [members, debts, repayments, settlements] = await Promise.all([
        membersOf(ctx, group._id),
        ctx.db
          .query("debts")
          .withIndex("by_group", (q) => q.eq("groupId", group._id))
          .collect(),
        ctx.db
          .query("repayments")
          .withIndex("by_group", (q) => q.eq("groupId", group._id))
          .collect(),
        ctx.db
          .query("settlements")
          .withIndex("by_group", (q) => q.eq("groupId", group._id))
          .collect(),
      ]);
      const times = [
        group._creationTime,
        ...members.map((member) => member._creationTime),
        ...[...debts, ...repayments, ...settlements].map((row) =>
          Math.max(row._creationTime, row.respondedAt ?? 0),
        ),
        ...debts.map((debt) => debt.settledAt ?? 0),
      ];
      await ctx.db.patch(group._id, { activityAt: Math.max(...times) });
      filled += 1;
    }
    return filled;
  },
});
