"use client";

import { useMutation } from "convex/react";
import { useState } from "react";
import { toast } from "@/components/ui/toast";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { errorMessage } from "@/lib/errors";

export type DebtAction = "approve" | "decline" | "cancel";
export type RepaymentAction = "confirmRepayment" | "rejectRepayment";
export type SettlementAction = "confirmSettlement" | "rejectSettlement";

/**
 * Status changes on a qaryz, a payment someone recorded against it, or a
 * settle-up, each reported in a toast.
 */
export function useDebtActions() {
  const approve = useMutation(api.debts.approve);
  const decline = useMutation(api.debts.decline);
  const cancel = useMutation(api.debts.cancel);
  const confirmRepayment = useMutation(api.repayments.confirm);
  const rejectRepayment = useMutation(api.repayments.reject);
  const confirmSettlement = useMutation(api.settlements.confirm);
  const rejectSettlement = useMutation(api.settlements.reject);
  const [pending, setPending] = useState<string | null>(null);

  async function perform(key: string, call: () => Promise<string>) {
    setPending(key);
    try {
      toast.add({ title: await call(), type: "success" });
    } catch (error) {
      toast.add({ title: errorMessage(error), type: "error" });
    } finally {
      setPending(null);
    }
  }

  function runDebt(action: DebtAction, debtId: Id<"debts">) {
    return perform(`${debtId}:${action}`, async () => {
      if (action === "approve") {
        await approve({ debtId });
        return "Approved";
      }
      if (action === "decline") {
        await decline({ debtId });
        return "Declined";
      }
      await cancel({ debtId });
      return "Request cancelled";
    });
  }

  function runRepayment(action: RepaymentAction, repaymentId: Id<"repayments">) {
    return perform(`${repaymentId}:${action}`, async () => {
      if (action === "rejectRepayment") {
        await rejectRepayment({ repaymentId });
        return "Marked as not received";
      }
      const { paidOff } = await confirmRepayment({ repaymentId });
      return paidOff ? "Confirmed. It's paid off." : "Payment confirmed";
    });
  }

  function runSettlement(action: SettlementAction, settlementId: Id<"settlements">) {
    return perform(`${settlementId}:${action}`, async () => {
      if (action === "rejectSettlement") {
        await rejectSettlement({ settlementId });
        return "Marked as not received";
      }
      const { allSquare } = await confirmSettlement({ settlementId });
      return allSquare ? "Confirmed. You're all square." : "Settle-up confirmed";
    });
  }

  return {
    runDebt,
    runRepayment,
    runSettlement,
    isPending: (id: string, action: DebtAction | RepaymentAction | SettlementAction) =>
      pending === `${id}:${action}`,
    isBusy: (id: string) => pending?.startsWith(`${id}:`) ?? false,
  };
}
