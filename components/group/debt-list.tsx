"use client";

import { MoreHorizontalIcon } from "lucide-react";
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
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import { useDebtActions, type DebtAction } from "@/hooks/use-debt-actions";
import { formatAmount } from "@/lib/money";
import { firstName } from "@/lib/names";
import { timeAgo } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { Debt, Group, Member } from "./types";

type Actions = ReturnType<typeof useDebtActions>;
type Confirmable = Extract<DebtAction, "cancel" | "settle">;

export function DebtList({ group, debts }: { group: Group; debts: Debt[] }) {
  const actions = useDebtActions();
  const [confirming, setConfirming] = useState<{
    debt: Debt;
    action: Confirmable;
  } | null>(null);
  const membersById = new Map(group.members.map((member) => [member.userId, member]));

  return (
    <>
      <ul className="flex flex-col divide-y">
        {debts.map((debt) => (
          <li key={debt._id}>
            <DebtRow
              debt={debt}
              viewerId={group.viewerId}
              membersById={membersById}
              actions={actions}
              onConfirm={(action) => setConfirming({ debt, action })}
            />
          </li>
        ))}
      </ul>
      <ConfirmDialog
        confirming={confirming}
        membersById={membersById}
        onClose={() => setConfirming(null)}
        onConfirm={(debt, action) => {
          setConfirming(null);
          void actions.run(action, debt._id);
        }}
      />
    </>
  );
}

function nameOf(membersById: Map<string, Member>, userId: string) {
  const member = membersById.get(userId);
  return member ? firstName(member.name) : "Former member";
}

function DebtRow({
  debt,
  viewerId,
  membersById,
  actions,
  onConfirm,
}: {
  debt: Debt;
  viewerId: string;
  membersById: Map<string, Member>;
  actions: Actions;
  onConfirm: (action: Confirmable) => void;
}) {
  const iLent = debt.lenderId === viewerId;
  const iOwe = debt.borrowerId === viewerId;
  const lender = nameOf(membersById, debt.lenderId);
  const borrower = nameOf(membersById, debt.borrowerId);
  const claimed = debt.repaymentClaimedAt !== undefined;
  const closed = debt.status === "settled" || debt.status === "declined";

  // Show the other person's face; for other people's qaryz, the borrower's.
  const face = membersById.get(iOwe ? debt.lenderId : debt.borrowerId);

  const title = iLent
    ? `${borrower} owes you`
    : iOwe
      ? `You owe ${lender}`
      : `${borrower} owes ${lender}`;

  let status: string;
  if (debt.status === "pending") {
    status = iOwe ? "Waiting for your approval" : `Waiting for ${borrower} to approve`;
  } else if (debt.status === "active" && claimed) {
    status = iLent
      ? `${borrower} says it's paid back`
      : `Paid back, waiting for ${lender} to confirm`;
  } else if (debt.status === "active") {
    status = `Approved ${timeAgo(debt.respondedAt ?? debt._creationTime)}`;
  } else if (debt.status === "settled") {
    status = `Paid back ${timeAgo(debt.settledAt ?? debt._creationTime)}`;
  } else {
    status = `Declined by ${iOwe ? "you" : borrower}`;
  }

  const answer =
    debt.status === "pending" && iOwe
      ? ({ no: "decline", noLabel: "Decline", yes: "approve", yesLabel: "Approve" } as const)
      : debt.status === "active" && claimed && iLent
        ? ({ no: "rejectRepayment", noLabel: "Not yet", yes: "settle", yesLabel: "Confirm" } as const)
        : null;

  const menu: { label: string; onClick: () => void }[] = [];
  if (debt.status === "pending" && iLent) {
    menu.push({ label: "Cancel request", onClick: () => onConfirm("cancel") });
  }
  if (debt.status === "active" && iLent && !claimed) {
    menu.push({ label: "Mark as paid back", onClick: () => onConfirm("settle") });
  }
  if (debt.status === "active" && iOwe && !claimed) {
    menu.push({
      label: "I paid this back",
      onClick: () => void actions.run("claimRepayment", debt._id),
    });
  }

  const busy = actions.isBusy(debt._id);

  return (
    <div className={cn("flex gap-3 py-3.5", closed && "opacity-70")}>
      <MemberAvatar
        name={face?.name ?? "?"}
        image={face?.image}
        className="mt-0.5"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-baseline justify-between gap-3">
          <p className="truncate font-medium">{title}</p>
          <span
            className={cn(
              "shrink-0 font-display text-base font-medium",
              iLent && "text-owed",
              iOwe && "text-owe",
              !iLent && !iOwe && "text-muted-foreground",
              closed && "line-through decoration-[1.5px]",
            )}
          >
            {formatAmount(debt.amount)}
          </span>
        </div>
        {debt.note ? (
          <p className="text-sm text-pretty break-words text-foreground/80">
            {debt.note}
          </p>
        ) : null}
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">
            {status}
            {debt.status === "pending"
              ? `, ${timeAgo(debt._creationTime)}`
              : debt.status === "active" && claimed
                ? `, ${timeAgo(debt.repaymentClaimedAt!)}`
                : null}
          </p>
          {menu.length ? (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button variant="ghost" size="icon-xs" />}
                aria-label="More actions"
                disabled={busy}
              >
                {busy ? <Spinner /> : <MoreHorizontalIcon />}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuGroup>
                  {menu.map((item) => (
                    <DropdownMenuItem key={item.label} onClick={item.onClick}>
                      {item.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </div>
        {answer ? (
          <div className="mt-1.5 flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => actions.run(answer.no, debt._id)}
            >
              {actions.isPending(debt._id, answer.no) ? (
                <Spinner data-icon="inline-start" />
              ) : null}
              {answer.noLabel}
            </Button>
            <Button
              size="sm"
              disabled={busy}
              onClick={() => actions.run(answer.yes, debt._id)}
            >
              {actions.isPending(debt._id, answer.yes) ? (
                <Spinner data-icon="inline-start" />
              ) : null}
              {answer.yesLabel}
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function ConfirmDialog({
  confirming,
  membersById,
  onClose,
  onConfirm,
}: {
  confirming: { debt: Debt; action: Confirmable } | null;
  membersById: Map<string, Member>;
  onClose: () => void;
  onConfirm: (debt: Debt, action: Confirmable) => void;
}) {
  // Keep showing the last request while the dialog animates closed.
  const [shown, setShown] = useState(confirming);
  if (confirming !== null && confirming !== shown) {
    setShown(confirming);
  }
  const debt = shown?.debt;
  const borrower = debt ? nameOf(membersById, debt.borrowerId) : "";
  const amount = debt ? formatAmount(debt.amount) : "";
  const copy =
    shown?.action === "cancel"
      ? {
          title: "Cancel this request?",
          description: `${borrower} won't be asked to approve ${amount} anymore.`,
          confirm: "Cancel request",
          keep: "Keep it",
        }
      : {
          title: `Mark ${amount} as paid back?`,
          description: `This closes the qaryz and takes it off your balance with ${borrower}. You can't undo it.`,
          confirm: "Mark as paid back",
          keep: "Not yet",
        };

  return (
    <AlertDialog open={confirming !== null} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>{copy.title}</AlertDialogTitle>
          <AlertDialogDescription>{copy.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{copy.keep}</AlertDialogCancel>
          <AlertDialogAction
            variant={shown?.action === "cancel" ? "destructive" : "default"}
            onClick={() => confirming && onConfirm(confirming.debt, confirming.action)}
          >
            {copy.confirm}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
