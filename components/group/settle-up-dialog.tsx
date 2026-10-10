"use client";

import { useMutation } from "convex/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { api } from "@/convex/_generated/api";
import { remaining } from "@/convex/amounts";
import { errorMessage } from "@/lib/errors";
import { formatAmount, parseAmount } from "@/lib/money";
import { firstName } from "@/lib/names";
import { cn } from "@/lib/utils";
import type { Debt, Group, Member, Settlement } from "./types";

/** What the viewer and one other person owe each other, and what's in the way of settling up. */
export function standing(
  viewerId: string,
  counterpartId: string,
  debts: Debt[],
  settlements: Settlement[],
) {
  const between = debts.filter(
    (debt) =>
      debt.status === "active" &&
      ((debt.lenderId === viewerId && debt.borrowerId === counterpartId) ||
        (debt.lenderId === counterpartId && debt.borrowerId === viewerId)),
  );
  const theyOwe = between
    .filter((debt) => debt.lenderId === viewerId)
    .reduce((sum, debt) => sum + remaining(debt), 0);
  const iOwe = between
    .filter((debt) => debt.borrowerId === viewerId)
    .reduce((sum, debt) => sum + remaining(debt), 0);
  return {
    theyOwe,
    iOwe,
    offset: Math.min(theyOwe, iOwe),
    // Positive: they owe the viewer overall.
    net: theyOwe - iOwe,
    paymentWaiting: between.some((debt) =>
      debt.repayments.some((repayment) => repayment.status === "pending"),
    ),
    settlementWaiting: settlements.find(
      (settlement) =>
        (settlement.payerId === viewerId && settlement.receiverId === counterpartId) ||
        (settlement.payerId === counterpartId && settlement.receiverId === viewerId),
    ),
  };
}

