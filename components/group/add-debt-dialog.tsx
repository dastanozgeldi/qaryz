"use client";

import { useMutation } from "convex/react";
import { useState } from "react";
import { MemberAvatar } from "@/components/member-avatar";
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
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { api } from "@/convex/_generated/api";
import { useCurrency, useMoney } from "@/hooks/use-currency";
import { errorMessage } from "@/lib/errors";
import { formatAmount, parseAmount } from "@/lib/money";
import { firstName } from "@/lib/names";
import { splitEqually } from "@/lib/split";
import { AmountInput } from "./amount-input";
import type { Group } from "./types";

export type AddMode = Direction | "split";
type Direction = "theyOwe" | "iOwe";

export function AddDebtDialog({
  group,
  open,
  onOpenChange,
  initialPersonId,
  initialMode,
}: {
  group: Group;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialPersonId: string | null;
  initialMode: AddMode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
        {/* Mounted only while open, so every open starts with a fresh form. */}
        <AddDebtTabs
          group={group}
          initialPersonId={initialPersonId}
          initialMode={initialMode}
          onDone={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

const descriptions: Record<AddMode, string> = {
  theyOwe: "They get a request to approve. It counts towards your balance once they do.",
  iOwe: "It counts right away. They don't need to approve it, since you're the one who owes.",
  split:
    "You paid for everyone. Each person gets a request for their share, and it counts once they approve it.",
};

function AddDebtTabs({
  group,
  initialPersonId,
  initialMode,
  onDone,
}: {
  group: Group;
  initialPersonId: string | null;
  initialMode: AddMode;
  onDone: () => void;
}) {
  const [mode, setMode] = useState<AddMode>(initialMode);

  return (
    <>
      <DialogHeader>
        <DialogTitle>{mode === "split" ? "Split a bill" : "Add a qaryz"}</DialogTitle>
        <DialogDescription>{descriptions[mode]}</DialogDescription>
      </DialogHeader>
      <Tabs value={mode} onValueChange={(value) => setMode(value as AddMode)}>
        <TabsList className="w-full">
          <TabsTrigger value="theyOwe">They owe me</TabsTrigger>
          <TabsTrigger value="iOwe">I owe</TabsTrigger>
          <TabsTrigger value="split">Split a bill</TabsTrigger>
        </TabsList>
        {/* One panel whose value follows the tab, so switching between the
            two directions keeps the same form and what's typed into it. */}
        <TabsContent value={mode} className="pt-3">
          {mode === "split" ? (
            <SplitForm group={group} onDone={onDone} />
          ) : (
            <AddDebtForm
              group={group}
              direction={mode}
              initialPersonId={initialPersonId}
              onDone={onDone}
            />
          )}
        </TabsContent>
      </Tabs>
    </>
  );
}

function AddDebtForm({
  group,
  direction,
  initialPersonId,
  onDone,
}: {
  group: Group;
  direction: Direction;
  initialPersonId: string | null;
  onDone: () => void;
}) {
  const createDebt = useMutation(api.debts.create);
  const oweDebt = useMutation(api.debts.owe);
  const currency = useCurrency();
  const money = useMoney();
  const others = group.members.filter(
    (member) => member.userId !== group.viewerId,
  );
  const iOwe = direction === "iOwe";
  // The other person: who owes you, or who you owe.
  const [personId, setPersonId] = useState<string | null>(
    initialPersonId ?? (others.length === 1 ? others[0].userId : null),
  );
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [amountError, setAmountError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const parsed = parseAmount(amount);
  const person = others.find((member) => member.userId === personId);
  const question = iOwe ? "Who do you owe?" : "Who owes you?";

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!person) {
      setFormError(`Choose ${iOwe ? "who you owe" : "who owes you"}.`);
      return;
    }
    if (parsed === null) {
      setAmountError("Enter an amount like 4500 or 12.50.");
      return;
    }
    setPending(true);
    setFormError(null);
    try {
      const details = { groupId: group._id, amount: parsed, note: note.trim() || undefined };
      if (iOwe) {
        await oweDebt({ ...details, lenderId: person.userId });
        toast.add({
          title: `Added: you owe ${firstName(person.name)} ${money(parsed)}`,
          type: "success",
        });
      } else {
        await createDebt({ ...details, borrowerId: person.userId });
        toast.add({
          title: `Request sent to ${firstName(person.name)}`,
          description: `${money(parsed)} counts once they approve it.`,
          type: "success",
        });
      }
      onDone();
    } catch (error) {
      setFormError(errorMessage(error));
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <FieldGroup className="gap-5">
        {/* A one-on-one only has the one person to pick. */}
        {group.kind === "pair" ? null : (
          <FieldSet>
            <FieldLegend variant="label">{question}</FieldLegend>
            <RadioGroup
              value={personId}
              onValueChange={(value) => {
                setPersonId(value as string);
                setFormError(null);
              }}
              className="grid max-h-60 grid-cols-2 gap-2 overflow-y-auto p-0.5"
            >
              {others.map((member) => (
                <FieldLabel key={member.userId} htmlFor={`person-${member.userId}`}>
                  <Field orientation="horizontal" className="gap-2.5">
                    <MemberAvatar name={member.name} image={member.image} size="sm" />
                    <FieldTitle className="min-w-0 flex-1">
                      <span className="truncate">{firstName(member.name)}</span>
                    </FieldTitle>
                    <RadioGroupItem
                      value={member.userId}
                      id={`person-${member.userId}`}
                      aria-label={member.name}
                    />
                  </Field>
                </FieldLabel>
              ))}
            </RadioGroup>
          </FieldSet>
        )}

        <Field data-invalid={amountError ? true : undefined}>
          <FieldLabel htmlFor="debt-amount">How much?</FieldLabel>
          <AmountInput
            id="debt-amount"
            value={amount}
            onChange={(event) => {
              setAmount(event.target.value);
              setAmountError(null);
            }}
            inputMode="decimal"
            autoComplete="off"
            placeholder="0"
            aria-invalid={amountError ? true : undefined}
            required
          />
          {amountError ? (
            <FieldError>{amountError}</FieldError>
          ) : (
            <FieldDescription>
              {currency
                ? `In ${currency.name}, the ${group.kind === "pair" ? "currency between you" : "group's currency"}.`
                : `No currency set. Use whatever ${group.kind === "pair" ? "you two" : "your group"} agreed on.`}
            </FieldDescription>
          )}
        </Field>

        <Field>
          <FieldLabel htmlFor="debt-note">What was it for?</FieldLabel>
          <Textarea
            id="debt-note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Optional, like “taxi from the airport”"
            maxLength={140}
            rows={2}
            className="min-h-0 resize-none"
          />
        </Field>
      </FieldGroup>

      {formError ? (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      ) : null}

      <DialogFooter>
        <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
        <Button type="submit" disabled={pending || !person || !amount.trim()}>
          {pending ? <Spinner data-icon="inline-start" /> : null}
          {iOwe ? "Add it" : "Send request"}
        </Button>
      </DialogFooter>
    </form>
  );
}

type SplitMode = "equal" | "custom";

function SplitForm({ group, onDone }: { group: Group; onDone: () => void }) {
  const createBill = useMutation(api.bills.create);
  const money = useMoney();
  const viewerId = group.viewerId;
  // You first, then everyone else.
  const people = [
    ...group.members.filter((member) => member.userId === viewerId),
    ...group.members.filter((member) => member.userId !== viewerId),
  ];
  const [note, setNote] = useState("");
  const [total, setTotal] = useState("");
  const [included, setIncluded] = useState(
    () => new Set(people.map((person) => person.userId)),
  );
  const [mode, setMode] = useState<SplitMode>("equal");
  const [custom, setCustom] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const totalAmount = parseAmount(total);
  const chosen = people.filter((person) => included.has(person.userId));
  const equal = totalAmount
    ? splitEqually(totalAmount, chosen.map((person) => person.userId), viewerId)
    : new Map<string, number>();
  const shareOf = (userId: string) =>
    mode === "equal"
      ? equal.get(userId) || null
      : parseAmount(custom[userId] ?? "");
  const shares = chosen.map((person) => ({
    userId: person.userId,
    name: person.name,
    amount: shareOf(person.userId),
  }));
  const others = shares.filter((share) => share.userId !== viewerId);
  const assigned = shares.reduce((sum, share) => sum + (share.amount ?? 0), 0);
  const othersTotal = others.reduce((sum, share) => sum + (share.amount ?? 0), 0);

  let problem: string | null = null;
  if (others.length === 0) {
    problem = "Tick at least one other person.";
  } else if (totalAmount !== null) {
    if (shares.some((share) => share.amount === null)) {
      problem =
        mode === "equal"
          ? "The total is too small to split that many ways."
          : "Enter an amount for everyone in the split.";
    } else if (assigned !== totalAmount) {
      const left = totalAmount - assigned;
      problem =
        left > 0
          ? `${money(left)} left to split.`
          : `That's ${money(-left)} more than the total.`;
    }
  }
  const ready = totalAmount !== null && problem === null;

  function changeMode(next: SplitMode) {
    if (next === "custom" && mode === "equal") {
      // Start from the equal split, so small tweaks are easy.
      setCustom(
        Object.fromEntries(
          chosen.map((person) => {
            const share = equal.get(person.userId);
            return [person.userId, share ? formatAmount(share) : ""];
          }),
        ),
      );
    }
    setMode(next);
    setFormError(null);
  }

  function toggle(userId: string, checked: boolean) {
    setIncluded((current) => {
      const next = new Set(current);
      if (checked) {
        next.add(userId);
      } else {
        next.delete(userId);
      }
      return next;
    });
    setFormError(null);
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || totalAmount === null) {
      setFormError(problem ?? "Enter the total you paid.");
      return;
    }
    setPending(true);
    setFormError(null);
    try {
      await createBill({
        groupId: group._id,
        total: totalAmount,
        note: note.trim() || undefined,
        shares: shares.map((share) => ({
          userId: share.userId,
          amount: share.amount!,
        })),
      });
      toast.add({
        title:
          others.length === 1
            ? `Request sent to ${firstName(others[0].name)}`
            : `Requests sent to ${others.length} people`,
        description: "Each share counts once that person approves it.",
        type: "success",
      });
      onDone();
    } catch (error) {
      setFormError(errorMessage(error));
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <FieldGroup className="gap-5">
        <Field>
          <FieldLabel htmlFor="bill-note">What was it?</FieldLabel>
          <Input
            id="bill-note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Dinner at Navat"
            maxLength={140}
            autoComplete="off"
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="bill-total">Total you paid</FieldLabel>
          <AmountInput
            id="bill-total"
            value={total}
            onChange={(event) => {
              setTotal(event.target.value);
              setFormError(null);
            }}
            inputMode="decimal"
            autoComplete="off"
            placeholder="0"
            required
          />
        </Field>

        <FieldSet>
          <div className="flex items-center justify-between gap-3">
            <FieldLegend variant="label" className="mb-0">
              Who was in?
            </FieldLegend>
            <ToggleGroup
              value={[mode]}
              onValueChange={(value) => value[0] && changeMode(value[0] as SplitMode)}
              variant="outline"
              size="sm"
              spacing={0}
              aria-label="How to split"
            >
              <ToggleGroupItem value="equal">Equally</ToggleGroupItem>
              <ToggleGroupItem value="custom">Custom</ToggleGroupItem>
            </ToggleGroup>
          </div>
          <div className="flex max-h-72 flex-col divide-y overflow-y-auto rounded-lg border">
            {people.map((person) => {
              const isIn = included.has(person.userId);
              const label = person.userId === viewerId ? "You" : firstName(person.name);
              const share = isIn ? shareOf(person.userId) : null;
              return (
                <Field
                  key={person.userId}
                  orientation="horizontal"
                  className="gap-3 px-3 py-2"
                >
                  <Checkbox
                    id={`split-${person.userId}`}
                    checked={isIn}
                    onCheckedChange={(checked) => toggle(person.userId, checked)}
                  />
                  <FieldLabel
                    htmlFor={`split-${person.userId}`}
                    className="min-w-0 flex-1 gap-2 font-normal"
                  >
                    <MemberAvatar name={person.name} image={person.image} size="sm" />
                    <span className="truncate">{label}</span>
                  </FieldLabel>
                  {!isIn ? (
                    <span className="text-sm text-muted-foreground">Not in</span>
                  ) : mode === "equal" ? (
                    <span className="font-display text-sm font-medium">
                      {share ? money(share) : "–"}
                    </span>
                  ) : (
                    <Input
                      value={custom[person.userId] ?? ""}
                      onChange={(event) => {
                        const value = event.target.value;
                        setCustom((current) => ({ ...current, [person.userId]: value }));
                        setFormError(null);
                      }}
                      onFocus={(event) => event.currentTarget.select()}
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="0"
                      aria-label={`${label}${person.userId === viewerId ? "r" : "'s"} share`}
                      className="h-8 w-28 text-right font-display"
                    />
                  )}
                </Field>
              );
            })}
          </div>
          {totalAmount !== null && problem ? (
            <FieldError>{problem}</FieldError>
          ) : (
            <FieldDescription>
              {ready
                ? `${others.length === 1 ? firstName(others[0].name) : `${others.length} people`} will owe you ${money(othersTotal)} in total.`
                : others.length === 0
                  ? "Tick at least one other person."
                  : "Enter the total to see each share."}
            </FieldDescription>
          )}
        </FieldSet>
      </FieldGroup>

      {formError ? (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      ) : null}

      <DialogFooter>
        <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
        <Button type="submit" disabled={pending || !ready}>
          {pending ? <Spinner data-icon="inline-start" /> : null}
          {others.length > 1 ? `Send ${others.length} requests` : "Send request"}
        </Button>
      </DialogFooter>
    </form>
  );
}
