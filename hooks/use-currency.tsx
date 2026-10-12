"use client";

import { createContext, useContext } from "react";
import { findCurrency } from "@/convex/currencies";
import { formatMoney } from "@/lib/money";

const CurrencyContext = createContext<string | null>(null);

/** Gives everything in a group view the group's currency code. */
export function CurrencyProvider({
  currency,
  children,
}: {
  currency: string | null;
  children: React.ReactNode;
}) {
  return <CurrencyContext value={currency}>{children}</CurrencyContext>;
}

/** The group's currency, or null if it hasn't picked one. */
export function useCurrency() {
  return findCurrency(useContext(CurrencyContext));
}

export type Money = (hundredths: number) => string;

/** `formatMoney` in the group's currency. */
export function useMoney(): Money {
  const currency = useContext(CurrencyContext);
  return (hundredths) => formatMoney(hundredths, currency);
}
