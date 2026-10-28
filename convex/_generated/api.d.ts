/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as access from "../access.js";
import type * as amounts from "../amounts.js";
import type * as auth from "../auth.js";
import type * as bills from "../bills.js";
import type * as currencies from "../currencies.js";
import type * as debts from "../debts.js";
import type * as groups from "../groups.js";
import type * as http from "../http.js";
import type * as ledger from "../ledger.js";
import type * as profiles from "../profiles.js";
import type * as repayments from "../repayments.js";
import type * as settlements from "../settlements.js";
import type * as stats from "../stats.js";
import type * as statsLedger from "../statsLedger.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  access: typeof access;
  amounts: typeof amounts;
  auth: typeof auth;
  bills: typeof bills;
  currencies: typeof currencies;
  debts: typeof debts;
  groups: typeof groups;
  http: typeof http;
  ledger: typeof ledger;
  profiles: typeof profiles;
  repayments: typeof repayments;
  settlements: typeof settlements;
  stats: typeof stats;
  statsLedger: typeof statsLedger;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  betterAuth: import("@convex-dev/better-auth/_generated/component.js").ComponentApi<"betterAuth">;
};
