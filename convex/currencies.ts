// The currencies a group can pick, shared by Convex functions and the client.
// Plain data only, like amounts.ts.

export type Currency = {
  code: string;
  name: string;
  symbol: string;
  // Written after the amount, the way people there write it: 4 500 ₸.
  after?: boolean;
};

// Kept short: where our friend groups tend to live, study and travel, sorted
// by name. Where the app's fonts have no glyph for the sign (₾, ฿, …), the
// ISO code stands in for it.
export const CURRENCIES: Currency[] = [
  { code: "AUD", name: "Australian dollar", symbol: "$" },
  { code: "AZN", name: "Azerbaijani manat", symbol: "₼", after: true },
  { code: "GBP", name: "British pound", symbol: "£" },
  { code: "CAD", name: "Canadian dollar", symbol: "$" },
  { code: "CNY", name: "Chinese yuan", symbol: "¥" },
  { code: "CZK", name: "Czech koruna", symbol: "Kč", after: true },
  { code: "EUR", name: "Euro", symbol: "€" },
  { code: "GEL", name: "Georgian lari", symbol: "GEL", after: true },
  { code: "HUF", name: "Hungarian forint", symbol: "Ft", after: true },
  { code: "JPY", name: "Japanese yen", symbol: "¥" },
  { code: "KZT", name: "Kazakh tenge", symbol: "₸", after: true },
  { code: "KGS", name: "Kyrgyz som", symbol: "KGS", after: true },
  { code: "MYR", name: "Malaysian ringgit", symbol: "RM" },
  { code: "PLN", name: "Polish złoty", symbol: "zł", after: true },
  { code: "RUB", name: "Russian ruble", symbol: "₽", after: true },
  { code: "KRW", name: "South Korean won", symbol: "₩" },
  { code: "CHF", name: "Swiss franc", symbol: "CHF" },
  { code: "TRY", name: "Turkish lira", symbol: "₺" },
  { code: "AED", name: "UAE dirham", symbol: "AED" },
  { code: "USD", name: "US dollar", symbol: "$" },
  { code: "UZS", name: "Uzbek sum", symbol: "UZS", after: true },
];

export function findCurrency(code: string | null | undefined) {
  return CURRENCIES.find((currency) => currency.code === code) ?? null;
}
