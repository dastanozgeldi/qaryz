import { ConvexError } from "convex/values";
import type { Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";

type Ctx = QueryCtx | MutationCtx;

export async function getUserId(ctx: Ctx) {
  const identity = await ctx.auth.getUserIdentity();
  return identity?.subject ?? null;
}

export async function requireUserId(ctx: Ctx) {
  const userId = await getUserId(ctx);
  if (!userId) {
    throw new ConvexError("You need to sign in first.");
  }
  return userId;
}

export async function getMembership(
  ctx: Ctx,
  groupId: Id<"groups">,
  userId: string,
) {
  return await ctx.db
    .query("members")
    .withIndex("by_group_and_user", (q) =>
      q.eq("groupId", groupId).eq("userId", userId),
    )
    .unique();
}

export async function requireMembership(
  ctx: Ctx,
  groupId: Id<"groups">,
  userId: string,
) {
  const membership = await getMembership(ctx, groupId, userId);
  if (!membership) {
    throw new ConvexError("You're not a member of this group.");
  }
  return membership;
}

/**
 * The member who runs the group's settings: whoever has been in it longest.
 * Nothing stores it, so when they leave it passes to the next one.
 */
export async function getAdmin(ctx: Ctx, groupId: Id<"groups">) {
  return await ctx.db
    .query("members")
    .withIndex("by_group", (q) => q.eq("groupId", groupId))
    .first();
}

export async function requireAdmin(
  ctx: Ctx,
  groupId: Id<"groups">,
  userId: string,
) {
  await requireMembership(ctx, groupId, userId);
  const admin = await getAdmin(ctx, groupId);
  if (admin?.userId !== userId) {
    throw new ConvexError(
      `Only ${admin?.name ?? "the group's admin"} can change the group's settings.`,
    );
  }
}
