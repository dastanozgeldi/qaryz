"use client";

import {
  ConvexBetterAuthProvider,
  type AuthClient,
} from "@convex-dev/better-auth/react";
import { ConvexReactClient } from "convex/react";
import { Toaster } from "@/components/ui/toast";
import { authClient } from "@/lib/auth-client";

const convex = new ConvexReactClient(process.env.NEXT_PUBLIC_CONVEX_URL!);

// The provider's AuthClient type infers the session as `never` with
// better-auth 1.6.3x, though our client is exactly the shape it expects.
const providerAuthClient = authClient as unknown as AuthClient;

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ConvexBetterAuthProvider client={convex} authClient={providerAuthClient}>
      <Toaster>{children}</Toaster>
    </ConvexBetterAuthProvider>
  );
}