export function SettleUpDialog({
  group,
  debts,
  settlements,
  counterpartId,
  onClose,
}: {
  group: Group;
  debts: Debt[];
  settlements: Settlement[];
  counterpartId: string | null;
  onClose: () => void;
}) {
  // Keep the last person while the dialog animates closed.
  const [shownId, setShownId] = useState(counterpartId);
  if (counterpartId !== null && counterpartId !== shownId) {
    setShownId(counterpartId);
  }
  const counterpart = group.members.find((member) => member.userId === shownId);

  return (
    <Dialog open={counterpartId !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        {counterpart ? (
          <SettleUp
            key={counterpart.userId}
            group={group}
            counterpart={counterpart}
            debts={debts}
            settlements={settlements}
            onDone={onClose}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function SettleUp({
  group,
  counterpart,
  debts,
  settlements,
  onDone,
}: {
  group: Group;
  counterpart: Member;
  debts: Debt[];
  settlements: Settlement[];
  onDone: () => void;
}) {
  const create = useMutation(api.settlements.create);
  const name = firstName(counterpart.name);
  const { theyOwe, iOwe, offset, net, paymentWaiting, settlementWaiting } =
    standing(group.viewerId, counterpart.userId, debts, settlements);
  const even = net === 0;
  const iAmReceiver = net > 0;
  const rest = Math.abs(net);

  const [value, setValue] = useState(even ? "0" : formatAmount(rest));
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // "0" means only cancel out what you owe each other.
  const cash = /^\s*0+([.,]0+)?\s*$/.test(value) ? 0 : parseAmount(value);
  const over = cash !== null && cash > rest;
  const nothing = cash === 0 && offset === 0;

  let blocked: string | null = null;
  if (settlementWaiting) {
    blocked =
      settlementWaiting.receiverId === group.viewerId
        ? `${name} already settled up with you. Answer it under Waiting on you first.`
        : `Your settle-up is waiting for ${name} to confirm.`;
  } else if (paymentWaiting) {
    blocked = `There's a payment between you and ${name} waiting to be confirmed. Answer it in the list first.`;
  }

  let hint: string;
  if (cash === null || over || nothing) {
    hint = offset > 0 ? `Up to ${formatAmount(rest)}, or 0 to only cancel out.` : `Up to ${formatAmount(rest)}.`;
  } else if (cash === rest) {
    hint = "That settles everything between you.";
  } else if (cash === 0) {
    hint = `Only the ${formatAmount(offset)} cancels out for now.`;
  } else {
    const still = formatAmount(rest - cash);
    hint = iAmReceiver ? `${name} will still owe ${still}.` : `You'll still owe ${still}.`;
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (cash === null || over || nothing) {
      setError(
        cash === null
          ? "Enter an amount like 3000, or 0."
          : over
            ? `You can record up to ${formatAmount(rest)}.`
            : "Enter how much was paid.",
      );
      return;
    }
    setPending(true);
    setError(null);
    try {
      const result = await create({
        groupId: group._id,
        counterpartId: counterpart.userId,
        cash,
      });
      toast.add({
        title:
          result.status === "pending"
            ? `Sent to ${name} to confirm`
            : result.allSquare
              ? `Settled up with ${name}. You're all square.`
              : cash > 0
                ? `Recorded ${formatAmount(cash)} from ${name}`
                : `Cancelled out ${formatAmount(offset)}`,
        type: "success",
      });
      onDone();
    } catch (caught) {
      setError(errorMessage(caught));
      setPending(false);
    }
  }

  const submitLabel = even
    ? "Cancel it all out"
    : iAmReceiver
      ? "Settle up"
      : cash !== null && cash > 0
        ? `Ask ${name} to confirm`
        : `Cancel out ${formatAmount(offset)}`;

  return (
    <>
      <DialogHeader>
        <DialogTitle>Settle up with {name}</DialogTitle>
        <DialogDescription>
          {even
            ? "You owe each other the same, so it can all cancel out."
            : iAmReceiver
              ? `Record what ${name} paid you. It counts right away.`
              : `Record what you paid ${name}. ${name} confirms it before it counts.`}
        </DialogDescription>
      </DialogHeader>

      <dl className="flex flex-col gap-2 rounded-lg bg-muted/60 p-3 text-sm">
        {theyOwe > 0 ? (
          <LedgerLine label={`${name} owes you`} amount={theyOwe} tone="owed" />
        ) : null}
        {iOwe > 0 ? (
          <LedgerLine label={`You owe ${name}`} amount={iOwe} tone="owe" />
        ) : null}
        {theyOwe > 0 && iOwe > 0 ? (
          <>
            <Separator />
            <LedgerLine
              label={
                even
                  ? "Overall"
                  : iAmReceiver
                    ? `${name} owes you overall`
                    : `You owe ${name} overall`
              }
              amount={rest}
              tone={even ? undefined : iAmReceiver ? "owed" : "owe"}
              strong
            />
          </>
        ) : null}
      </dl>
      {offset > 0 && !even ? (
        <p className="-mt-1 text-sm text-muted-foreground">
          The {formatAmount(offset)} you owe each other cancels out.
        </p>
      ) : null}

      {blocked ? (
        <>
          <p role="status" className="text-sm">
            {blocked}
          </p>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>Close</DialogClose>
          </DialogFooter>
        </>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          {even ? null : (
            <Field data-invalid={error || over ? true : undefined}>
              <FieldLabel htmlFor="settle-amount">
                {iAmReceiver ? `How much did ${name} pay you?` : `How much did you pay ${name}?`}
              </FieldLabel>
              <Input
                id="settle-amount"
                value={value}
                onChange={(event) => {
                  setValue(event.target.value);
                  setError(null);
                }}
                onFocus={(event) => event.currentTarget.select()}
                inputMode="decimal"
                autoComplete="off"
                aria-invalid={error || over ? true : undefined}
                className="h-12 font-display text-2xl md:text-2xl"
                autoFocus
              />
              {error ? (
                <FieldError>{error}</FieldError>
              ) : over ? (
                <FieldError>You can record up to {formatAmount(rest)}.</FieldError>
              ) : (
                <FieldDescription>{hint}</FieldDescription>
              )}
            </Field>
          )}
          {even && error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
            <Button type="submit" disabled={pending || cash === null || over || nothing}>
              {pending ? <Spinner data-icon="inline-start" /> : null}
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      )}
    </>
  );
}

function LedgerLine({
  label,
  amount,
  tone,
  strong = false,
}: {
  label: string;
  amount: number;
  tone?: "owed" | "owe";
  strong?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className={cn(strong ? "font-medium" : "text-muted-foreground")}>{label}</dt>
      <dd
        className={cn(
          "font-display",
          strong ? "text-base font-semibold" : "font-medium",
          tone === "owed" && "text-owed",
          tone === "owe" && "text-owe",
        )}
      >
        {formatAmount(amount)}
      </dd>
    </div>
  );
}
