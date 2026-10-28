"use client";

import { useQuery } from "convex/react";
import { BellIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { MemberAvatar } from "@/components/member-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { api } from "@/convex/_generated/api";
import { remaining } from "@/convex/amounts";
import type { FunctionReturnType } from "convex/server";
import { useDebtActions } from "@/hooks/use-debt-actions";
import { formatMoney } from "@/lib/money";
import { firstName } from "@/lib/names";
import { timeAgo } from "@/lib/time";

export type InboxItem = FunctionReturnType<typeof api.debts.inbox>[number];

export function headline(item: InboxItem) {
  const money = (hundredths: number) => formatMoney(hundredths, item.currency);
  const name = firstName(item.counterpart.name);
  if (item.kind === "settlement") {
    return item.settlement.cash > 0
      ? `${name} says they paid you ${money(item.settlement.cash)} to settle up`
      : `${name} settled up with you`;
  }
  const total = money(item.debt.amount);
  if (item.kind === "approval") {
    return item.bill
      ? `${name} says your share is ${total}`
      : `${name} says you owe ${total}`;
  }
  return item.repayment.amount >= remaining(item.debt)
    ? `${name} says the ${total} is paid off`
    : `${name} says ${money(item.repayment.amount)} of the ${total} is paid back`;
}

/** The second line: the qaryz note or bill, or what a settle-up cancels out. */
function detail(item: InboxItem) {
  const money = (hundredths: number) => formatMoney(hundredths, item.currency);
  if (item.kind === "settlement") {
    return item.settlement.offset > 0
      ? `${money(item.settlement.offset)} you owe each other cancels out`
      : undefined;
  }
  if (item.bill) {
    return `${item.bill.note ?? "A split bill"}, ${money(item.bill.total)} split ${item.bill.shareCount} ways`;
  }
  return item.debt.note;
}

function itemKey(item: InboxItem) {
  if (item.kind === "approval") {
    return `approval:${item.debt._id}`;
  }
  return item.kind === "repayment"
    ? `repayment:${item.repayment._id}`
    : `settlement:${item.settlement._id}`;
}

/** Shows a toast for anything that lands in the inbox while the app is open. */
function useArrivalToasts(items: InboxItem[] | undefined) {
  const seen = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (!items) {
      return;
    }
    const keys = items.map(itemKey);
    if (seen.current === null) {
      seen.current = new Set(keys);
      return;
    }
    items.forEach((item, index) => {
      if (!seen.current!.has(keys[index])) {
        const note = detail(item);
        toast.add({
          title: headline(item),
          // A one-on-one is only with the person the headline names.
          description: item.pair
            ? note
            : note
              ? `${note}, in ${item.groupName}`
              : `In ${item.groupName}`,
          priority: "high",
        });
      }
    });
    seen.current = new Set(keys);
  }, [items]);
}

export function InboxButton() {
  const items = useQuery(api.debts.inbox);
  useArrivalToasts(items);
  const count = items?.length ?? 0;

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="relative size-11 [&_svg:not([class*='size-'])]:size-6"
          />
        }
        aria-label={count ? `Inbox, ${count} waiting on you` : "Inbox"}
      >
        <BellIcon />
        {count ? (
          <Badge className="absolute top-0 right-0 h-5 min-w-5 px-1 text-xs tabular-nums">
            {count}
          </Badge>
        ) : null}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[22rem] max-w-[calc(100vw-1rem)] gap-0 p-0">
        <PopoverHeader className="border-b px-4 py-3">
          <PopoverTitle>Waiting on you</PopoverTitle>
        </PopoverHeader>
        {count === 0 ? (
          <Empty className="py-10">
            <EmptyHeader>
              <EmptyTitle>Nothing to answer</EmptyTitle>
              <EmptyDescription>
                When someone says you owe them, or that they paid you back,
                it shows up here.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul className="flex max-h-[min(28rem,70vh)] flex-col divide-y overflow-y-auto">
            {items?.map((item) => (
              <li key={itemKey(item)}>
                <InboxRow item={item} />
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}

function InboxRow({ item }: { item: InboxItem }) {
  const { runDebt, runRepayment, runSettlement, isPending, isBusy } =
    useDebtActions();
  let answer;
  if (item.kind === "approval") {
    const id = item.debt._id;
    answer = {
      busy: isBusy(id),
      noLabel: "Decline",
      yesLabel: "Approve",
      noPending: isPending(id, "decline"),
      yesPending: isPending(id, "approve"),
      onNo: () => runDebt("decline", id),
      onYes: () => runDebt("approve", id),
    };
  } else if (item.kind === "repayment") {
    const id = item.repayment._id;
    answer = {
      busy: isBusy(id),
      noLabel: "Not yet",
      yesLabel: "Confirm",
      noPending: isPending(id, "rejectRepayment"),
      yesPending: isPending(id, "confirmRepayment"),
      onNo: () => runRepayment("rejectRepayment", id),
      onYes: () => runRepayment("confirmRepayment", id),
    };
  } else {
    const id = item.settlement._id;
    answer = {
      busy: isBusy(id),
      noLabel: "Not yet",
      yesLabel: "Confirm",
      noPending: isPending(id, "rejectSettlement"),
      yesPending: isPending(id, "confirmSettlement"),
      onNo: () => runSettlement("rejectSettlement", id),
      onYes: () => runSettlement("confirmSettlement", id),
    };
  }
  const note = detail(item);

  return (
    <div className="flex gap-3 px-4 py-3">
      <MemberAvatar name={item.counterpart.name} image={item.counterpart.image} />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-col gap-0.5">
          <p className="text-sm font-medium">{headline(item)}</p>
          {note ? (
            <p className="text-sm text-muted-foreground">{note}</p>
          ) : null}
          <p className="text-xs text-muted-foreground">
            <Link
              href={`/g/${item.groupId}`}
              className="underline-offset-2 hover:underline"
            >
              {item.pair ? "Just you two" : item.groupName}
            </Link>
            , {timeAgo(item.at)}
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" disabled={answer.busy} onClick={answer.onNo}>
            {answer.noPending ? <Spinner data-icon="inline-start" /> : null}
            {answer.noLabel}
          </Button>
          <Button size="sm" disabled={answer.busy} onClick={answer.onYes}>
            {answer.yesPending ? <Spinner data-icon="inline-start" /> : null}
            {answer.yesLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
