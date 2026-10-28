"use client";

import { MoreHorizontalIcon, ReceiptTextIcon } from "lucide-react";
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
import { useMoney, type Money } from "@/hooks/use-currency";
import { useDebtActions } from "@/hooks/use-debt-actions";
import { firstName } from "@/lib/names";
import { timeAgo } from "@/lib/time";
import { cn } from "@/lib/utils";
import { PaymentDialog, type PaymentTarget } from "./payment-dialog";
import type { Debt, Group, Member, Repayment } from "./types";

type Actions = ReturnType<typeof useDebtActions>;

type Entry =
  | { kind: "debt"; debt: Debt }
  | { kind: "bill"; bill: NonNullable<Debt["bill"]>; shares: Debt[] };

/** Keeps the list order, folding each split bill's shares into one entry. */
function toEntries(debts: Debt[], groupBills: boolean): Entry[] {
  const entries: Entry[] = [];
  const bills = new Map<string, Extract<Entry, { kind: "bill" }>>();
  for (const debt of debts) {
    if (!groupBills || !debt.bill) {
      entries.push({ kind: "debt", debt });
      continue;
    }
    const existing = bills.get(debt.bill._id);
    if (existing) {
      existing.shares.push(debt);
    } else {
      const entry = { kind: "bill" as const, bill: debt.bill, shares: [debt] };
      bills.set(debt.bill._id, entry);
      entries.push(entry);
    }
  }
  return entries;
}

export function DebtList({
  group,
  debts,
  groupBills = true,
}: {
  group: Group;
  debts: Debt[];
  groupBills?: boolean;
}) {
  const actions = useDebtActions();
  const [cancelling, setCancelling] = useState<Debt | null>(null);
  const [payment, setPayment] = useState<PaymentTarget | null>(null);
  const membersById = new Map(group.members.map((member) => [member.userId, member]));
  const rowProps = (debt: Debt) => ({
    debt,
    viewerId: group.viewerId,
    membersById,
    actions,
    onCancel: () => setCancelling(debt),
    onPayment: setPayment,
  });

  return (
    <>
      <ul className="flex flex-col divide-y">
        {toEntries(debts, groupBills).map((entry) =>
          entry.kind === "debt" ? (
            <li key={entry.debt._id}>
              <DebtRow {...rowProps(entry.debt)} />
            </li>
          ) : (
            <li key={entry.bill._id}>
              <BillEntry
                bill={entry.bill}
                viewerId={group.viewerId}
                membersById={membersById}
                closed={entry.shares.every(
                  (share) => share.status === "settled" || share.status === "declined",
                )}
              >
                {entry.shares.map((share) => (
                  <li key={share._id}>
                    <DebtRow {...rowProps(share)} compact />
                  </li>
                ))}
              </BillEntry>
            </li>
          ),
        )}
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

function billSubtitle(bill: NonNullable<Debt["bill"]>, payer: string, money: Money) {
  const total = money(bill.total);
  return bill.payerShare > 0
    ? `${payer} paid ${total}, split ${bill.shareCount} ways`
    : `${payer} paid ${total} for ${bill.shareCount} ${bill.shareCount === 1 ? "person" : "people"}`;
}

function BillEntry({
  bill,
  viewerId,
  membersById,
  closed,
  children,
}: {
  bill: NonNullable<Debt["bill"]>;
  viewerId: string;
  membersById: Map<string, Member>;
  closed: boolean;
  children: React.ReactNode;
}) {
  const money = useMoney(bill.currency);
  const youPaid = bill.payerId === viewerId;
  const payer = youPaid ? "You" : nameOf(membersById, bill.payerId);

  return (
    <div className="flex gap-3 py-3.5">
      <div
        aria-hidden="true"
        className={cn(
          "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground",
          closed && "opacity-70",
        )}
      >
        <ReceiptTextIcon className="size-4" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className={cn("flex items-baseline justify-between gap-3", closed && "opacity-70")}>
          <div className="flex min-w-0 flex-col gap-0.5">
            <p className="truncate font-medium">{bill.note ?? "A split bill"}</p>
            <p className="text-xs text-muted-foreground">{billSubtitle(bill, payer, money)}</p>
          </div>
          <span
            className={cn(
              "shrink-0 font-display text-base font-medium",
              closed && "line-through decoration-[1.5px]",
            )}
          >
            {money(bill.total)}
          </span>
        </div>
        <ul aria-label="Shares" className="flex flex-col divide-y rounded-lg border bg-background/50 px-3">
          {bill.payerShare > 0 ? (
            <li className="flex items-baseline justify-between gap-3 py-2.5 text-sm text-muted-foreground">
              <span>{youPaid ? "Your own share" : `${payer}'s own share`}</span>
              <span className="font-display">{money(bill.payerShare)}</span>
            </li>
          ) : null}
          {children}
        </ul>
      </div>
    </div>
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
  compact = false,
}: {
  debt: Debt;
  viewerId: string;
  membersById: Map<string, Member>;
  actions: Actions;
  onCancel: () => void;
  onPayment: (target: PaymentTarget) => void;
  // A share listed inside its bill: smaller, and the note lives on the bill.
  compact?: boolean;
}) {
  const money = useMoney(debt.currency);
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
  const addedByBorrower = debt.recordedBy === "borrower";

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
    status = addedByBorrower
      ? `Added by ${iOwe ? "you" : borrower}, ${timeAgo(debt._creationTime)}`
      : `Approved ${timeAgo(debt.respondedAt ?? debt._creationTime)}`;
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
    <div className={cn("flex gap-3", compact ? "py-2.5" : "py-3.5", closed && "opacity-70")}>
      <MemberAvatar
        name={face?.name ?? "?"}
        image={face?.image}
        size={compact ? "sm" : "default"}
        className="mt-0.5"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-baseline justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <p className={cn("truncate font-medium", compact && "text-sm")}>{title}</p>
            {debt.note && !compact ? (
              <p className="text-sm text-pretty break-words text-foreground/80">
                {debt.note}
              </p>
            ) : null}
            {debt.bill && !compact && (iOwe || iLent) ? (
              <p className="text-xs text-muted-foreground">
                {iOwe ? "Your" : `${borrower}'s`} share of{" "}
                {money(debt.bill.total)}, split {debt.bill.shareCount} ways
              </p>
            ) : null}
          </div>
          <div className="flex shrink-0 flex-col items-end">
            <span
              className={cn(
                "font-display font-medium",
                compact ? "text-sm" : "text-base",
                iLent && "text-owed",
                iOwe && "text-owe",
                !iLent && !iOwe && "text-muted-foreground",
                closed && "line-through decoration-[1.5px]",
              )}
            >
              {money(debt.status === "active" ? left : debt.amount)}
            </span>
            {partlyRepaid ? (
              <span className="text-xs text-muted-foreground">
                left of {money(debt.amount)}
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
                {paymentLine(repayment, { iLent, iOwe, lender, borrower }, money)}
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
            yesLabel={`Confirm ${money(waitingPayment.amount)}`}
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
  money: Money,
) {
  const amount = money(repayment.amount);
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
  const money = useMoney(shown?.currency);
  const borrower = shown ? nameOf(membersById, shown.borrowerId) : "";
  const amount = shown ? money(shown.amount) : "";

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
