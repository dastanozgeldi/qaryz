"use client";

import { useConvexAuth } from "convex/react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Sends people to sign in (and back) if their session turns out to be gone,
 * e.g. an expired cookie that got past the proxy. Renders nothing; pages show
 * their own loading state until `useConvexAuth` settles.
 */
export function AuthRedirect() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      const next = window.location.pathname + window.location.search;
      router.replace(`/sign-in?next=${encodeURIComponent(next)}`);
    }
  }, [isLoading, isAuthenticated, router]);

  return null;
}
