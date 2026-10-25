"use client";

import { useQuery } from "convex/react";
import { useParams } from "next/navigation";
import { Suspense } from "react";
import { InboxButton } from "@/components/inbox";
import { UserMenu } from "@/components/user-menu";
import { Wordmark } from "@/components/wordmark";
import { api } from "@/convex/_generated/api";

export function AppHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-3xl items-center gap-2 px-4">
        <Wordmark href="/app" />
        <Suspense>
          <CurrentPlace />
        </Suspense>
        <div className="ml-auto flex items-center gap-1">
          <InboxButton />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}

/** "/ Dana" after the wordmark on a group's page; the wordmark leads back. */
function CurrentPlace() {
  const params = useParams<{ groupId?: string }>();
  const places = useQuery(api.groups.mine, params.groupId ? {} : "skip");
  const current = places?.find((place) => place._id === params.groupId);
  if (!current) {
    return null;
  }
  return (
    <>
      <span aria-hidden="true" className="text-lg text-border">
        /
      </span>
      <span className="min-w-0 truncate text-sm font-medium text-muted-foreground">
        {current.name}
      </span>
    </>
  );
}
