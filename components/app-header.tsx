"use client";

import { useParams } from "next/navigation";
import { Suspense } from "react";
import { GroupSwitcher } from "@/components/group-switcher";
import { InboxButton } from "@/components/inbox";
import { UserMenu } from "@/components/user-menu";
import { Wordmark } from "@/components/wordmark";

export function AppHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-3xl items-center gap-1 px-4">
        <Wordmark href="/app" className="mr-1" />
        <span aria-hidden="true" className="text-lg text-border">
          /
        </span>
        <Suspense fallback={<GroupSwitcher />}>
          <CurrentGroupSwitcher />
        </Suspense>
        <div className="ml-auto flex items-center gap-1">
          <InboxButton />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}

function CurrentGroupSwitcher() {
  const params = useParams<{ groupId?: string }>();
  return <GroupSwitcher currentGroupId={params.groupId} />;
}
