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

/** Format a stored currency, falling back to the group only when omitted. */
export function useMoney(storedCurrency?: string | null): Money {
  const groupCurrency = useContext(CurrencyContext);
  const currency = storedCurrency === undefined ? groupCurrency : storedCurrency;
  return (hundredths) => formatMoney(hundredths, currency);
}
