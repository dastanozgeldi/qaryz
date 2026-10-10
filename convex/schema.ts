import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const debtStatus = v.union(
  // Created by the lender, waiting for the borrower to approve.
  v.literal("pending"),
  // Approved by the borrower. Counts towards balances.
  v.literal("active"),
  // Rejected by the borrower.
  v.literal("declined"),
  // Paid back, confirmed by the lender.
  v.literal("settled"),
);

export default defineSchema({
  groups: defineTable({
    name: v.string(),
    inviteCode: v.string(),
    createdBy: v.string(),
  }).index("by_invite_code", ["inviteCode"]),

  // User ids are Better Auth user ids (`identity.subject`). Name and image are
  // copied from the auth user so lists don't need a lookup per row, and are
  // kept fresh by the user `onUpdate` trigger in auth.ts.
  members: defineTable({
    groupId: v.id("groups"),
    userId: v.string(),
    name: v.string(),
    image: v.optional(v.string()),
  })
    .index("by_group", ["groupId"])
    .index("by_user", ["userId"])
    .index("by_group_and_user", ["groupId", "userId"]),

  // A single "qaryz": `borrowerId` owes `lenderId` `amount`.
  debts: defineTable({
    groupId: v.id("groups"),
    lenderId: v.string(),
    borrowerId: v.string(),
    // Stored in hundredths (2 implied decimals) to avoid float drift. The
    // currency is whatever the group agrees on.
    amount: v.number(),
    note: v.optional(v.string()),
    status: debtStatus,
    respondedAt: v.optional(v.number()),
    // Set when the borrower says they paid it back; cleared if the lender
    // says they haven't received it.
    repaymentClaimedAt: v.optional(v.number()),
    settledAt: v.optional(v.number()),
  })
    .index("by_group", ["groupId"])
    .index("by_borrower_and_status", ["borrowerId", "status"])
    .index("by_lender_and_status", ["lenderId", "status"]),
});
