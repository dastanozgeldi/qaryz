"use client";

import { useMutation, useQuery } from "convex/react";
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
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { api } from "@/convex/_generated/api";
import { errorMessage } from "@/lib/errors";

/**
 * Shows the name step instead of the page until the person has picked the
 * name their groups see. Google's is only a first guess.
 */
export function NameGate({ children }: { children: React.ReactNode }) {
  const user = useQuery(api.auth.currentUser);
  if (user && !user.nameSet) {
    return <NameStep current={user.name} />;
  }
  return children;
}

function useNameForm(current: string, onSaved: () => void) {
  const setNameMutation = useMutation(api.profiles.setName);
  const [name, setName] = useState(current);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      await setNameMutation({ name });
      onSaved();
    } catch (caught) {
      setError(errorMessage(caught));
      setPending(false);
    }
  }

  return {
    name,
    error,
    pending,
    onSubmit,
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      setName(event.target.value);
      setError(null);
    },
  };
}

function NameField({
  form,
  description,
  autoFocus,
}: {
  form: ReturnType<typeof useNameForm>;
  description: string;
  autoFocus?: boolean;
}) {
  return (
    <Field data-invalid={form.error ? true : undefined}>
      <FieldLabel htmlFor="your-name">Your name</FieldLabel>
      <Input
        id="your-name"
        value={form.name}
        onChange={form.onChange}
        maxLength={40}
        autoComplete="name"
        autoFocus={autoFocus}
        aria-invalid={form.error ? true : undefined}
        required
      />
      {form.error ? (
        <FieldError>{form.error}</FieldError>
      ) : (
        <FieldDescription>{description}</FieldDescription>
      )}
    </Field>
  );
}

function NameStep({ current }: { current: string }) {
  // Nothing to do once it's saved: `currentUser` updates and the gate opens.
  const form = useNameForm(current, () => {});

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-8 py-4 sm:py-10">
      <div className="flex flex-col gap-3">
        <h1 className="font-heading text-2xl font-semibold tracking-tight text-balance">
          What do your friends call you?
        </h1>
        <p className="text-pretty text-muted-foreground">
          Everyone in your groups sees this name next to each qaryz, so pick
          one they&apos;ll know is you. We started with the one on your Google
          account.
        </p>
      </div>
      <form
        onSubmit={form.onSubmit}
        className="flex flex-col gap-4 rounded-xl border bg-card p-5 shadow-xs sm:p-6"
      >
        <NameField
          form={form}
          description="You can change it later from the account menu."
          autoFocus
        />
        <Button type="submit" size="lg" disabled={form.pending || !form.name.trim()}>
          {form.pending ? <Spinner data-icon="inline-start" /> : null}
          Continue
        </Button>
      </form>
    </div>
  );
}

export function NameDialog({
  current,
  open,
  onClose,
}: {
  current: string;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change your name</DialogTitle>
          <DialogDescription>
            It changes in every group you&apos;re in, history included.
          </DialogDescription>
        </DialogHeader>
        <NameDialogForm current={current} onDone={onClose} />
      </DialogContent>
    </Dialog>
  );
}

function NameDialogForm({ current, onDone }: { current: string; onDone: () => void }) {
  const form = useNameForm(current, () => {
    toast.add({ title: "Name saved", type: "success" });
    onDone();
  });
  const changed = form.name.trim().replace(/\s+/g, " ") !== current;

  return (
    <form onSubmit={form.onSubmit} className="flex flex-col gap-4">
      <NameField form={form} description="Pick one your groups will know is you." />
      <DialogFooter>
        <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
        <Button type="submit" disabled={form.pending || !form.name.trim() || !changed}>
          {form.pending ? <Spinner data-icon="inline-start" /> : null}
          Save
        </Button>
      </DialogFooter>
    </form>
  );
}
