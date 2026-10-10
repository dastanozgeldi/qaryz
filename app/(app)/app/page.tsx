"use client";

import { useConvexAuth, useQuery } from "convex/react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Onboarding } from "@/components/onboarding";
import { Spinner } from "@/components/ui/spinner";
import { api } from "@/convex/_generated/api";
import { lastGroup } from "@/lib/last-group";

/** Sends people to the group they last opened, or onboarding if they have none. */
export default function AppHome() {
  const { isAuthenticated } = useConvexAuth();
  const groups = useQuery(api.groups.mine);
  const router = useRouter();

  useEffect(() => {
    if (!groups?.length) {
      return;
    }
    const last = lastGroup();
    const target = groups.find((group) => group._id === last) ?? groups[0];
    router.replace(`/g/${target._id}`);
  }, [groups, router]);

  if (!isAuthenticated || groups === undefined || groups.length > 0) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Spinner className="size-5 text-muted-foreground" />
      </div>
    );
  }
  return <Onboarding firstTime />;
}
