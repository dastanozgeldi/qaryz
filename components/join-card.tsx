"use client";

import { useConvexAuth, useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { GoogleButton } from "@/components/google-button";
import { MemberAvatar } from "@/components/member-avatar";
import { AvatarGroup } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { api } from "@/convex/_generated/api";
import { errorMessage } from "@/lib/errors";
import { firstName } from "@/lib/names";

function whoIsHere(members: { name: string }[], count: number) {
  const names = members.slice(0, 2).map((member) => firstName(member.name));
  const rest = count - names.length;
  if (rest <= 0) {
    return names.length === 1 ? `${names[0]} is here` : `${names.join(" and ")} are here`;
  }
  return `${names.join(", ")} and ${rest} ${rest === 1 ? "other" : "others"} are here`;
}

/**
 * The page an invite link opens. `autoJoin` is set when coming back from
 * Google sign-in, since the person already chose to join.
 */
export function JoinCard({ code, autoJoin }: { code: string; autoJoin: boolean }) {
  const preview = useQuery(api.groups.preview, { inviteCode: code });
  const { isAuthenticated, isLoading } = useConvexAuth();
  const join = useMutation(api.groups.join);
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const attempted = useRef(false);

  const alreadyIn = preview?.groupId ?? null;

  useEffect(() => {
    if (alreadyIn) {
      router.replace(`/g/${alreadyIn}`);
    }
  }, [alreadyIn, router]);

  async function onJoin() {
    setPending(true);
    setError(null);
    try {
      const groupId = await join({ inviteCode: code });
      router.replace(`/g/${groupId}`);
    } catch (caught) {
      setError(errorMessage(caught));
      setPending(false);
    }
  }

  useEffect(() => {
    if (autoJoin && isAuthenticated && preview && !preview.groupId && !attempted.current) {
      attempted.current = true;
      void onJoin();
    }
    // onJoin only closes over stable values and setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoJoin, isAuthenticated, preview]);

  if (preview === undefined || alreadyIn) {
    return <JoinSkeleton />;
  }

  if (preview === null) {
    return (
      <Empty className="max-w-sm">
        <EmptyHeader>
          <EmptyTitle>This invite link doesn&apos;t work</EmptyTitle>
          <EmptyDescription>
            It may have been reset. Ask someone in the group to send a fresh
            one.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button variant="outline" nativeButton={false} render={<Link href="/" />}>
            What is qaryz?
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  return (
    <div className="flex w-full max-w-sm flex-col gap-6 rounded-2xl border bg-card p-6 shadow-xs sm:p-8">
      <div className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">You&apos;re invited to</p>
        <h1 className="font-heading text-3xl font-semibold tracking-tight break-words">
          {preview.name}
        </h1>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <AvatarGroup>
            {preview.members.slice(0, 4).map((member, index) => (
              <MemberAvatar key={index} name={member.name} image={member.image} size="sm" />
            ))}
          </AvatarGroup>
          {whoIsHere(preview.members, preview.memberCount)}
        </div>
      </div>

      <p className="text-sm text-pretty">
        qaryz keeps track of who owes whom in the group. A qaryz only counts
        once the person who owes it approves.
      </p>

      {isLoading ? (
        <Skeleton className="h-11" />
      ) : isAuthenticated ? (
        <div className="flex flex-col gap-2">
          <Button size="lg" className="h-11 text-[0.95rem]" onClick={onJoin} disabled={pending}>
            {pending ? <Spinner data-icon="inline-start" /> : null}
            Join {preview.name}
          </Button>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <GoogleButton returnTo={`/join/${code}?go=1`}>
            Continue with Google to join
          </GoogleButton>
          <p className="text-xs text-muted-foreground">
            Your name and photo will be visible to the group.{" "}
            <Link href="/privacy" className="underline underline-offset-4 hover:text-foreground">
              How qaryz handles your data
            </Link>
          </p>
        </div>
      )}
    </div>
  );
}

export function JoinSkeleton() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-6 rounded-2xl border bg-card p-6 sm:p-8" aria-busy="true">
      <div className="flex flex-col gap-3">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-6 w-40" />
      </div>
      <Skeleton className="h-10" />
      <Skeleton className="h-11" />
    </div>
  );
}
