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
import { remaining } from "@/convex/amounts";
import { useDebtActions } from "@/hooks/use-debt-actions";
import { formatAmount } from "@/lib/money";
import { firstName } from "@/lib/names";
import { timeAgo } from "@/lib/time";
import { cn } from "@/lib/utils";
import { PaymentDialog, type PaymentTarget } from "./payment-dialog";
import type { Debt, Group, Member, Repayment } from "./types";

type Actions = ReturnType<typeof useDebtActions>;

export function DebtList({ group, debts }: { group: Group; debts: Debt[] }) {
  const actions = useDebtActions();
  const [cancelling, setCancelling] = useState<Debt | null>(null);
  const [payment, setPayment] = useState<PaymentTarget | null>(null);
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
              onCancel={() => setCancelling(debt)}
              onPayment={setPayment}
            />
          </li>
        ))}
      </ul>
      <CancelDialog
        debt={cancelling}
        membersById={membersById}
        onClose={() => setCancelling(null)}
        onConfirm={(debt) => {
          setCancelling(null);
          void actions.runDebt("cancel", debt._id);
        }}
      />
      <PaymentDialog target={payment} onClose={() => setPayment(null)} />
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
  onCancel,
  onPayment,
}: {
  debt: Debt;
  viewerId: string;
  membersById: Map<string, Member>;
  actions: Actions;
  onCancel: () => void;
  onPayment: (target: PaymentTarget) => void;
}) {
  const iLent = debt.lenderId === viewerId;
  const iOwe = debt.borrowerId === viewerId;
  const lender = nameOf(membersById, debt.lenderId);
  const borrower = nameOf(membersById, debt.borrowerId);
  const closed = debt.status === "settled" || debt.status === "declined";
  const left = remaining(debt);
  const partlyRepaid = debt.status === "active" && (debt.repaid ?? 0) > 0;
  const waitingPayment = debt.repayments.find(
    (repayment) => repayment.status === "pending",
  );
  const confirmed = debt.repayments.filter(
    (repayment) => repayment.status === "confirmed",
  );
  const offsets = confirmed.filter((repayment) => repayment.kind === "offset");

  // Show the other person's face; for other people's qaryz, the borrower's.
  const face = membersById.get(iOwe ? debt.lenderId : debt.borrowerId);

  const title = iLent
    ? `${borrower} owes you`
    : iOwe
      ? `You owe ${lender}`
      : `${borrower} owes ${lender}`;

  let status: string;
  if (debt.status === "pending") {
    status = `${iOwe ? "Waiting for your approval" : `Waiting for ${borrower} to approve`}, ${timeAgo(debt._creationTime)}`;
  } else if (debt.status === "active") {
    status = `Approved ${timeAgo(debt.respondedAt ?? debt._creationTime)}`;
  } else if (debt.status === "settled") {
    const when = timeAgo(debt.settledAt ?? debt._creationTime);
    if (confirmed.length > 0 && offsets.length === confirmed.length) {
      status = `Cancelled out when settling up, ${when}`;
    } else if (confirmed.length > 1) {
      status = `Paid off in ${confirmed.length} ${offsets.length ? "parts" : "payments"}, ${when}`;
    } else {
      status = `Paid off ${when}`;
    }
  } else {
    status = `Declined by ${iOwe ? "you" : borrower}`;
  }

  // A single payment of the whole amount says nothing the status doesn't.
  const showPayments =
    debt.repayments.length > 0 &&
    !(
      debt.status === "settled" &&
      debt.repayments.length === 1 &&
      debt.repayments[0].amount === debt.amount
    );

  const menu: { label: string; onClick: () => void }[] = [];
  if (debt.status === "pending" && iLent) {
    menu.push({ label: "Cancel request", onClick: onCancel });
  }
  if (debt.status === "active" && iLent && left - (waitingPayment?.amount ?? 0) > 0) {
    menu.push({
      label: "Mark a payment…",
      onClick: () => onPayment({ debt, role: "lender", counterpart: borrower }),
    });
  }
  if (debt.status === "active" && iOwe && !waitingPayment) {
    menu.push({
      label: "I paid back…",
      onClick: () => onPayment({ debt, role: "borrower", counterpart: lender }),
    });
  }

  const busy =
    actions.isBusy(debt._id) ||
    (waitingPayment !== undefined && actions.isBusy(waitingPayment._id));

  return (
    <div className={cn("flex gap-3 py-3.5", closed && "opacity-70")}>
      <MemberAvatar
        name={face?.name ?? "?"}
        image={face?.image}
        className="mt-0.5"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-baseline justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <p className="truncate font-medium">{title}</p>
            {debt.note ? (
              <p className="text-sm text-pretty break-words text-foreground/80">
                {debt.note}
              </p>
            ) : null}
          </div>
          <div className="flex shrink-0 flex-col items-end">
            <span
              className={cn(
                "font-display text-base font-medium",
                iLent && "text-owed",
                iOwe && "text-owe",
                !iLent && !iOwe && "text-muted-foreground",
                closed && "line-through decoration-[1.5px]",
              )}
            >
              {formatAmount(debt.status === "active" ? left : debt.amount)}
            </span>
            {partlyRepaid ? (
              <span className="text-xs text-muted-foreground">
                left of {formatAmount(debt.amount)}
              </span>
            ) : null}
          </div>
        </div>
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">{status}</p>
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
        {showPayments ? (
          <ul
            aria-label="Payments"
            className="mt-1 flex flex-col gap-1 border-l-2 pl-3 text-xs text-muted-foreground"
          >
            {debt.repayments.map((repayment) => (
              <li key={repayment._id}>
                {paymentLine(repayment, { iLent, iOwe, lender, borrower })}
              </li>
            ))}
          </ul>
        ) : null}
        {debt.status === "pending" && iOwe ? (
          <AnswerButtons
            busy={busy}
            noLabel="Decline"
            yesLabel="Approve"
            noPending={actions.isPending(debt._id, "decline")}
            yesPending={actions.isPending(debt._id, "approve")}
            onNo={() => actions.runDebt("decline", debt._id)}
            onYes={() => actions.runDebt("approve", debt._id)}
          />
        ) : null}
        {waitingPayment && iLent ? (
          <AnswerButtons
            busy={busy}
            noLabel="Not yet"
            yesLabel={`Confirm ${formatAmount(waitingPayment.amount)}`}
            noPending={actions.isPending(waitingPayment._id, "rejectRepayment")}
            yesPending={actions.isPending(waitingPayment._id, "confirmRepayment")}
            onNo={() => actions.runRepayment("rejectRepayment", waitingPayment._id)}
            onYes={() => actions.runRepayment("confirmRepayment", waitingPayment._id)}
          />
        ) : null}
      </div>
    </div>
  );
}

