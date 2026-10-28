import { describe, expect, test } from "bun:test";
import { convexTest } from "convex-test";
import { api, internal } from "../convex/_generated/api";
import schema from "../convex/schema";

const modules = {
  "../convex/_generated/server.ts": () => import("../convex/_generated/server"),
  "../convex/debts.ts": () => import("../convex/debts"),
  "../convex/bills.ts": () => import("../convex/bills"),
  "../convex/groups.ts": () => import("../convex/groups"),
  "../convex/repayments.ts": () => import("../convex/repayments"),
  "../convex/settlements.ts": () => import("../convex/settlements"),
  "../convex/stats.ts": () => import("../convex/stats"),
};

async function setup(currency = "KZT") {
  const t = convexTest(schema, modules);
  const groupId = await addGroup(t, currency);
  return {
    t,
    groupId,
    lender: t.withIdentity({ subject: "lender" }),
    borrower: t.withIdentity({ subject: "borrower" }),
  };
}

async function addGroup(t, currency) {
  return t.run(async (ctx) => {
    const groupId = await ctx.db.insert("groups", {
      name: "Notebook",
      inviteCode: crypto.randomUUID(),
      createdBy: "lender",
      ...(currency === null ? {} : { currency }),
    });
    for (const userId of ["lender", "borrower"]) {
      await ctx.db.insert("members", { groupId, userId, name: userId });
    }
    return groupId;
  });
}

async function backfill(t) {
  await t.mutation(internal.stats.backfill, {});
  await t.finishAllScheduledFunctions(() => {});
}

