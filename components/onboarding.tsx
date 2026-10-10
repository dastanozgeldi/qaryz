"use client";

import { useMutation } from "convex/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { api } from "@/convex/_generated/api";
import { errorMessage } from "@/lib/errors";
import { parseInviteCode } from "@/lib/invite";

export function Onboarding({ firstTime = false }: { firstTime?: boolean }) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-8 py-4 sm:py-10">
      <div className="flex flex-col gap-3">
        <h1 className="font-heading text-2xl font-semibold tracking-tight text-balance">
          {firstTime ? "Start with a group" : "Add a group"}
        </h1>
        <p className="text-pretty text-muted-foreground">
          A group is the people you lend money to and borrow from: flatmates,
          your course, the team after work. Make one and share the link, or
          join one a friend already made.
        </p>
      </div>
      <div className="flex flex-col gap-6 rounded-xl border bg-card p-5 shadow-xs sm:p-6">
        <CreateGroupForm />
        <FieldSeparator className="*:data-[slot=field-separator-content]:bg-card">
          or
        </FieldSeparator>
        <JoinGroupForm />
      </div>
    </div>
  );
}

function CreateGroupForm() {
  const createGroup = useMutation(api.groups.create);
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const groupId = await createGroup({ name });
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
          <FieldLabel htmlFor="group-name">Create a group</FieldLabel>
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
        <Button type="submit" size="lg" disabled={pending || !name.trim()}>
          {pending ? <Spinner data-icon="inline-start" /> : null}
          Create group
        </Button>
      </FieldGroup>
    </form>
  );
}

function JoinGroupForm() {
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
          <FieldLabel htmlFor="invite-link">Join with an invite link</FieldLabel>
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
