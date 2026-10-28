"use client";

import { useConvexAuth, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ArrowLeftIcon, UserPenIcon } from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { MemberAvatar } from "@/components/member-avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { NameDialog } from "@/components/your-name";
import { api } from "@/convex/_generated/api";
import { formatAmount } from "@/lib/money";
import { cn } from "@/lib/utils";

type Totals = FunctionReturnType<typeof api.stats.mine>;

const emptySubscribe = () => () => {};

export function Profile({ year }: { year: number }) {
  // A live query can resolve before this streamed boundary hydrates. Match
  // the server's skeleton on the first client render even when it has data.
  const hydrated = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const { isAuthenticated } = useConvexAuth();
  const user = useQuery(api.auth.currentUser);
  const [period, setPeriod] = useState("year");
  const [renaming, setRenaming] = useState(false);
  const totals = useQuery(
    api.stats.mine,
    isAuthenticated ? (period === "year" ? { year } : {}) : "skip",
  );

  if (!hydrated || !user) {
    return <ProfileSkeleton />;
  }

  const periodLabel = period === "year" ? `In ${year}` : "All time";

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col items-start gap-4">
        <Link href="/app" className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <ArrowLeftIcon data-icon="inline-start" />
          Your qaryz
        </Link>
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          Profile
        </h1>
        <div className="grid w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
          <MemberAvatar name={user.name} image={user.image} size="lg" />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="font-medium wrap-anywhere">{user.name}</p>
            <p className="text-sm text-muted-foreground wrap-anywhere">{user.email}</p>
          </div>
          <Button
            variant="outline"
            className="col-span-2 justify-self-start sm:col-span-1"
            onClick={() => setRenaming(true)}
          >
            <UserPenIcon data-icon="inline-start" />
            Change name
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">
          Your name is the same everywhere you keep qaryz, history included.
        </p>
      </div>

      <section aria-labelledby="totals-heading" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="totals-heading" className="font-heading text-lg font-medium">
            Your totals
          </h2>
          <ToggleGroup
            aria-label="Totals period"
            variant="outline"
            spacing={0}
            value={[period]}
            onValueChange={(values) => {
              if (values.length > 0) setPeriod(values[0]);
            }}
          >
            <ToggleGroupItem value="year" aria-label={`This year, ${year}`}>
              {year}
            </ToggleGroupItem>
            <ToggleGroupItem value="all">All time</ToggleGroupItem>
          </ToggleGroup>
        </div>
        <div className="grid gap-4 sm:grid-cols-2" aria-live="polite" aria-busy={totals === undefined}>
          <TotalCard direction="lent" totals={totals} periodLabel={periodLabel} />
          <TotalCard direction="borrowed" totals={totals} periodLabel={periodLabel} />
        </div>
        <p className="max-w-prose text-sm text-pretty text-muted-foreground">
          These are the qaryz you&apos;ve lent and borrowed, including split bills.
          Only accepted qaryz count; repayments don&apos;t reduce these totals.
          Each currency stays separate, and qaryz without a currency are left out.
          Years follow UTC. Only you can see your totals.
        </p>
      </section>

      <NameDialog current={user.name} open={renaming} onClose={() => setRenaming(false)} />
    </div>
  );
}

function TotalCard({
  direction,
  totals,
  periodLabel,
}: {
  direction: "lent" | "borrowed";
  totals: Totals | undefined;
  periodLabel: string;
}) {
  const rows = totals?.filter((total) => total[direction] > 0);
  const count = rows?.reduce(
    (sum, row) => sum + (direction === "lent" ? row.lentCount : row.borrowedCount),
    0,
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h3 className={direction === "lent" ? "text-owed" : "text-owe"}>
            {direction === "lent" ? "You lent" : "You borrowed"}
          </h3>
        </CardTitle>
        <CardDescription>{periodLabel}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">
        {rows === undefined ? (
          <Skeleton className="h-16 w-full" />
        ) : rows.length === 0 ? (
          <Empty className="px-0 py-3">
            <EmptyHeader>
              <EmptyDescription>
                {direction === "lent" ? "No lending recorded yet." : "No borrowing recorded yet."}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <dl className="flex flex-col gap-4">
            {rows.map((row) => (
              <div key={row.currency} className="flex flex-col gap-1">
                <dt className="text-xs text-muted-foreground">{row.currency}</dt>
                <dd className={cn(
                  "font-display text-2xl tabular-nums wrap-anywhere",
                  direction === "lent" ? "text-owed" : "text-owe",
                )}>
                  {formatAmount(row[direction])}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </CardContent>
      <CardFooter>
        {count === undefined ? (
          <Skeleton className="h-4 w-28" />
        ) : (
          <p className="text-xs text-muted-foreground">
            {count} accepted qaryz
          </p>
        )}
      </CardFooter>
    </Card>
  );
}

export function ProfileSkeleton() {
  return (
    <div className="flex flex-col gap-8" aria-busy="true" aria-label="Loading profile">
      <Skeleton className="h-7 w-28" />
      <Skeleton className="h-8 w-40" />
      <div className="flex items-center gap-4">
        <Skeleton className="size-10 rounded-full" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-4 w-48" />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Skeleton className="h-52 rounded-xl" />
        <Skeleton className="h-52 rounded-xl" />
      </div>
    </div>
  );
}
