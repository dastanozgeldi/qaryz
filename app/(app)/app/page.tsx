"use client";

import { useConvexAuth, useQuery } from "convex/react";
import { useState } from "react";
import { Home, NewDialogs, type NewKind } from "@/components/home";
import { Onboarding } from "@/components/onboarding";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/convex/_generated/api";

/** Everyone you keep qaryz with, or the ways to start when there's no one yet. */
export default function AppHome() {
  const { isAuthenticated } = useConvexAuth();
  const places = useQuery(api.groups.mine);
  const [newOpen, setNewOpen] = useState<NewKind | null>(null);

  let page;
  if (!isAuthenticated || places === undefined) {
    page = <HomeSkeleton />;
  } else if (places.length === 0) {
    page = <Onboarding onNewPair={() => setNewOpen("pair")} />;
  } else {
    page = <Home places={places} onNew={setNewOpen} />;
  }
  return (
    <>
      {page}
      <NewDialogs open={newOpen} onClose={() => setNewOpen(null)} />
    </>
  );
}

function HomeSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-36" />
        <Skeleton className="h-8 w-20" />
      </div>
      <div className="flex flex-col divide-y rounded-2xl border bg-card">
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex items-center gap-3 px-4 py-3">
            <Skeleton className="size-11 rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-44" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
