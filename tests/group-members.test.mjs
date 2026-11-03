import { describe, expect, test } from "bun:test";
import { convexTest } from "convex-test";
import { api } from "../convex/_generated/api";
import schema from "../convex/schema";

const modules = {
  "../convex/_generated/server.ts": () => import("../convex/_generated/server"),
  "../convex/groups.ts": () => import("../convex/groups"),
  "../convex/debts.ts": () => import("../convex/debts"),
  "../convex/bills.ts": () => import("../convex/bills"),
  "../convex/repayments.ts": () => import("../convex/repayments"),
  "../convex/settlements.ts": () => import("../convex/settlements"),
  "../convex/stats.ts": () => import("../convex/stats"),
};

async function setup(kind) {
  const t = convexTest(schema, modules);
  const groupId = await t.run(async (ctx) => {
    const id = await ctx.db.insert("groups", {
      name: "Notebook",
      inviteCode: "notebook",
      createdBy: "admin",
      currency: "KZT",
      activityAt: 1,
      ...(kind ? { kind } : {}),
    });
    for (const userId of ["admin", "original", "duplicate"]) {
      await ctx.db.insert("members", {
        groupId: id,
        userId,
        name: userId === "admin" ? "Admin" : "Matyoqub",
      });
    }
    return id;
  });
  return {
    t,
    groupId,
    admin: t.withIdentity({ subject: "admin" }),
    original: t.withIdentity({ subject: "original" }),
    duplicate: t.withIdentity({ subject: "duplicate" }),
  };
}

