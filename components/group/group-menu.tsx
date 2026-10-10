"use client";

import { useMutation } from "convex/react";
import {
  LinkIcon,
  LogOutIcon,
  MoreHorizontalIcon,
  PencilIcon,
  RotateCcwIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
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
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { api } from "@/convex/_generated/api";
import { errorMessage } from "@/lib/errors";
import type { Group } from "./types";

type Open = "rename" | "reset" | "leave" | null;

export function GroupMenu({
  group,
  onInvite,
}: {
  group: Group;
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
            <DropdownMenuItem onClick={() => setOpen("rename")}>
              <PencilIcon />
              Rename group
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

      <RenameDialog group={group} open={open === "rename"} onClose={close} />
      <ResetInviteDialog group={group} open={open === "reset"} onClose={close} />
      <LeaveDialog group={group} open={open === "leave"} onClose={close} />
    </>
  );
}

function RenameDialog({
  group,
  open,
  onClose,
}: {
  group: Group;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rename group</DialogTitle>
        </DialogHeader>
        <RenameForm group={group} onDone={onClose} />
      </DialogContent>
    </Dialog>
  );
}

function RenameForm({ group, onDone }: { group: Group; onDone: () => void }) {
  const rename = useMutation(api.groups.rename);
  const [name, setName] = useState(group.name);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    try {
      await rename({ groupId: group._id, name });
      toast.add({ title: "Group renamed", type: "success" });
      onDone();
    } catch (caught) {
      setError(errorMessage(caught));
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <Field data-invalid={error ? true : undefined}>
        <FieldLabel htmlFor="rename-group">Name</FieldLabel>
        <Input
          id="rename-group"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            setError(null);
          }}
          maxLength={48}
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          autoFocus
        />
        {error ? <FieldError>{error}</FieldError> : null}
      </Field>
      <DialogFooter>
        <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
        <Button type="submit" disabled={pending || !name.trim() || name.trim() === group.name}>
          {pending ? <Spinner data-icon="inline-start" /> : null}
          Save name
        </Button>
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
