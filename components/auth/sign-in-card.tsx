"use client";

import { useConvexAuth } from "convex/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { GoogleButton } from "@/components/google-button";

export function SignInCard({ next }: { next: string }) {
  const { isAuthenticated } = useConvexAuth();
  const router = useRouter();

  useEffect(() => {
    if (isAuthenticated) {
      router.replace(next);
    }
  }, [isAuthenticated, next, router]);

  return (
    <div className="flex w-full max-w-sm flex-col gap-6 rounded-2xl border bg-card p-6 shadow-xs sm:p-8">
      <div className="flex flex-col gap-2">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          Sign in to qaryz
        </h1>
        <p className="text-sm text-pretty text-muted-foreground">
          Use your Google account. Your friends see your name and photo in the
          groups you join.{" "}
          <Link href="/privacy" className="underline underline-offset-4 hover:text-foreground">
            How qaryz handles your data
          </Link>
        </p>
      </div>
      <GoogleButton returnTo={next} />
    </div>
  );
}
