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
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { api } from "@/convex/_generated/api";
import { errorMessage } from "@/lib/errors";
import { formatAmount, parseAmount } from "@/lib/money";
import { firstName } from "@/lib/names";
import type { Group } from "./types";

export function AddDebtDialog({
  group,
  open,
  onOpenChange,
  initialBorrowerId,
}: {
  group: Group;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialBorrowerId: string | null;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add a qaryz</DialogTitle>
          <DialogDescription>
            They get a request to approve. It counts towards your balance once
            they do.
          </DialogDescription>
        </DialogHeader>
        {/* Mounted only while open, so every open starts with a fresh form. */}
        <AddDebtForm
          group={group}
          initialBorrowerId={initialBorrowerId}
          onDone={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function AddDebtForm({
  group,
  initialBorrowerId,
  onDone,
}: {
  group: Group;
  initialBorrowerId: string | null;
  onDone: () => void;
}) {
  const createDebt = useMutation(api.debts.create);
  const others = group.members.filter(
    (member) => member.userId !== group.viewerId,
  );
  const [borrowerId, setBorrowerId] = useState<string | null>(
    initialBorrowerId ?? (others.length === 1 ? others[0].userId : null),
  );
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [amountError, setAmountError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const parsed = parseAmount(amount);
  const borrower = others.find((member) => member.userId === borrowerId);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!borrower) {
      setFormError("Choose who owes you.");
      return;
    }
    if (parsed === null) {
      setAmountError("Enter an amount like 4500 or 12.50.");
      return;
    }
    setPending(true);
    setFormError(null);
    try {
      await createDebt({
        groupId: group._id,
        borrowerId: borrower.userId,
        amount: parsed,
        note: note.trim() || undefined,
      });
      toast.add({
        title: `Request sent to ${firstName(borrower.name)}`,
        description: `${formatAmount(parsed)} counts once they approve it.`,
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
        <FieldSet>
          <FieldLegend variant="label">Who owes you?</FieldLegend>
          <RadioGroup
            value={borrowerId}
            onValueChange={(value) => {
              setBorrowerId(value as string);
              setFormError(null);
            }}
            className="grid max-h-60 grid-cols-2 gap-2 overflow-y-auto p-0.5"
          >
            {others.map((member) => (
              <FieldLabel key={member.userId} htmlFor={`borrower-${member.userId}`}>
                <Field orientation="horizontal" className="gap-2.5">
                  <MemberAvatar name={member.name} image={member.image} size="sm" />
                  <FieldTitle className="min-w-0 flex-1">
                    <span className="truncate">{firstName(member.name)}</span>
                  </FieldTitle>
                  <RadioGroupItem
                    value={member.userId}
                    id={`borrower-${member.userId}`}
                    aria-label={member.name}
                  />
                </Field>
              </FieldLabel>
            ))}
          </RadioGroup>
        </FieldSet>

        <Field data-invalid={amountError ? true : undefined}>
          <FieldLabel htmlFor="debt-amount">How much?</FieldLabel>
          <Input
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
            className="h-12 font-display text-2xl md:text-2xl"
            required
          />
          {amountError ? (
            <FieldError>{amountError}</FieldError>
          ) : (
            <FieldDescription>
              No currency. Use whatever your group agreed on.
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
        <Button type="submit" disabled={pending || !borrower || !amount.trim()}>
          {pending ? <Spinner data-icon="inline-start" /> : null}
          Send request
        </Button>
      </DialogFooter>
    </form>
  );
}
