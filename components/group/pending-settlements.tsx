"use client";

import { MemberAvatar } from "@/components/member-avatar";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useMoney } from "@/hooks/use-currency";
import { useDebtActions } from "@/hooks/use-debt-actions";
import { firstName } from "@/lib/names";
import { timeAgo } from "@/lib/time";
import type { Group, Settlement } from "./types";

/** Settle-ups someone sent you, waiting for you to confirm. */
export function PendingSettlements({
  group,
  settlements,
}: {
  group: Group;
  settlements: Settlement[];
}) {
  const { runSettlement, isPending, isBusy } = useDebtActions();
  const money = useMoney();

  return (
    <ul className="flex flex-col divide-y">
      {settlements.map((settlement) => {
        const payer = group.members.find(
          (member) => member.userId === settlement.payerId,
        );
        const name = payer ? firstName(payer.name) : "Someone";
        const busy = isBusy(settlement._id);
        return (
          <li key={settlement._id} className="flex gap-3 py-3.5">
            <MemberAvatar name={payer?.name ?? "?"} image={payer?.image} className="mt-0.5" />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="font-medium">
                {name} says they paid you{" "}
                <span className="font-display text-owed">
                  {money(settlement.cash)}
                </span>{" "}
                to settle up
              </p>
              {settlement.offset > 0 ? (
                <p className="text-sm text-foreground/80">
                  And the {money(settlement.offset)} you owe each other
                  cancels out.
                </p>
              ) : null}
              <p className="text-xs text-muted-foreground">
                {timeAgo(settlement._creationTime)}
              </p>
              <div className="mt-1.5 flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => runSettlement("rejectSettlement", settlement._id)}
                >
                  {isPending(settlement._id, "rejectSettlement") ? (
                    <Spinner data-icon="inline-start" />
                  ) : null}
                  Not yet
                </Button>
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() => runSettlement("confirmSettlement", settlement._id)}
                >
                  {isPending(settlement._id, "confirmSettlement") ? (
                    <Spinner data-icon="inline-start" />
                  ) : null}
                  Confirm
                </Button>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
