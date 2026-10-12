import { findCurrency } from "@/convex/currencies";

// Amounts are stored in hundredths (see convex/schema.ts), in the group's
// currency. Groups that haven't picked one show bare numbers.

const NARROW_NBSP = "\u202f";
const NBSP = "\u00a0";

const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const fractional = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2 });

/** 450000 -> "4 500", 1250 -> "12.50". Grouped with spaces so it reads the same in any locale. */
export function formatAmount(hundredths: number) {
  const value = Math.abs(hundredths);
  const formatter = value % 100 === 0 ? whole : fractional;
  return formatter.format(value / 100).replace(/,/g, NARROW_NBSP);
}

/**
 * An amount with the currency's sign where people write it: "4 500 ₸",
 * "₩30 000", "AED 50". Just the number without a currency. For showing
 * amounts; what goes into an input is `formatAmount`.
 */
export function formatMoney(hundredths: number, currencyCode: string | null) {
  const amount = formatAmount(hundredths);
  const currency = findCurrency(currencyCode);
  if (!currency) {
    return amount;
  }
  if (currency.after) {
    return `${amount}${NBSP}${currency.symbol}`;
  }
  // A sign made of letters needs a space: "AED 50", but "$50".
  return /\p{L}$/u.test(currency.symbol)
    ? `${currency.symbol}${NBSP}${amount}`
    : `${currency.symbol}${amount}`;
}

/**
 * Parses what people type into an amount field: "4500", "4 500", "4,500",
 * "12.50", "12,5" or "1.234,56". Returns hundredths, or null if it isn't a positive number.
 */
export function parseAmount(input: string): number | null {
  let value = input.replace(/[\s\u00a0\u202f]/g, "");
  if (value.includes(",") && value.includes(".")) {
    // Both present: whichever comes last is the decimal point.
    value =
      value.lastIndexOf(",") > value.lastIndexOf(".")
        ? value.replace(/\./g, "").replace(",", ".")
        : value.replace(/,/g, "");
  } else if (/^\d+,\d{1,2}$/.test(value)) {
    value = value.replace(",", ".");
  } else {
    value = value.replace(/,/g, "");
  }
  if (!/^\d+(\.\d{1,2})?$/.test(value)) {
    return null;
  }
  const hundredths = Math.round(Number(value) * 100);
  return hundredths > 0 ? hundredths : null;
}