describe("group member removal", () => {
  test("removes only the selected duplicate and revokes reads and writes", async () => {
    const { t, groupId, admin, duplicate } = await setup();
    await admin.mutation(api.groups.removeMember, { groupId, memberId: "duplicate" });
    const group = await admin.query(api.groups.get, { groupId });
    expect(group.members.map((member) => member.userId)).toEqual(["admin", "original"]);
    expect(group.adminId).toBe("admin");
    expect((await t.run((ctx) => ctx.db.get(groupId))).activityAt).toBeGreaterThan(1);
    expect(await duplicate.query(api.groups.get, { groupId })).toBeNull();
    expect(await duplicate.query(api.debts.listForGroup, { groupId })).toBeNull();
    expect(await duplicate.query(api.groups.mine, {})).toEqual([]);
    await expect(
      duplicate.mutation(api.debts.owe, { groupId, lenderId: "admin", amount: 100 }),
    ).rejects.toThrow("not a member");
    await expect(
      admin.mutation(api.debts.create, { groupId, borrowerId: "duplicate", amount: 100 }),
    ).rejects.toThrow("isn't in this group");
  });

  test("enforces admin authority, including against signed-out users and outsiders", async () => {
    const { t, groupId, admin, original } = await setup();
    const args = { groupId, memberId: "duplicate" };
    await expect(t.mutation(api.groups.removeMember, args)).rejects.toThrow("sign in");
    await expect(
      t.withIdentity({ subject: "outsider" }).mutation(api.groups.removeMember, args),
    ).rejects.toThrow("not a member");
    await expect(original.mutation(api.groups.removeMember, args)).rejects.toThrow("Only Admin");
    await expect(
      admin.mutation(api.groups.removeMember, { groupId, memberId: "admin" }),
    ).rejects.toThrow("Leave group");
    await expect(
      admin.mutation(api.groups.removeMember, { groupId, memberId: "outsider" }),
    ).rejects.toThrow("no longer");
    expect((await admin.query(api.groups.get, { groupId })).members).toHaveLength(3);
  });

  test("membership in another group does not make someone removable here", async () => {
    const { t, groupId, admin } = await setup();
    await t.run(async (ctx) => {
      const elsewhere = await ctx.db.insert("groups", {
        name: "Elsewhere", createdBy: "outsider", inviteCode: "elsewhere",
      });
      await ctx.db.insert("members", { groupId: elsewhere, userId: "outsider", name: "Other" });
    });
    await expect(
      admin.mutation(api.groups.removeMember, { groupId, memberId: "outsider" }),
    ).rejects.toThrow("no longer");
    expect(await t.run((ctx) => ctx.db.query("members").collect())).toHaveLength(4);
  });

  for (const status of ["pending", "active"]) {
    for (const side of ["lenderId", "borrowerId"]) {
      test(`blocks ${status} qaryz when the member is the ${side}`, async () => {
        const { t, groupId, admin } = await setup();
        // The admin is not a party to this qaryz.
        await t.run((ctx) => ctx.db.insert("debts", {
          groupId,
          lenderId: side === "lenderId" ? "duplicate" : "original",
          borrowerId: side === "borrowerId" ? "duplicate" : "original",
          amount: 100,
          status,
        }));
        const memberId = "duplicate";
        await expect(
          admin.mutation(api.groups.removeMember, { groupId, memberId }),
        ).rejects.toThrow("open qaryz");
        expect((await admin.query(api.groups.get, { groupId })).members).toHaveLength(3);
      });
    }
  }

  test("a zero net balance does not permit removing someone with open obligations", async () => {
    const { t, groupId, admin } = await setup();
    await t.run(async (ctx) => {
      for (const [lenderId, borrowerId] of [["original", "duplicate"], ["duplicate", "original"]]) {
        await ctx.db.insert("debts", { groupId, lenderId, borrowerId, amount: 100, status: "active" });
      }
    });
    await expect(
      admin.mutation(api.groups.removeMember, { groupId, memberId: "duplicate" }),
    ).rejects.toThrow("open qaryz");
  });

  test("pending repayment and settle-up claims cannot be bypassed by removal", async () => {
    const { groupId, admin, duplicate } = await setup();
    const debtId = await duplicate.mutation(api.debts.owe, {
      groupId, lenderId: "admin", amount: 1000,
    });
    await duplicate.mutation(api.repayments.record, { debtId, amount: 100 });
    const [withPayment] = await admin.query(api.debts.listForGroup, { groupId });
    const repaymentId = withPayment.repayments[0]._id;
    await expect(
      admin.mutation(api.groups.removeMember, { groupId, memberId: "duplicate" }),
    ).rejects.toThrow("open qaryz");
    await admin.mutation(api.repayments.reject, { repaymentId });
    await duplicate.mutation(api.settlements.create, { groupId, counterpartId: "admin", cash: 1000 });
    await expect(
      admin.mutation(api.groups.removeMember, { groupId, memberId: "duplicate" }),
    ).rejects.toThrow("open qaryz");
  });

  test("keeps settled bill history, payments and private totals; unrelated open qaryz do not block", async () => {
    const { t, groupId, admin, duplicate } = await setup();
    await admin.mutation(api.bills.create, {
      groupId, total: 2000,
      shares: [{ userId: "admin", amount: 1000 }, { userId: "duplicate", amount: 1000 }],
    });
    const [debt] = await duplicate.query(api.debts.listForGroup, { groupId });
    await duplicate.mutation(api.debts.approve, { debtId: debt._id });
    await admin.mutation(api.repayments.record, { debtId: debt._id, amount: 1000 });
    const pendingId = await admin.mutation(api.debts.create, { groupId, borrowerId: "duplicate", amount: 100 });
    await duplicate.mutation(api.debts.decline, { debtId: pendingId });
    await admin.mutation(api.debts.create, { groupId, borrowerId: "original", amount: 100 });
    const rows = () => t.run(async (ctx) => ({
      debts: await ctx.db.query("debts").collect(),
      bills: await ctx.db.query("bills").collect(),
      repayments: await ctx.db.query("repayments").collect(),
      stats: await ctx.db.query("yearlyStats").collect(),
    }));
    const before = await rows();
    await admin.mutation(api.groups.removeMember, { groupId, memberId: "duplicate" });
    expect(await rows()).toEqual(before);
    expect((await admin.query(api.debts.listForGroup, { groupId })).find((d) => d._id === debt._id).status).toBe("settled");
    expect((await duplicate.query(api.stats.mine, {}))[0].borrowed).toBe(1000);
  });

  test("admin authority passes to the oldest remaining member", async () => {
    const { groupId, admin, original } = await setup();
    await admin.mutation(api.groups.leave, { groupId });
    expect((await original.query(api.groups.get, { groupId })).adminId).toBe("original");
    await expect(
      admin.mutation(api.groups.removeMember, { groupId, memberId: "duplicate" }),
    ).rejects.toThrow("not a member");
    await original.mutation(api.groups.removeMember, { groupId, memberId: "duplicate" });
    expect((await original.query(api.groups.get, { groupId })).members).toHaveLength(1);
  });

  test("rejects removal in a one-on-one", async () => {
    const { groupId, admin } = await setup("pair");
    await expect(
      admin.mutation(api.groups.removeMember, { groupId, memberId: "duplicate" }),
    ).rejects.toThrow("only be removed from groups");
  });
});
