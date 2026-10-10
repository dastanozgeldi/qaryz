"use client";

import { useMutation } from "convex/react";
import { useState } from "react";
import { toast } from "@/components/ui/toast";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { errorMessage } from "@/lib/errors";

export type DebtAction =
  | "approve"
  | "decline"
  | "cancel"
  | "claimRepayment"
  | "rejectRepayment"
  | "settle";

const confirmations: Record<DebtAction, string> = {
  approve: "Approved",
  decline: "Declined",
  cancel: "Request cancelled",
  claimRepayment: "Marked as paid back. Waiting for them to confirm.",
  rejectRepayment: "Marked as not paid back yet",
  settle: "Marked as paid back",
};

/** Runs a status change on a qaryz and reports the result in a toast. */
export function useDebtActions() {
  const mutations: Record<DebtAction, ReturnType<typeof useMutation<typeof api.debts.approve>>> = {
    approve: useMutation(api.debts.approve),
    decline: useMutation(api.debts.decline),
    cancel: useMutation(api.debts.cancel),
    claimRepayment: useMutation(api.debts.claimRepayment),
    rejectRepayment: useMutation(api.debts.rejectRepayment),
    settle: useMutation(api.debts.settle),
  };
  const [pending, setPending] = useState<string | null>(null);

  async function run(action: DebtAction, debtId: Id<"debts">) {
    setPending(`${debtId}:${action}`);
    try {
      await mutations[action]({ debtId });
      toast.add({ title: confirmations[action], type: "success" });
    } catch (error) {
      toast.add({ title: errorMessage(error), type: "error" });
    } finally {
      setPending(null);
    }
  }

  return {
    run,
    isPending: (debtId: Id<"debts">, action: DebtAction) =>
      pending === `${debtId}:${action}`,
    isBusy: (debtId: Id<"debts">) => pending?.startsWith(`${debtId}:`) ?? false,
  };
}
