"use client";

import { useConvexAuth, useQuery } from "convex/react";
import {
  HandshakeIcon,
  PlusIcon,
  ReceiptTextIcon,
  UserPlusIcon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { MemberAvatar } from "@/components/member-avatar";
import { DraftSummary } from "@/components/new-pair";
import { AvatarGroup, AvatarGroupCount } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/convex/_generated/api";
import { CurrencyProvider, useMoney } from "@/hooks/use-currency";
import { computeBalances } from "@/lib/balances";
import { inviteUrl } from "@/lib/invite";
import { firstName } from "@/lib/names";
import { cn } from "@/lib/utils";
import { AddDebtDialog, type AddMode } from "./add-debt-dialog";
import { DebtList } from "./debt-list";
import { GroupMenu } from "./group-menu";
import { InviteDialog, InviteLink, pairInviteText, ShareLink } from "./invite";
import { PendingSettlements } from "./pending-settlements";
import { PeopleList } from "./people-list";
import { SettleUpDialog, standing } from "./settle-up-dialog";
import type { Debt, Draft, Group, Settlement } from "./types";

export function GroupView({ groupId }: { groupId: string }) {
  const { isAuthenticated } = useConvexAuth();
  const group = useQuery(api.groups.get, { groupId });
  const debts = useQuery(
    api.debts.listForGroup,
    group ? { groupId: group._id } : "skip",
  );
  const settlements = useQuery(
    api.settlements.listPending,
    group ? { groupId: group._id } : "skip",
  );

  const groupName = group?.name;
  useEffect(() => {
    if (groupName) {
      document.title = `${groupName} — qaryz`;
    }
  }, [groupName]);

  if (!isAuthenticated) {
    return <GroupSkeleton />;
  }
  if (group === null || debts === null) {
    return <GroupNotFound />;
  }
  if (group === undefined || debts === undefined || settlements === undefined) {
    return <GroupSkeleton />;
  }
  return (
    <CurrencyProvider currency={group.currency}>
      <GroupLoaded group={group} debts={debts} settlements={settlements} />
    </CurrencyProvider>
  );
}

function GroupLoaded({
  group,
  debts,
  settlements,
}: {
  group: Group;
  debts: Debt[];
  settlements: Settlement[];
}) {
  const [inviteOpen, setInviteOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [addFor, setAddFor] = useState<string | null>(null);
  const [addMode, setAddMode] = useState<AddMode>("theyOwe");
  const [settleWith, setSettleWith] = useState<string | null>(null);
  const money = useMoney();

  const viewerId = group.viewerId;
  const others = group.members.filter((member) => member.userId !== viewerId);
  const alone = others.length === 0;
  const balances = computeBalances(viewerId, debts);
  // A one-on-one is with one other person, and starts as a link carrying
  // its first qaryz (`draft`) until they open it.
  const pair = group.kind === "pair";
  const draft = group.draft;
  const other = pair ? others[0] : undefined;
  const between = other ? standing(viewerId, other.userId, debts, settlements) : null;

  const waitingOnYou = debts.filter(
    (debt) =>
      (debt.status === "pending" && debt.borrowerId === viewerId) ||
      (debt.status === "active" &&
        debt.lenderId === viewerId &&
        debt.repayments.some((repayment) => repayment.status === "pending")),
  );
  const settlementsForYou = settlements.filter(
    (settlement) => settlement.receiverId === viewerId,
  );
  // A split bill stays together: it's open while any share is still open,
  // and moves to history once every share is closed.
  const isOpen = (debt: Debt) =>
    debt.status === "pending" || debt.status === "active";
  const openBills = new Set(
    debts.filter((debt) => debt.bill && isOpen(debt)).map((debt) => debt.bill!._id),
  );
  const open = debts.filter((debt) =>
    debt.bill ? openBills.has(debt.bill._id) : isOpen(debt) && !waitingOnYou.includes(debt),
  );
  const history = debts.filter((debt) =>
    debt.bill ? !openBills.has(debt.bill._id) : !isOpen(debt),
  );
  const entryCount = (list: Debt[]) =>
    list.filter((debt) => !debt.bill).length +
    new Set(list.filter((debt) => debt.bill).map((debt) => debt.bill!._id)).size;
  const awaitingApproval = debts
    .filter((debt) => debt.status === "pending" && debt.lenderId === viewerId)
    .reduce((sum, debt) => sum + debt.amount, 0);

  function openAdd(personId: string | null, mode: AddMode = "theyOwe") {
    setAddFor(personId);
    setAddMode(mode);
    setAddOpen(true);
  }

  let hint: string;
  if (alone) {
    hint = pair
      ? "The other person left, so nothing new can be added here."
      : "You can add a qaryz or split a bill once someone joins.";
  } else if (between?.settlementWaiting?.payerId === viewerId) {
    hint = `Waiting for ${firstName(group.name)} to confirm your settle-up`;
  } else if (awaitingApproval > 0) {
    hint = `${money(awaitingApproval)} waiting for approval`;
  } else {
    hint = pair
      ? "Add a qaryz either way, or split a bill."
      : "Add what someone owes you, or what you owe them.";
  }

  return (
    <div className="flex flex-col gap-8">
      {pair ? (
        <PairHeading group={group} debts={debts} />
      ) : (
        <GroupHeading group={group} debts={debts} onInvite={() => setInviteOpen(true)} />
      )}

      {draft ? <PairInvite group={group} draft={draft} /> : null}

      {alone && !pair ? (
        <section className="flex flex-col gap-4 rounded-2xl border border-dashed bg-card/60 p-5 sm:p-6">
          <div className="flex flex-col gap-1">
            <h2 className="font-heading text-base font-semibold">
              Invite your friends
            </h2>
            <p className="text-sm text-pretty text-muted-foreground">
              Send this link to your group chat. Anyone who opens it can join{" "}
              {group.name}.
            </p>
          </div>
          <InviteLink group={group} />
        </section>
      ) : null}

      {draft ? null : (
        <section
          aria-label="Your balance"
          className="flex flex-col gap-5 rounded-2xl border bg-card p-5 shadow-xs sm:p-6"
        >
          <div className="flex flex-col gap-1">
            <p className="text-sm text-muted-foreground">
              {balances.net > 0
                ? other
                  ? `${firstName(other.name)} owes you`
                  : "Overall, you're owed"
                : balances.net < 0
                  ? other
                    ? `You owe ${firstName(other.name)}`
                    : "Overall, you owe"
                  : "You're all square"}
            </p>
            <p
              className={cn(
                "font-display text-5xl font-semibold sm:text-6xl",
                balances.net > 0 && "text-owed",
                balances.net < 0 && "text-owe",
              )}
            >
              {money(balances.net)}
            </p>
          </div>
          {balances.owedToYou > 0 && balances.youOwe > 0 ? (
            <dl className="flex gap-8 text-sm">
              <div className="flex flex-col gap-0.5">
                <dt className="text-muted-foreground">Owed to you</dt>
                <dd className="font-display font-medium text-owed">
                  {money(balances.owedToYou)}
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-muted-foreground">You owe</dt>
                <dd className="font-display font-medium text-owe">
                  {money(balances.youOwe)}
                </dd>
              </div>
            </dl>
          ) : null}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
            <div className="flex flex-wrap gap-2">
              <Button
                size="lg"
                className="h-11 flex-1 px-5 text-[0.95rem] sm:flex-none"
                disabled={alone}
                onClick={() => openAdd(null)}
              >
                <PlusIcon data-icon="inline-start" />
                Add
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="h-11 flex-1 px-5 text-[0.95rem] sm:flex-none"
                disabled={alone}
                onClick={() => openAdd(null, "split")}
              >
                <ReceiptTextIcon data-icon="inline-start" />
                Split a bill
              </Button>
              {other && between && (between.theyOwe > 0 || between.iOwe > 0) ? (
                <Button
                  size="lg"
                  variant="outline"
                  className="h-11 flex-1 px-5 text-[0.95rem] sm:flex-none"
                  onClick={() => setSettleWith(other.userId)}
                >
                  <HandshakeIcon data-icon="inline-start" />
                  Settle up
                </Button>
              ) : null}
            </div>
            <p className="text-sm text-muted-foreground">{hint}</p>
          </div>
        </section>
      )}

      {waitingOnYou.length || settlementsForYou.length ? (
        <section className="flex flex-col gap-1">
          <SectionHeading>Waiting on you</SectionHeading>
          {settlementsForYou.length ? (
            <PendingSettlements group={group} settlements={settlementsForYou} />
          ) : null}
          {waitingOnYou.length ? (
            <DebtList group={group} debts={waitingOnYou} groupBills={false} />
          ) : null}
        </section>
      ) : null}

      {!alone && !pair ? (
        <section className="flex flex-col gap-1">
          <SectionHeading>People</SectionHeading>
          <PeopleList
            group={group}
            debts={debts}
            settlements={settlements}
            onAdd={openAdd}
            onSettleUp={setSettleWith}
          />
        </section>
      ) : null}

      {!alone || debts.length ? (
        <section className="flex flex-col gap-3">
          <SectionHeading>Activity</SectionHeading>
          <Tabs defaultValue="open">
            <TabsList>
              <TabsTrigger value="open">
                Open <Count>{entryCount(open)}</Count>
              </TabsTrigger>
              <TabsTrigger value="history">
                History <Count>{entryCount(history)}</Count>
              </TabsTrigger>
            </TabsList>
            <TabsContent value="open">
              {open.length ? (
                <DebtList group={group} debts={open} />
              ) : (
                <ActivityEmpty
                  title="No open qaryz"
                  description="When someone owes you, or you owe them, add it here. It stays open until it's paid back."
                />
              )}
            </TabsContent>
            <TabsContent value="history">
              {history.length ? (
                <DebtList group={group} debts={history} />
              ) : (
                <ActivityEmpty
                  title="Nothing paid back yet"
                  description="Paid-back and declined qaryz end up here."
                />
              )}
            </TabsContent>
          </Tabs>
        </section>
      ) : null}

      <InviteDialog group={group} open={inviteOpen} onOpenChange={setInviteOpen} />
      <AddDebtDialog
        group={group}
        open={addOpen}
        onOpenChange={setAddOpen}
        initialPersonId={addFor}
        initialMode={addMode}
      />
      <SettleUpDialog
        group={group}
        debts={debts}
        settlements={settlements}
        counterpartId={settleWith}
        onClose={() => setSettleWith(null)}
      />
    </div>
  );
}

function PairHeading({ group, debts }: { group: Group; debts: Debt[] }) {
  const other = group.members.find((member) => member.userId !== group.viewerId);
  const draft = group.draft;
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3">
        <MemberAvatar
          name={group.name}
          image={other?.image}
          size="lg"
          className={cn(
            "size-12",
            draft && "after:border-dashed after:border-muted-foreground/60",
          )}
        />
        <div className="flex min-w-0 flex-col">
          <h1 className="font-heading text-2xl font-semibold tracking-tight break-words sm:text-3xl">
            {group.name}
          </h1>
          <p className="text-sm text-muted-foreground">
            {draft
              ? "Hasn't opened your link yet"
              : other
                ? "Just you two"
                : "Not here anymore"}
          </p>
        </div>
      </div>
      <GroupMenu group={group} debts={debts} />
    </div>
  );
}

function GroupHeading({
  group,
  debts,
  onInvite,
}: {
  group: Group;
  debts: Debt[];
  onInvite: () => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-2">
        <h1 className="font-heading text-2xl font-semibold tracking-tight break-words sm:text-3xl">
          {group.name}
        </h1>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <AvatarGroup>
            {group.members.slice(0, 5).map((member) => (
              <MemberAvatar
                key={member.userId}
                name={member.name}
                image={member.image}
                size="sm"
              />
            ))}
            {group.members.length > 5 ? (
              <AvatarGroupCount>+{group.members.length - 5}</AvatarGroupCount>
            ) : null}
          </AvatarGroup>
          {group.members.length === 1
            ? "Just you so far"
            : `${group.members.length} people`}
        </div>
      </div>
      <div className="flex shrink-0 gap-2">
        <Button variant="outline" onClick={onInvite}>
          <UserPlusIcon data-icon="inline-start" />
          Invite
        </Button>
        <GroupMenu group={group} debts={debts} onInvite={onInvite} />
      </div>
    </div>
  );
}

/** While a one-on-one waits for its link to be opened: what it carries, and the link. */
function PairInvite({ group, draft }: { group: Group; draft: Draft }) {
  const name = firstName(group.name);
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-dashed bg-card/60 p-5 sm:p-6">
      <div className="flex flex-col gap-1">
        <h2 className="font-heading text-base font-semibold">Send {name} the link</h2>
        <p className="text-sm text-pretty text-muted-foreground">
          {draft.recordedBy === "lender"
            ? `This counts once ${name} opens the link and approves it.`
            : `This counts as soon as ${name} opens the link.`}{" "}
          It works once, for whoever opens it first.
        </p>
      </div>
      <DraftSummary name={name} draft={draft} currency={group.currency} />
      <ShareLink
        url={inviteUrl(group.inviteCode)}
        title="qaryz"
        text={pairInviteText(draft, group.currency)}
      />
    </section>
  );
}

function Count({ children }: { children: React.ReactNode }) {
  return <span className="text-muted-foreground tabular-nums">{children}</span>;
}

function SectionHeading({ children }: { children: React.ReactNode }) {
  return <h2 className="text-sm font-semibold text-muted-foreground">{children}</h2>;
}

function ActivityEmpty({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <Empty className="border py-10">
      <EmptyHeader>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}

function GroupNotFound() {
  return (
    <Empty className="flex-1">
      <EmptyHeader>
        <EmptyTitle>This group isn&apos;t available</EmptyTitle>
        <EmptyDescription>
          It may have been deleted, or you&apos;re not in it. Ask a friend in the
          group for an invite link.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button nativeButton={false} render={<Link href="/app" />}>
          Go to your groups
        </Button>
      </EmptyContent>
    </Empty>
  );
}

export function GroupSkeleton() {
  return (
    <div className="flex flex-col gap-8" aria-busy="true">
      <div className="flex flex-col gap-3">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-5 w-32" />
      </div>
      <Skeleton className="h-52 rounded-2xl" />
      <div className="flex flex-col gap-3">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-12" />
        <Skeleton className="h-12" />
      </div>
    </div>
  );
}
