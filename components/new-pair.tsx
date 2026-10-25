"use client";

import { useMutation } from "convex/react";
import { useState } from "react";
import { CurrencySelect } from "@/components/currency-select";
import { AmountInput } from "@/components/group/amount-input";
import { pairInviteText, ShareLink } from "@/components/group/invite";
import type { Draft } from "@/components/group/types";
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
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/convex/_generated/api";
import { CurrencyProvider } from "@/hooks/use-currency";
import { errorMessage } from "@/lib/errors";
import { inviteUrl } from "@/lib/invite";
import { formatMoney, parseAmount } from "@/lib/money";
import { firstName } from "@/lib/names";
import { cn } from "@/lib/utils";

type Direction = "theyOwe" | "iOwe";

type Started = {
  inviteCode: string;
  name: string;
  currency: string | null;
  draft: Draft;
};

/**
 * Starting a one-on-one: write down the first qaryz, then send the person
 * the link. They join by opening it, and the qaryz comes with them.
 */
export function NewPairDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
        {/* Mounted only while open, so every open starts with a fresh form. */}
        <NewPair onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function NewPair({ onDone }: { onDone: () => void }) {
  const [started, setStarted] = useState<Started | null>(null);
  return started ? (
    <SendLink started={started} onDone={onDone} />
  ) : (
    <NewPairForm onStarted={setStarted} />
  );
}

const descriptions: Record<Direction, string> = {
  theyOwe:
    "You'll get a link to send them. It counts once they open it and approve.",
  iOwe: "You'll get a link to send them. It counts as soon as they open it, since you're the one who owes.",
};

function NewPairForm({ onStarted }: { onStarted: (started: Started) => void }) {
  const createPair = useMutation(api.groups.createPair);
  const [direction, setDirection] = useState<Direction>("theyOwe");
  const [name, setName] = useState("");
  // A code from the list, "none" for one that isn't in it, or "" until they
  // pick. No default, same as for a group.
  const [currency, setCurrency] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [amountError, setAmountError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const iOwe = direction === "iOwe";
  const code = currency && currency !== "none" ? currency : null;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = parseAmount(amount);
    if (parsed === null) {
      setAmountError("Enter an amount like 4500 or 12.50.");
      return;
    }
    setPending(true);
    setFormError(null);
    const draft: Draft = {
      recordedBy: iOwe ? "borrower" : "lender",
      amount: parsed,
      note: note.trim() || undefined,
    };
    try {
      const { inviteCode } = await createPair({
        ...draft,
        name,
        currency: code ?? undefined,
      });
      onStarted({ inviteCode, name: name.trim(), currency: code, draft });
    } catch (error) {
      setFormError(errorMessage(error));
      setPending(false);
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>With one person</DialogTitle>
        <DialogDescription>{descriptions[direction]}</DialogDescription>
      </DialogHeader>
      <Tabs value={direction} onValueChange={(value) => setDirection(value as Direction)}>
        <TabsList className="w-full">
          <TabsTrigger value="theyOwe">They owe me</TabsTrigger>
          <TabsTrigger value="iOwe">I owe them</TabsTrigger>
        </TabsList>
        <TabsContent value={direction} className="pt-3">
          <form onSubmit={onSubmit} className="flex flex-col gap-4">
            <FieldGroup className="gap-5">
              <Field>
                <FieldLabel htmlFor="pair-name">
                  {iOwe ? "Who do you owe?" : "Who owes you?"}
                </FieldLabel>
                <Input
                  id="pair-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Their name"
                  maxLength={40}
                  autoComplete="off"
                  required
                />
                <FieldDescription>
                  Only you see this. Once they open the link, the name they
                  picked shows instead.
                </FieldDescription>
              </Field>

              <Field>
                <FieldLabel htmlFor="pair-currency">Currency</FieldLabel>
                <CurrencySelect
                  id="pair-currency"
                  value={currency}
                  onChange={(event) => setCurrency(event.target.value)}
                  placeholder="Pick a currency"
                  required
                >
                  <NativeSelectOption value="none">Not in the list</NativeSelectOption>
                </CurrencySelect>
              </Field>

              <Field data-invalid={amountError ? true : undefined}>
                <FieldLabel htmlFor="pair-amount">How much?</FieldLabel>
                <CurrencyProvider currency={code}>
                  <AmountInput
                    id="pair-amount"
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
                </CurrencyProvider>
                {amountError ? <FieldError>{amountError}</FieldError> : null}
              </Field>

              <Field>
                <FieldLabel htmlFor="pair-note">What was it for?</FieldLabel>
                <Textarea
                  id="pair-note"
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
              <Button
                type="submit"
                disabled={pending || !name.trim() || !currency || !amount.trim()}
              >
                {pending ? <Spinner data-icon="inline-start" /> : null}
                Get the link
              </Button>
            </DialogFooter>
          </form>
        </TabsContent>
      </Tabs>
    </>
  );
}

function SendLink({ started, onDone }: { started: Started; onDone: () => void }) {
  const { draft, currency } = started;
  const name = firstName(started.name);
  const theyOwe = draft.recordedBy === "lender";

  return (
    <>
      <DialogHeader>
        <DialogTitle>Send {name} the link</DialogTitle>
        <DialogDescription>
          {theyOwe
            ? `It counts once ${name} opens the link and approves it.`
            : `It counts as soon as ${name} opens the link.`}{" "}
          It works once, for whoever opens it first.
        </DialogDescription>
      </DialogHeader>
      <DraftSummary name={name} draft={draft} currency={currency} />
      <ShareLink
        url={inviteUrl(started.inviteCode)}
        title="qaryz"
        text={pairInviteText(draft, currency)}
      />
      <DialogFooter>
        <Button onClick={onDone}>Done</Button>
      </DialogFooter>
    </>
  );
}

/** The qaryz a one-on-one's link carries, from its maker's side. */
export function DraftSummary({
  name,
  draft,
  currency,
}: {
  name: string;
  draft: Draft;
  currency: string | null;
}) {
  const theyOwe = draft.recordedBy === "lender";
  return (
    <div className="flex flex-col gap-0.5 rounded-xl border bg-muted/40 p-4">
      <p className="text-sm text-muted-foreground">
        {theyOwe ? `${name} owes you` : `You owe ${name}`}
      </p>
      <p
        className={cn(
          "font-display text-3xl font-semibold",
          theyOwe ? "text-owed" : "text-owe",
        )}
      >
        {formatMoney(draft.amount, currency)}
      </p>
      {draft.note ? <p className="text-sm">{draft.note}</p> : null}
    </div>
  );
}