describe("currency snapshots and private principal totals", () => {
  test("only accepted qaryz count, once, for both people", async () => {
    const { groupId, lender, borrower, t } = await setup();
    const debtId = await lender.mutation(api.debts.create, {
      groupId,
      borrowerId: "borrower",
      amount: 15000000,
    });
    expect(await lender.query(api.stats.mine, {})).toEqual([]);
    expect((await t.run((ctx) => ctx.db.get(debtId))).currency).toBe("KZT");
    await borrower.mutation(api.debts.approve, { debtId });
    expect(await lender.query(api.stats.mine, {})).toEqual([
      {
        currency: "KZT",
        lent: 15000000,
        borrowed: 0,
        lentCount: 1,
        borrowedCount: 0,
      },
    ]);
    expect(await borrower.query(api.stats.mine, {})).toEqual([
      {
        currency: "KZT",
        lent: 0,
        borrowed: 15000000,
        lentCount: 0,
        borrowedCount: 1,
      },
    ]);
    await expect(
      borrower.mutation(api.debts.approve, { debtId }),
    ).rejects.toThrow();
    const declinedId = await lender.mutation(api.debts.create, {
      groupId,
      borrowerId: "borrower",
      amount: 900,
    });
    await borrower.mutation(api.debts.decline, { debtId: declinedId });
    const cancelledId = await lender.mutation(api.debts.create, {
      groupId,
      borrowerId: "borrower",
      amount: 800,
    });
    await lender.mutation(api.debts.cancel, { debtId: cancelledId });
    await backfill(t);
    await backfill(t);
    expect((await lender.query(api.stats.mine, {}))[0].lentCount).toBe(1);
  });

  test("I owe counts immediately; partial payments and offsets never reduce principal", async () => {
    const { groupId, lender, borrower } = await setup("USD");
    const debtId = await borrower.mutation(api.debts.owe, {
      groupId,
      lenderId: "lender",
      amount: 300000,
    });
    await lender.mutation(api.repayments.record, { debtId, amount: 100000 });
    await lender.mutation(api.debts.owe, {
      groupId,
      lenderId: "borrower",
      amount: 50000,
    });
    await lender.mutation(api.settlements.create, {
      groupId,
      counterpartId: "borrower",
      cash: 150000,
    });
    expect(await lender.query(api.stats.mine, {})).toEqual([
      {
        currency: "USD",
        lent: 300000,
        borrowed: 50000,
        lentCount: 1,
        borrowedCount: 1,
      },
    ]);
    expect(
      (await lender.query(api.debts.listForGroup, { groupId })).every(
        (d) => d.status === "settled",
      ),
    ).toBe(true);
  });

  test("annual and lifetime totals keep KZT, USD and KRW separate, with caller-only access", async () => {
    const { t, groupId, lender, borrower } = await setup();
    await borrower.mutation(api.debts.owe, {
      groupId,
      lenderId: "lender",
      amount: 15000000,
    });
    for (const [currency, amount] of [
      ["USD", 300000],
      ["KRW", 2893228900],
    ]) {
      const otherGroupId = await addGroup(t, currency);
      await borrower.mutation(api.debts.owe, {
        groupId: otherGroupId,
        lenderId: "lender",
        amount,
      });
    }
    await t.run((ctx) =>
      ctx.db.insert("debts", {
        groupId,
        lenderId: "lender",
        borrowerId: "borrower",
        amount: 70000,
        currency: "KZT",
        status: "settled",
        respondedAt: Date.UTC(2024, 11, 31, 23, 59, 59),
      }),
    );
    await backfill(t);
    expect(await lender.query(api.stats.mine, { year: 2024 })).toEqual([
      {
        currency: "KZT",
        lent: 70000,
        borrowed: 0,
        lentCount: 1,
        borrowedCount: 0,
      },
    ]);
    const annual = await lender.query(api.stats.mine, {
      year: new Date().getUTCFullYear(),
    });
    expect(annual.map(({ currency, lent }) => [currency, lent])).toEqual([
      ["KRW", 2893228900],
      ["KZT", 15000000],
      ["USD", 300000],
    ]);
    expect(
      (await lender.query(api.stats.mine, {})).find((r) => r.currency === "KZT")
        .lent,
    ).toBe(15070000);
    expect(
      await t.withIdentity({ subject: "outsider" }).query(api.stats.mine, {}),
    ).toEqual([]);
    await expect(t.query(api.stats.mine, {})).rejects.toThrow("sign in");
    await expect(
      lender.query(api.stats.mine, { year: 2025.5 }),
    ).rejects.toThrow("valid year");
  });

  test("changing currency freezes legacy debt and bill history before the backfill runs", async () => {
    const { t, groupId, lender, borrower } = await setup();
    const oldDebtId = await t.run(async (ctx) => {
      const billId = await ctx.db.insert("bills", {
        groupId,
        payerId: "lender",
        total: 10000,
        payerShare: 5000,
        shareCount: 2,
      });
      return ctx.db.insert("debts", {
        groupId,
        lenderId: "lender",
        borrowerId: "borrower",
        amount: 5000,
        status: "settled",
        billId,
        respondedAt: Date.UTC(2025, 0, 1),
      });
    });
    await lender.mutation(api.groups.update, { groupId, currency: "USD" });
    const oldDebt = (
      await lender.query(api.debts.listForGroup, { groupId })
    ).find((d) => d._id === oldDebtId);
    expect(oldDebt.currency).toBe("KZT");
    expect(oldDebt.bill.currency).toBe("KZT");
    await borrower.mutation(api.debts.owe, {
      groupId,
      lenderId: "lender",
      amount: 300000,
    });
    await expect(
      lender.mutation(api.groups.update, { groupId, currency: "KRW" }),
    ).rejects.toThrow("no qaryz");
    await backfill(t);
    expect(
      (await lender.query(api.stats.mine, {})).map(({ currency, lent }) => [
        currency,
        lent,
      ]),
    ).toEqual([
      ["KZT", 5000],
      ["USD", 300000],
    ]);
  });

  test("bill shares inherit currency and only approved shares enter totals", async () => {
    const { groupId, lender, borrower } = await setup("KRW");
    await lender.mutation(api.bills.create, {
      groupId,
      total: 1200000,
      shares: [
        { userId: "lender", amount: 600000 },
        { userId: "borrower", amount: 600000 },
      ],
    });
    const [share] = await borrower.query(api.debts.listForGroup, { groupId });
    expect(share.currency).toBe("KRW");
    expect(share.bill.currency).toBe("KRW");
    expect(await lender.query(api.stats.mine, {})).toEqual([]);
    await borrower.mutation(api.debts.approve, { debtId: share._id });
    expect((await lender.query(api.stats.mine, {}))[0].lent).toBe(600000);
  });

  test("a merged one-on-one invitation uses its currency and counts borrower-added qaryz", async () => {
    const { t, groupId, lender, borrower } = await setup("USD");
    await t.run(async (ctx) => {
      await ctx.db.patch(groupId, { kind: "pair" });
      const inviteId = await ctx.db.insert("groups", {
        kind: "pair",
        name: "Friend",
        createdBy: "lender",
        inviteCode: "newpair",
        currency: "USD",
        draft: { recordedBy: "borrower", amount: 5000 },
      });
      await ctx.db.insert("members", {
        groupId: inviteId,
        userId: "lender",
        name: "Lender",
      });
    });
    expect(
      await borrower.mutation(api.groups.join, { inviteCode: "newpair" }),
    ).toBe(groupId);
    expect(
      (await lender.query(api.debts.listForGroup, { groupId }))[0].currency,
    ).toBe("USD");
    expect((await lender.query(api.stats.mine, {}))[0].borrowed).toBe(5000);
    expect((await borrower.query(api.stats.mine, {}))[0].lent).toBe(5000);
  });

  test("leaving and deleting the group preserves private totals, even for legacy debts", async () => {
    const { t, groupId, lender, borrower } = await setup();
    await t.run((ctx) =>
      ctx.db.insert("debts", {
        groupId,
        lenderId: "lender",
        borrowerId: "borrower",
        amount: 70000,
        status: "settled",
        respondedAt: Date.UTC(2025, 0, 1),
      }),
    );
    await lender.mutation(api.groups.leave, { groupId });
    await borrower.mutation(api.groups.leave, { groupId });
    expect(await t.run((ctx) => ctx.db.get(groupId))).toBeNull();
    expect(await t.run((ctx) => ctx.db.query("debts").collect())).toEqual([]);
    expect((await lender.query(api.stats.mine, { year: 2025 }))[0].lent).toBe(
      70000,
    );
    expect(
      (await borrower.query(api.stats.mine, { year: 2025 }))[0].borrowed,
    ).toBe(70000);
    await backfill(t);
    expect((await lender.query(api.stats.mine, {}))[0].lentCount).toBe(1);
  });

  test("unknown currencies stay unknown and never get combined into monetary totals", async () => {
    const { t, groupId, lender, borrower } = await setup(null);
    const debtId = await borrower.mutation(api.debts.owe, {
      groupId,
      lenderId: "lender",
      amount: 1000,
    });
    await expect(
      lender.mutation(api.groups.update, { groupId, currency: "USD" }),
    ).rejects.toThrow("no qaryz");
    await lender.mutation(api.repayments.record, { debtId, amount: 1000 });
    await lender.mutation(api.groups.update, { groupId, currency: "USD" });
    await backfill(t);
    expect(
      (await lender.query(api.debts.listForGroup, { groupId }))[0].currency,
    ).toBeNull();
    expect(await lender.query(api.stats.mine, {})).toEqual([]);
    await borrower.mutation(api.debts.owe, {
      groupId,
      lenderId: "lender",
      amount: 2000,
    });
    expect((await lender.query(api.stats.mine, {}))[0].lent).toBe(2000);
  });

  test("backfill continues across pages and retries without double counting", async () => {
    const { t, groupId, lender } = await setup();
    await t.run(async (ctx) => {
      for (let i = 0; i < 105; i++) {
        await ctx.db.insert("debts", {
          groupId,
          lenderId: "lender",
          borrowerId: "borrower",
          amount: 100,
          status: "settled",
          respondedAt: Date.UTC(2025, 0, 1),
        });
      }
    });
    await backfill(t);
    await backfill(t);
    expect(await lender.query(api.stats.mine, { year: 2025 })).toEqual([
      {
        currency: "KZT",
        lent: 10500,
        borrowed: 0,
        lentCount: 105,
        borrowedCount: 0,
      },
    ]);
  });
});
