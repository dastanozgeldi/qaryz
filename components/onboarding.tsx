"use client";

import { useMutation } from "convex/react";
import { UserIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CurrencySelect } from "@/components/currency-select";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { api } from "@/convex/_generated/api";
import { errorMessage } from "@/lib/errors";
import { parseInviteCode } from "@/lib/invite";

/**
 * What someone sees before they have any qaryz: the ways to start. The
 * one-on-one dialog belongs to the page (`NewDialogs`), since starting one
 * replaces this with the list.
 */
export function Onboarding({ onNewPair }: { onNewPair: () => void }) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-8 py-4 sm:py-10">
      <div className="flex flex-col gap-3">
        <h1 className="font-heading text-2xl font-semibold tracking-tight text-balance">
          Start your notebook
        </h1>
        <p className="text-pretty text-muted-foreground">
          Write down what a friend owes you and send them the link. Or make a
          group for the people you lend to and borrow from: flatmates, your
          course, the team after work.
        </p>
      </div>
      <div className="flex flex-col gap-6 rounded-xl border bg-card p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium">Just one person</p>
            <p className="text-sm text-pretty text-muted-foreground">
              Write down what they owe you, or what you owe them, and send
              them the link.
            </p>
          </div>
          <Button size="lg" variant="secondary" onClick={onNewPair}>
            <UserIcon data-icon="inline-start" />
            Write it down
          </Button>
        </div>
        <Or />
        <CreateGroupForm />
        <Or />
        <JoinGroupForm />
      </div>
    </div>
  );
}

function Or() {
  return (
    <FieldSeparator className="*:data-[slot=field-separator-content]:bg-card">
      or
    </FieldSeparator>
  );
}

export function NewGroupDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New group</DialogTitle>
          <DialogDescription>
            For the people you lend to and borrow from. You&apos;ll get a
            link to invite them.
          </DialogDescription>
        </DialogHeader>
        <CreateGroupForm label="Name" />
      </DialogContent>
    </Dialog>
  );
}

export function JoinGroupDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Join with a link</DialogTitle>
          <DialogDescription>
            Paste the invite link someone sent you.
          </DialogDescription>
        </DialogHeader>
        <JoinGroupForm label="Invite link" />
      </DialogContent>
    </Dialog>
  );
}

function CreateGroupForm({ label = "Create a group" }: { label?: string }) {
  const createGroup = useMutation(api.groups.create);
  const router = useRouter();
  const [name, setName] = useState("");
  // A code from the list, "none" for a currency that isn't in it, or "" until
  // they pick. There's no default: guessing tenge is how a group abroad ends
  // up typing tenge into a won notebook.
  const [currency, setCurrency] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const groupId = await createGroup({
        name,
        currency: currency === "none" ? undefined : currency,
      });
      router.push(`/g/${groupId}`);
    } catch (caught) {
      setError(errorMessage(caught));
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit}>
      <FieldGroup className="gap-3">
        <Field data-invalid={error ? true : undefined}>
          <FieldLabel htmlFor="group-name">{label}</FieldLabel>
          <Input
            id="group-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Dorm 404, Almaty trip, Design team"
            maxLength={48}
            autoComplete="off"
            aria-invalid={error ? true : undefined}
            required
          />
          {error ? <FieldError>{error}</FieldError> : null}
        </Field>
        <Field>
          <FieldLabel htmlFor="group-currency">Currency</FieldLabel>
          <CurrencySelect
            id="group-currency"
            value={currency}
            onChange={(event) => setCurrency(event.target.value)}
            placeholder="Pick a currency"
            required
          >
            <NativeSelectOption value="none">Not in the list</NativeSelectOption>
          </CurrencySelect>
          <FieldDescription>
            {currency === "none"
              ? "Amounts will show without a sign. You can pick a currency later in the group's settings."
              : "Every amount in the group is counted in it."}
          </FieldDescription>
        </Field>
        <Button type="submit" size="lg" disabled={pending || !name.trim() || !currency}>
          {pending ? <Spinner data-icon="inline-start" /> : null}
          Create group
        </Button>
      </FieldGroup>
    </form>
  );
}

function JoinGroupForm({ label = "Join with an invite link" }: { label?: string }) {
  const joinGroup = useMutation(api.groups.join);
  const router = useRouter();
  const [link, setLink] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const inviteCode = parseInviteCode(link);
    if (!inviteCode) {
      setError("That doesn't look like a qaryz invite link.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      const groupId = await joinGroup({ inviteCode });
      router.push(`/g/${groupId}`);
    } catch (caught) {
      setError(errorMessage(caught));
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit}>
      <FieldGroup className="gap-3">
        <Field data-invalid={error ? true : undefined}>
          <FieldLabel htmlFor="invite-link">{label}</FieldLabel>
          <Input
            id="invite-link"
            value={link}
            onChange={(event) => setLink(event.target.value)}
            placeholder="qaryz.com/join/…"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={error ? true : undefined}
            required
          />
          {error ? (
            <FieldError>{error}</FieldError>
          ) : (
            <FieldDescription>
              Opening the link from your group chat works too.
            </FieldDescription>
          )}
        </Field>
        <Button type="submit" size="lg" variant="outline" disabled={pending || !link.trim()}>
          {pending ? <Spinner data-icon="inline-start" /> : null}
          Join group
        </Button>
      </FieldGroup>
    </form>
  );
}
