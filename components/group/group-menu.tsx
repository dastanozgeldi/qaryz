"use client";

import { useMutation } from "convex/react";
import {
  LinkIcon,
  LogOutIcon,
  MoreHorizontalIcon,
  RotateCcwIcon,
  Settings2Icon,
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
import type { Debt, Group } from "./types";

type Open = "settings" | "reset" | "leave" | null;

export function GroupMenu({
  group,
  debts,
  onInvite,
}: {
  group: Group;
  debts: Debt[];
  onInvite: () => void;
}) {
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="outline" size="icon" />}
          aria-label="Group options"
        >
          <MoreHorizontalIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuGroup>
            <DropdownMenuItem onClick={onInvite}>
              <LinkIcon />
              Invite people
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setOpen("settings")}>
              <Settings2Icon />
              Group settings
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setOpen("reset")}>
              <RotateCcwIcon />
              Reset invite link
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem variant="destructive" onClick={() => setOpen("leave")}>
              <LogOutIcon />
              Leave group
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <SettingsDialog
        group={group}
        debts={debts}
        open={open === "settings"}
        onClose={close}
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
}: {
  group: Group;
  debts: Debt[];
  open: boolean;
  onClose: () => void;
}) {
  const admin = group.members.find((member) => member.userId === group.adminId);
  const isAdmin = group.adminId === group.viewerId;

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Group settings</DialogTitle>
          {isAdmin ? null : (
            <DialogDescription>
              Only {admin ? firstName(admin.name) : "the admin"} can change
              these, as the one who&apos;s been in the group longest.
            </DialogDescription>
          )}
        </DialogHeader>
        <SettingsForm group={group} debts={debts} isAdmin={isAdmin} onDone={onClose} />
      </DialogContent>
    </Dialog>
  );
}

function SettingsForm({
  group,
  debts,
  isAdmin,
  onDone,
}: {
  group: Group;
  debts: Debt[];
  isAdmin: boolean;
  onDone: () => void;
}) {
  const update = useMutation(api.groups.update);
  const [name, setName] = useState(group.name);
  const [currency, setCurrency] = useState(group.currency ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // Once set, the currency stays put while anything is open, or amounts
  // people already agreed on would change meaning.
  const locked =
    group.currency !== null &&
    debts.some((debt) => debt.status === "pending" || debt.status === "active");
  const picked = findCurrency(currency);
  const currencyChanged = currency !== (group.currency ?? "");
  const changed = name.trim() !== group.name || currencyChanged;

  let currencyHint: string | null = null;
  if (!isAdmin) {
    currencyHint = group.currency ? null : "Not set yet.";
  } else if (currencyChanged && picked && debts.length > 0) {
    currencyHint = `Every amount already here, history included, will show in ${picked.name}.`;
  } else if (locked) {
    currencyHint = "It can only change while no qaryz in the group is open.";
  } else if (group.currency === null) {
    currencyHint = "Once it's set, it can only change while no qaryz is open.";
  } else {
    currencyHint = "Nothing is open right now, so you can change it.";
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    try {
      await update({
        groupId: group._id,
        name,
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

  async function reset() {
    onClose();
    try {
      await resetInviteCode({ groupId: group._id });
      toast.add({
        title: "Invite link reset",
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
          <AlertDialogTitle>Reset the invite link?</AlertDialogTitle>
          <AlertDialogDescription>
            The current link stops working. Everyone already in the group
            stays.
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

  async function confirm() {
    onClose();
    try {
      await leave({ groupId: group._id });
      toast.add({ title: `You left ${group.name}`, type: "success" });
      router.replace("/app");
    } catch (error) {
      toast.add({ title: errorMessage(error), type: "error" });
    }
  }

  const alone = group.members.length === 1;

  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onClose()}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>Leave {group.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            {alone
              ? "You're the only one here, so the group and its history will be deleted."
              : "You'll need a new invite link to come back. You can only leave once your qaryz here are settled."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Stay</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={confirm}>
            Leave group
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
