import { createClient, type AuthFunctions, type GenericCtx } from "@convex-dev/better-auth";
import { convex } from "@convex-dev/better-auth/plugins";
import { betterAuth } from "better-auth";
import { components, internal } from "./_generated/api";
import type { DataModel } from "./_generated/dataModel";
import { query } from "./_generated/server";
import authConfig from "./auth.config";

const authFunctions: AuthFunctions = internal.auth;

export const authComponent = createClient<DataModel>(components.betterAuth, {
  authFunctions,
  triggers: {
    user: {
      // Keep the name/avatar copies on membership rows in sync with the
      // Google profile.
      onUpdate: async (ctx, newDoc, oldDoc) => {
        if (newDoc.name === oldDoc.name && newDoc.image === oldDoc.image) {
          return;
        }
        const memberships = await ctx.db
          .query("members")
          .withIndex("by_user", (q) => q.eq("userId", newDoc._id))
          .collect();
        for (const member of memberships) {
          await ctx.db.patch(member._id, {
            name: newDoc.name,
            image: newDoc.image ?? undefined,
          });
        }
      },
    },
  },
});

export const { onCreate, onUpdate, onDelete } = authComponent.triggersApi();

export const createAuth = (ctx: GenericCtx<DataModel>) =>
  betterAuth({
    appName: "qaryz",
    baseURL: process.env.SITE_URL,
    secret: process.env.BETTER_AUTH_SECRET,
    database: authComponent.adapter(ctx),
    socialProviders: {
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID as string,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
        prompt: "select_account",
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
    },
    // qaryz never calls Google APIs, but Better Auth stores the tokens from
    // sign-in anyway, so keep them encrypted (the privacy page says so).
    account: {
      encryptOAuthTokens: true,
    },
    plugins: [convex({ authConfig })],
  });

export const currentUser = query({
  args: {},
  handler: async (ctx) => {
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user) {
      return null;
    }
    const profile = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .unique();
    return {
      id: user._id,
      name: user.name,
      email: user.email,
      image: user.image ?? undefined,
      // False until they've confirmed or changed the name Google gave them.
      nameSet: profile !== null,
    };
  },
});