function paymentLine(
  repayment: Repayment,
  who: { iLent: boolean; iOwe: boolean; lender: string; borrower: string },
) {
  const amount = formatAmount(repayment.amount);
  const when = timeAgo(repayment.respondedAt ?? repayment._creationTime);
  if (repayment.status === "confirmed") {
    return repayment.kind === "offset"
      ? `${amount} cancelled out when settling up, ${when}`
      : `${amount} paid back, ${when}`;
  }
  if (repayment.status === "pending") {
    return who.iLent
      ? `${who.borrower} says ${amount} is paid back, ${timeAgo(repayment._creationTime)}`
      : `${amount} paid back, waiting for ${who.lender} to confirm`;
  }
  return `${who.iLent ? "You" : who.lender} marked ${amount} as not received, ${when}`;
}

function AnswerButtons({
  busy,
  noLabel,
  yesLabel,
  noPending,
  yesPending,
  onNo,
  onYes,
}: {
  busy: boolean;
  noLabel: string;
  yesLabel: string;
  noPending: boolean;
  yesPending: boolean;
  onNo: () => void;
  onYes: () => void;
}) {
  return (
    <div className="mt-1.5 flex gap-2">
      <Button size="sm" variant="outline" disabled={busy} onClick={onNo}>
        {noPending ? <Spinner data-icon="inline-start" /> : null}
        {noLabel}
      </Button>
      <Button size="sm" disabled={busy} onClick={onYes}>
        {yesPending ? <Spinner data-icon="inline-start" /> : null}
        {yesLabel}
      </Button>
    </div>
  );
}

function CancelDialog({
  debt,
  membersById,
  onClose,
  onConfirm,
}: {
  debt: Debt | null;
  membersById: Map<string, Member>;
  onClose: () => void;
  onConfirm: (debt: Debt) => void;
}) {
  // Keep showing the last request while the dialog animates closed.
  const [shown, setShown] = useState(debt);
  if (debt !== null && debt !== shown) {
    setShown(debt);
  }
  const borrower = shown ? nameOf(membersById, shown.borrowerId) : "";
  const amount = shown ? formatAmount(shown.amount) : "";

  return (
    <AlertDialog open={debt !== null} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>Cancel this request?</AlertDialogTitle>
          <AlertDialogDescription>
            {borrower} won&apos;t be asked to approve {amount} anymore.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => debt && onConfirm(debt)}
          >
            Cancel request
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
