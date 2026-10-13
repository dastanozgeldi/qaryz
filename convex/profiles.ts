import { ConvexError, v } from "convex/values";
import { mutation } from "./_generated/server";
import { requireUserId } from "./access";
import { authComponent, createAuth } from "./auth";

const MIN_PERSON_NAME_LENGTH = 2;
const MAX_PERSON_NAME_LENGTH = 40;

function cleanPersonName(name: string) {
  const trimmed = name.trim().replace(/\s+/g, " ");
  if (trimmed.length < MIN_PERSON_NAME_LENGTH) {
    throw new ConvexError(
      `Use at least ${MIN_PERSON_NAME_LENGTH} characters, so your groups can tell it's you.`,
    );
  }
  if (trimmed.length > MAX_PERSON_NAME_LENGTH) {
    throw new ConvexError(
      `Keep your name under ${MAX_PERSON_NAME_LENGTH} characters.`,
    );
  }
  if (!/\p{L}/u.test(trimmed)) {
    throw new ConvexError("Your name needs at least one letter.");
  }
  return trimmed;
}

/**
 * Sets the name everyone in your groups sees. The one from Google can be
 * anything (an account named "a aa" is how this came about), so people
 * confirm or change it before using the app, and can change it again later.
 */
export const setName = mutation({
  args: { name: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const name = cleanPersonName(args.name);
    const user = await authComponent.getAuthUser(ctx);
    if (name !== user.name) {
      // Through Better Auth, so the user `onUpdate` trigger in auth.ts copies
      // it onto every membership row.
      const { auth, headers } = await authComponent.getAuth(createAuth, ctx);
      await auth.api.updateUser({ body: { name }, headers });
    }
    const profile = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    if (profile) {
      await ctx.db.patch(profile._id, { nameSetAt: Date.now() });
    } else {
      await ctx.db.insert("profiles", { userId, nameSetAt: Date.now() });
    }
  },
});
