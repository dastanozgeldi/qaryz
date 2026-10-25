"use client";

import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { LinkIcon, PlusIcon, UserIcon, UsersIcon } from "lucide-react";
import Link from "next/link";
import { headline, type InboxItem } from "@/components/inbox";
import { MemberAvatar } from "@/components/member-avatar";
import { NewPairDialog } from "@/components/new-pair";
import { JoinGroupDialog, NewGroupDialog } from "@/components/onboarding";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { api } from "@/convex/_generated/api";
import { formatMoney } from "@/lib/money";
import { firstName } from "@/lib/names";
import { shortTimeAgo } from "@/lib/time";
import { cn } from "@/lib/utils";

type Place = FunctionReturnType<typeof api.groups.mine>[number];

/**
 * Everyone you keep qaryz with, one-on-ones and groups together, where
 * something last happened first. Each row says where you stand there, or
 * what's waiting on you.
 */
export function Home({
  places,
  onNew,
}: {
  places: Place[];
  onNew: (kind: NewKind) => void;
}) {
  const inbox = useQuery(api.debts.inbox);
  // The newest thing waiting on you in each place; the inbox is newest first.
  const waiting = new Map<string, InboxItem>();
  for (const item of inbox ?? []) {
    if (!waiting.has(item.groupId)) {
      waiting.set(item.groupId, item);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          Your qaryz
        </h1>
        <NewMenu onNew={onNew} />
      </div>
      <ul className="flex flex-col divide-y overflow-hidden rounded-2xl border bg-card shadow-xs">
        {places.map((place) => (
          <li key={place._id}>
            <PlaceRow place={place} waiting={waiting.get(place._id)} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export type NewKind = "pair" | "group" | "join";

/**
 * The ways to start something new. Rendered by the page rather than the list,
 * so a dialog stays open when your first one-on-one turns onboarding into the
 * list: its link only shows after it's been made.
 */
export function NewDialogs({
  open,
  onClose,
}: {
  open: NewKind | null;
  onClose: () => void;
}) {
  const onOpenChange = (next: boolean) => !next && onClose();
  return (
    <>
      <NewPairDialog open={open === "pair"} onOpenChange={onOpenChange} />
      <NewGroupDialog open={open === "group"} onOpenChange={onOpenChange} />
      <JoinGroupDialog open={open === "join"} onOpenChange={onOpenChange} />
    </>
  );
}

function NewMenu({ onNew }: { onNew: (kind: NewKind) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button />}>
        <PlusIcon data-icon="inline-start" />
        New
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuGroup>
          <DropdownMenuItem onClick={() => onNew("pair")}>
            <UserIcon />
            With one person
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => onNew("group")}>
            <UsersIcon />
            New group
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem onClick={() => onNew("join")}>
            <LinkIcon />
            Join with a link
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function PlaceRow({ place, waiting }: { place: Place; waiting?: InboxItem }) {
  const money = (hundredths: number) => formatMoney(hundredths, place.currency);
  const pair = place.kind === "pair";

  let line: string;
  let tone = "text-muted-foreground";
  if (waiting) {
    line = headline(waiting);
    tone = "font-medium text-foreground";
  } else if (place.invited) {
    line = `Waiting for ${firstName(place.name)} to open your link`;
  } else if (place.net > 0) {
    line = pair ? `owes you ${money(place.net)}` : `you're owed ${money(place.net)}`;
    tone = "text-owed";
  } else if (place.net < 0) {
    line = `you owe ${money(place.net)}`;
    tone = "text-owe";
  } else if (place.awaiting > 0) {
    line = `${money(place.awaiting)} waiting for approval`;
  } else if (!pair && place.memberCount === 1) {
    line = "Just you so far";
  } else {
    line = "all square";
  }

  return (
    <Link
      href={`/g/${place._id}`}
      className="flex items-center gap-3 px-4 py-3 outline-none transition-colors hover:bg-accent/50 focus-visible:bg-accent/50"
    >
      <PlaceAvatar place={place} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex items-baseline gap-2">
          <p className={cn("min-w-0 truncate", waiting ? "font-semibold" : "font-medium")}>
            {place.name}
          </p>
          {pair ? null : (
            <span className="flex shrink-0 items-center gap-1 self-center text-xs text-muted-foreground tabular-nums">
              <UsersIcon aria-hidden="true" className="size-3.5" />
              <span className="sr-only">Group of</span>
              {place.memberCount}
            </span>
          )}
          <span className="ml-auto shrink-0 text-xs text-muted-foreground tabular-nums">
            {shortTimeAgo(place.activityAt)}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <p className={cn("min-w-0 flex-1 truncate text-sm", tone)}>{line}</p>
          {waiting ? (
            <span className="size-2.5 shrink-0 rounded-full bg-primary">
              <span className="sr-only">Waiting on you</span>
            </span>
          ) : null}
        </div>
      </div>
    </Link>
  );
}

/** One face for a one-on-one, two overlapping ones for a group. */
function PlaceAvatar({ place }: { place: Place }) {
  const [first, second] = place.faces;
  if (!second) {
    return (
      <MemberAvatar
        name={first.name}
        image={first.image}
        className={cn(
          "size-11",
          // Dashed until they've opened the link.
          place.invited && "after:border-dashed after:border-muted-foreground/60",
        )}
      />
    );
  }
  return (
    <div className="relative size-11 shrink-0">
      <MemberAvatar
        name={first.name}
        image={first.image}
        size="sm"
        className="absolute top-0 left-0 size-7"
      />
      <MemberAvatar
        name={second.name}
        image={second.image}
        size="sm"
        className="absolute right-0 bottom-0 size-7 ring-2 ring-card"
      />
    </div>
  );
}
