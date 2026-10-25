import type { FunctionReturnType } from "convex/server";
import type { api } from "@/convex/_generated/api";

export type Group = NonNullable<FunctionReturnType<typeof api.groups.get>>;
export type Member = Group["members"][number];
export type Draft = NonNullable<Group["draft"]>;
export type Debt = NonNullable<
  FunctionReturnType<typeof api.debts.listForGroup>
>[number];
export type Repayment = Debt["repayments"][number];
export type Settlement = FunctionReturnType<
  typeof api.settlements.listPending
>[number];
