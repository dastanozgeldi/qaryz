import { convexClient } from "@convex-dev/better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  plugins: [convexClient()],
});

/** Starts Google sign-in and comes back to `returnTo` afterwards. */
export function signInWithGoogle(returnTo = "/app") {
  return authClient.signIn.social({
    provider: "google",
    callbackURL: returnTo,
  });
}
