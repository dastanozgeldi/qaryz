import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation, query } from "./_generated/server";
import { requireUserId } from "./access";
import { recordAcceptedDebt, snapshotDebtCurrency } from "./statsLedger";

/** Accepted principal by currency. Omit year for lifetime totals. Only yours. */
export const mine = query({
  args: { year: v.optional(v.number()) },
  handler: async (ctx, { year }) => {
    const userId = await requireUserId(ctx);
    if (
      year !== undefined &&
      (!Number.isInteger(year) || year < 1970 || year > 9999)
    ) {
      throw new ConvexError("Pick a valid year.");
    }
    const rows = await ctx.db
      .query("yearlyStats")
      .withIndex("by_user_and_year_and_currency", (q) =>
        year === undefined
          ? q.eq("userId", userId)
          : q.eq("userId", userId).eq("year", year),
      )
      .collect();
    const totals = new Map<
      string,
      {
        currency: string;
        lent: number;
        borrowed: number;
        lentCount: number;
        borrowedCount: number;
      }
    >();
    for (const row of rows) {
      const total = totals.get(row.currency) ?? {
        currency: row.currency,
        lent: 0,
        borrowed: 0,
        lentCount: 0,
        borrowedCount: 0,
      };
      total.lent += row.lent;
      total.borrowed += row.borrowed;
      total.lentCount += row.lentCount;
      total.borrowedCount += row.borrowedCount;
      totals.set(row.currency, total);
    }
    return [...totals.values()].sort((a, b) =>
      a.currency.localeCompare(b.currency),
    );
  },
});

/**
 * Run once after deploy: `bunx convex run stats:backfill '{}'`.
 * Bounded, retry-safe pages; subsequent pages schedule themselves. Legacy
 * currencies use the current group value: older currency changes are unknown.
 */
export const backfill = internalMutation({
  args: { cursor: v.optional(v.string()) },
  handler: async (ctx, { cursor }) => {
    const page = await ctx.db
      .query("debts")
      .paginate({ cursor: cursor ?? null, numItems: 100 });
    for (const debt of page.page) {
      const group =
        debt.currency === undefined ? await ctx.db.get(debt.groupId) : null;
      await snapshotDebtCurrency(ctx, debt, group?.currency ?? null);
      await recordAcceptedDebt(ctx, debt._id);
    }
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.stats.backfill, {
        cursor: page.continueCursor,
      });
    } else {
      await ctx.scheduler.runAfter(0, internal.stats.backfillBills, {});
    }
    return { processed: page.page.length, done: page.isDone };
  },
});

export const backfillBills = internalMutation({
  args: { cursor: v.optional(v.string()) },
  handler: async (ctx, { cursor }) => {
    const page = await ctx.db
      .query("bills")
      .paginate({ cursor: cursor ?? null, numItems: 100 });
    for (const bill of page.page) {
      if (bill.currency === undefined) {
        const group = await ctx.db.get(bill.groupId);
        await ctx.db.patch(bill._id, { currency: group?.currency ?? null });
      }
    }
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.stats.backfillBills, {
        cursor: page.continueCursor,
      });
    }
    return { processed: page.page.length, done: page.isDone };
  },
});
