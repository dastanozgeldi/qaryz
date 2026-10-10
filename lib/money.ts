// Amounts are stored in hundredths (see convex/schema.ts). There's no
// currency: each group agrees on its own.

const NARROW_NBSP = "\u202f";

const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const fractional = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2 });

/** 450000 -> "4 500", 1250 -> "12.50". Grouped with spaces so it reads the same in any locale. */
export function formatAmount(hundredths: number) {
  const value = Math.abs(hundredths);
  const formatter = value % 100 === 0 ? whole : fractional;
  return formatter.format(value / 100).replace(/,/g, NARROW_NBSP);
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
