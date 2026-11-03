"use client";

import { useMutation } from "convex/react";
import {
  LinkIcon,
  LogOutIcon,
  MoreHorizontalIcon,
  RotateCcwIcon,
  Settings2Icon,
  Trash2Icon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CurrencySelect } from "@/components/currency-select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { api } from "@/convex/_generated/api";
import { findCurrency } from "@/convex/currencies";
import { errorMessage } from "@/lib/errors";
import { firstName } from "@/lib/names";
import { GroupMembers } from "./group-members";
import type { Debt, Group } from "./types";

type Open = "settings" | "reset" | "leave" | null;

export function GroupMenu({
  group,
  debts,
  onInvite,
}: {
  group: Group;
  debts: Debt[];
  // Groups only: a one-on-one's link is on its page until it's opened.
  onInvite?: () => void;
}) {
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  const pair = group.kind === "pair";
  // A one-on-one's link only matters until it's opened; after that, all that's
  // left to do with it is leave, or delete it once nobody else is in it.
  const invited = group.draft !== null;
  const deletes = group.members.length === 1;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="outline" size="icon" />}
          aria-label={pair ? "Options" : "Group options"}
        >
          <MoreHorizontalIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuGroup>
            {pair ? null : (
              <DropdownMenuItem onClick={onInvite}>
                <LinkIcon />
                Invite people
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={() => setOpen("settings")}>
              <Settings2Icon />
              {pair ? "Settings" : "Group settings"}
            </DropdownMenuItem>
            {!pair || invited ? (
              <DropdownMenuItem onClick={() => setOpen("reset")}>
                <RotateCcwIcon />
                {pair ? "Reset link" : "Reset invite link"}
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem variant="destructive" onClick={() => setOpen("leave")}>
              {pair && deletes ? <Trash2Icon /> : <LogOutIcon />}
              {pair ? (deletes ? "Delete" : "Leave") : "Leave group"}
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <SettingsDialog
        group={group}
        debts={debts}
        open={open === "settings"}
        onClose={close}
        onLeave={() => setOpen("leave")}
      />
      <ResetInviteDialog group={group} open={open === "reset"} onClose={close} />
      <LeaveDialog group={group} open={open === "leave"} onClose={close} />
    </>
  );
}

function SettingsDialog({
  group,
  debts,
  open,
  onClose,
  onLeave,
}: {
  group: Group;
  debts: Debt[];
  open: boolean;
  onClose: () => void;
  onLeave: () => void;
}) {
  const admin = group.members.find((member) => member.userId === group.adminId);
  const isAdmin = group.adminId === group.viewerId;
  const pair = group.kind === "pair";

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{pair ? "Settings" : "Group settings"}</DialogTitle>
          {isAdmin ? null : (
            <DialogDescription>
              Only {admin ? firstName(admin.name) : "the admin"} can change
              {pair
                ? " this, as the one who started it."
                : " these, as the one who's been in the group longest."}
            </DialogDescription>
          )}
        </DialogHeader>
        <SettingsForm
          group={group}
          debts={debts}
          isAdmin={isAdmin}
          onDone={onClose}
          onLeave={onLeave}
        />
      </DialogContent>
    </Dialog>
  );
}

function SettingsForm({
  group,
  debts,
  isAdmin,
  onDone,
  onLeave,
}: {
  group: Group;
  debts: Debt[];
  isAdmin: boolean;
  onDone: () => void;
  onLeave: () => void;
}) {
  const update = useMutation(api.groups.update);
  // A one-on-one is named after the other person, so there's no name to set.
  const pair = group.kind === "pair";
  const [name, setName] = useState(group.name);
  const [currency, setCurrency] = useState(group.currency ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // The currency stays put while anything is open, or amounts
  // people already agreed on would change meaning.
  const locked =
    group.draft !== null ||
    debts.some((debt) => debt.status === "pending" || debt.status === "active");
  const picked = findCurrency(currency);
  const currencyChanged = currency !== (group.currency ?? "");
  const changed = name.trim() !== group.name || currencyChanged;

  let currencyHint: string | null = null;
  if (!isAdmin) {
    currencyHint = group.currency ? null : "Not set yet.";
  } else if (currencyChanged && picked && debts.length > 0) {
    currencyHint = `New qaryz will use ${picked.name}. Existing history keeps its original currency.`;
  } else if (locked) {
    currencyHint = group.draft
      ? "It can't change while your link is out, or the amount in it would change too."
      : `It can only change while no qaryz ${pair ? "between you" : "in the group"} is open.`;
  } else if (group.currency === null) {
    currencyHint = "It can only change while no qaryz is open.";
  } else {
    currencyHint = "Nothing is open right now, so you can change it.";
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    try {
      await update({
        groupId: group._id,
        name: pair ? undefined : name,
        currency: currency || undefined,
      });
      toast.add({ title: "Settings saved", type: "success" });
      onDone();
    } catch (caught) {
      setError(errorMessage(caught));
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <FieldGroup className="gap-5">
        {pair ? null : (
          <Field data-disabled={isAdmin ? undefined : true}>
            <FieldLabel htmlFor="group-name">Name</FieldLabel>
            <Input
              id="group-name"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setError(null);
              }}
              maxLength={48}
              autoComplete="off"
              disabled={!isAdmin}
            />
          </Field>
        )}
        <Field data-disabled={isAdmin && !locked ? undefined : true}>
          <FieldLabel htmlFor="group-currency">Currency</FieldLabel>
          <CurrencySelect
            id="group-currency"
            value={currency}
            onChange={(event) => {
              setCurrency(event.target.value);
              setError(null);
            }}
            disabled={!isAdmin || locked}
            placeholder={group.currency === null ? "Pick a currency" : undefined}
          />
          {currencyHint ? <FieldDescription>{currencyHint}</FieldDescription> : null}
        </Field>
      </FieldGroup>
      {pair ? null : <GroupMembers group={group} debts={debts} onLeave={onLeave} />}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <DialogFooter>
        {isAdmin ? (
          <>
            <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
            <Button type="submit" disabled={pending || !name.trim() || !changed}>
              {pending ? <Spinner data-icon="inline-start" /> : null}
              Save
            </Button>
          </>
        ) : (
          <DialogClose render={<Button variant="outline" />}>Close</DialogClose>
        )}
      </DialogFooter>
    </form>
  );
}

function ResetInviteDialog({
  group,
  open,
  onClose,
}: {
  group: Group;
  open: boolean;
  onClose: () => void;
}) {
  const resetInviteCode = useMutation(api.groups.resetInviteCode);
  const pair = group.kind === "pair";

  async function reset() {
    onClose();
    try {
      await resetInviteCode({ groupId: group._id });
      toast.add({
        title: pair ? "Link reset" : "Invite link reset",
        description: "The old link no longer works.",
        type: "success",
      });
    } catch (error) {
      toast.add({ title: errorMessage(error), type: "error" });
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onClose()}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>
            {pair ? "Reset the link?" : "Reset the invite link?"}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {pair
              ? "The link you sent stops working, in case it went to the wrong person. You'll get a new one to send."
              : "The current link stops working. Everyone already in the group stays."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep link</AlertDialogCancel>
          <AlertDialogAction onClick={reset}>Reset link</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function LeaveDialog({
  group,
  open,
  onClose,
}: {
  group: Group;
  open: boolean;
  onClose: () => void;
}) {
  const leave = useMutation(api.groups.leave);
  const router = useRouter();
  const alone = group.members.length === 1;
  const pair = group.kind === "pair";
  const name = firstName(group.name);

  let copy: { title: string; description: string; action: string; done: string };
  if (!pair) {
    copy = {
      title: `Leave ${group.name}?`,
      description: alone
        ? "You're the only one here, so the group and its history will be deleted."
        : "You'll need a new invite link to come back. You can only leave once your qaryz here are settled.",
      action: "Leave group",
      done: `You left ${group.name}`,
    };
  } else if (group.draft) {
    copy = {
      title: "Delete this?",
      description: `The link stops working, and ${name} won't see what you wrote down.`,
      action: "Delete",
      done: "Deleted",
    };
  } else if (alone) {
    copy = {
      title: "Delete this?",
      description: "The other person already left, so this and its history will be deleted.",
      action: "Delete",
      done: "Deleted",
    };
  } else {
    copy = {
      title: `Leave your one-on-one with ${name}?`,
      description: `${name} keeps the history. You can only leave once everything between you is settled.`,
      action: "Leave",
      done: `You left your one-on-one with ${name}`,
    };
  }

  async function confirm() {
    onClose();
    try {
      await leave({ groupId: group._id });
      toast.add({ title: copy.done, type: "success" });
      router.replace("/app");
    } catch (error) {
      toast.add({ title: errorMessage(error), type: "error" });
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onClose()}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>{copy.title}</AlertDialogTitle>
          <AlertDialogDescription>{copy.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{pair && alone ? "Keep it" : "Stay"}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={confirm}>
            {copy.action}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
