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
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { api } from "@/convex/_generated/api";
import { remaining } from "@/convex/amounts";
import { CurrencyProvider, useMoney } from "@/hooks/use-currency";
import { errorMessage } from "@/lib/errors";
import { formatAmount, parseAmount } from "@/lib/money";
import { AmountInput } from "./amount-input";
import type { Debt } from "./types";

/** Who's recording the payment, and the other person's first name. */
export type PaymentTarget = {
  debt: Debt;
  role: "lender" | "borrower";
  counterpart: string;
};

export function PaymentDialog({
  target,
  onClose,
}: {
  target: PaymentTarget | null;
  onClose: () => void;
}) {
  // Keep the last target while the dialog animates closed.
  const [shown, setShown] = useState(target);
  if (target !== null && target !== shown) {
    setShown(target);
  }
  const role = shown?.role;
  const name = shown?.counterpart ?? "";

  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {role === "borrower"
              ? "How much did you pay back?"
              : `How much did ${name} pay back?`}
          </DialogTitle>
          <DialogDescription>
            {role === "borrower"
              ? `${name} confirms it, then it comes off what you owe.`
              : `It comes off what ${name} owes you right away.`}
          </DialogDescription>
        </DialogHeader>
        {shown ? (
          <CurrencyProvider currency={shown.debt.currency}>
            <PaymentForm key={shown.debt._id} target={shown} onDone={onClose} />
          </CurrencyProvider>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function PaymentForm({
  target,
  onDone,
}: {
  target: PaymentTarget;
  onDone: () => void;
}) {
  const record = useMutation(api.repayments.record);
  const money = useMoney();
  const { debt, role, counterpart } = target;
  const left = remaining(debt);
  // A payment the borrower recorded that the lender hasn't answered yet. The
  // lender can't record past it, or the same money could count twice.
  const waiting =
    role === "lender"
      ? (debt.repayments.find((repayment) => repayment.status === "pending")
          ?.amount ?? 0)
      : 0;
  const max = left - waiting;

  const [value, setValue] = useState(formatAmount(max));
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const parsed = parseAmount(value);
  const over = parsed !== null && parsed > max;

  let hint: string;
  if (parsed === null || over) {
    hint = `Up to ${money(max)}.`;
  } else if (parsed === left) {
    hint = "That pays it off.";
  } else if (parsed === max && waiting > 0) {
    hint = `With the ${money(waiting)} waiting for you to confirm, that pays it off.`;
  } else {
    const still = money(left - parsed);
    hint =
      role === "borrower"
        ? `You'll still owe ${still}.`
        : `${counterpart} will still owe ${still}.`;
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (parsed === null) {
      setError("Enter an amount like 2000 or 12.50.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      const { paidOff } = await record({ debtId: debt._id, amount: parsed });
      toast.add({
        title:
          role === "borrower"
            ? `Sent to ${counterpart} to confirm`
            : paidOff
              ? "Paid off"
              : `Marked ${money(parsed)} as paid back`,
        type: "success",
      });
      onDone();
    } catch (caught) {
      setError(errorMessage(caught));
      setPending(false);
    }
  }

  const invalid = error !== null || over;

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {waiting > 0 ? (
        <p className="text-sm text-muted-foreground">
          {counterpart} also says {money(waiting)} is paid back. Answer
          that one from the list.
        </p>
      ) : null}
      <Field data-invalid={invalid ? true : undefined}>
        <FieldLabel htmlFor="payment-amount">Amount</FieldLabel>
        <AmountInput
          id="payment-amount"
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setError(null);
          }}
          onFocus={(event) => event.currentTarget.select()}
          inputMode="decimal"
          autoComplete="off"
          aria-invalid={invalid ? true : undefined}
          autoFocus
          required
        />
        {error ? (
          <FieldError>{error}</FieldError>
        ) : over ? (
          <FieldError>You can mark up to {money(max)}.</FieldError>
        ) : (
          <FieldDescription>{hint}</FieldDescription>
        )}
      </Field>
      <DialogFooter>
        <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
        <Button type="submit" disabled={pending || parsed === null || over}>
          {pending ? <Spinner data-icon="inline-start" /> : null}
          {role === "borrower" ? `Ask ${counterpart} to confirm` : "Mark as paid"}
        </Button>
      </DialogFooter>
    </form>
  );
}
