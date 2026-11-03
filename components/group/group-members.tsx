"use client";

import { useMutation } from "convex/react";
import { LogOutIcon, MoreHorizontalIcon, UserMinusIcon } from "lucide-react";
import { useState } from "react";
import { MemberAvatar } from "@/components/member-avatar";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { api } from "@/convex/_generated/api";
import { errorMessage } from "@/lib/errors";
import type { Debt, Group, Member } from "./types";

const joinedDate = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeStyle: "short",
});

export function GroupMembers({
  group,
  debts,
  onLeave,
}: {
  group: Group;
  debts: Debt[];
  onLeave: () => void;
}) {
  const [removing, setRemoving] = useState<Member | null>(null);
  const isAdmin = group.adminId === group.viewerId;
  const openFor = new Set(
    debts
      .filter((debt) => debt.status === "pending" || debt.status === "active")
      .flatMap((debt) => [debt.lenderId, debt.borrowerId]),
  );

  return (
    <>
      <Separator />
      <section aria-labelledby="group-members-heading" className="flex flex-col gap-2">
        <h3 id="group-members-heading" className="font-medium">
          Members ({group.members.length})
        </h3>
        <ul className="flex max-h-64 flex-col divide-y overflow-y-auto">
          {group.members.map((member) => {
            const you = member.userId === group.viewerId;
            const blocked = openFor.has(member.userId);
            return (
              <li key={member.userId} className="flex items-center gap-3 py-3">
                <MemberAvatar name={member.name} image={member.image} />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="break-words font-medium">
                    {member.name}
                    {you ? <span className="text-muted-foreground"> (you)</span> : null}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Joined {joinedDate.format(member.joinedAt)}
                  </p>
                </div>
                {member.userId === group.adminId ? <Badge variant="secondary">Admin</Badge> : null}
                {isAdmin || you ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={<Button type="button" variant="ghost" size="icon" />}
                      aria-label={`Options for ${member.name}${you ? " (you)" : ""}`}
                    >
                      <MoreHorizontalIcon />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56">
                      <DropdownMenuGroup>
                        {you ? (
                          <DropdownMenuItem variant="destructive" onClick={onLeave}>
                            <LogOutIcon />
                            Leave group
                          </DropdownMenuItem>
                        ) : (
                          <DropdownMenuItem
                            variant="destructive"
                            disabled={blocked}
                            onClick={() => setRemoving(member)}
                          >
                            <UserMinusIcon />
                            Remove from group
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuGroup>
                      {!you && blocked ? (
                        <p className="px-1.5 py-2 text-xs text-muted-foreground">
                          Resolve their open qaryz first.
                        </p>
                      ) : null}
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>
      {removing ? (
        <RemoveMemberDialog
          key={removing.userId}
          group={group}
          member={removing}
          blocked={openFor.has(removing.userId)}
          onClose={() => setRemoving(null)}
        />
      ) : null}
    </>
  );
}

function RemoveMemberDialog({
  group,
  member,
  blocked,
  onClose,
}: {
  group: Group;
  member: Member;
  blocked: boolean;
  onClose: () => void;
}) {
  const removeMember = useMutation(api.groups.removeMember);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setPending(true);
    setError(null);
    try {
      await removeMember({ groupId: group._id, memberId: member.userId });
      toast.add({ title: `${member.name} removed from group`, type: "success" });
      onClose();
    } catch (caught) {
      setError(errorMessage(caught));
      setPending(false);
    }
  }

  return (
    <AlertDialog open onOpenChange={(next) => !next && !pending && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove {member.name} from the group?</AlertDialogTitle>
          <AlertDialogDescription>
            They&apos;ll lose access to {group.name}. Existing history stays.
            They can join again through an invite link.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {blocked || error ? (
          <p role="alert" className="text-sm text-destructive">
            {blocked ? "Resolve their open qaryz first." : error}
          </p>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Keep member</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={pending || blocked || group.adminId !== group.viewerId}
            onClick={confirm}
          >
            {pending ? <Spinner data-icon="inline-start" /> : null}
            Remove from group
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
