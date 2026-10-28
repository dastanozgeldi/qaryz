import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const debtStatus = v.union(
  // Created by the lender, waiting for the borrower to approve.
  v.literal("pending"),
  // Approved by the borrower, or added by them. Counts towards balances.
  v.literal("active"),
  // Rejected by the borrower.
  v.literal("declined"),
  // Fully paid back: confirmed repayments add up to the amount.
  v.literal("settled"),
);

export const repaymentStatus = v.union(
  // Recorded by the borrower, waiting for the lender to confirm.
  v.literal("pending"),
  // Counts towards the qaryz being paid back.
  v.literal("confirmed"),
  // The lender said they haven't received it.
  v.literal("rejected"),
);

export default defineSchema({
  groups: defineTable({
    // "pair" is a one-on-one: just two people, started by a link that
    // carries its first qaryz (`draft`). Missing means a group.
    kind: v.optional(v.union(v.literal("group"), v.literal("pair"))),
    // A one-on-one is named after the other person. Until they open the
    // link, it's what its maker calls them, which only the maker sees.
    name: v.string(),
    inviteCode: v.string(),
    // Who made the group. Not who runs it now: that's whoever has been a
    // member longest (`getAdmin` in access.ts).
    createdBy: v.string(),
    // An ISO code from currencies.ts. Missing on groups made before there
    // was a choice, and until the admin picks one.
    currency: v.optional(v.string()),
    // When money last moved here or someone joined (`touch` in ledger.ts),
    // so the home list can put the latest first. Missing means never since
    // it was kept: fall back to when the group was made.
    activityAt: v.optional(v.number()),
    // The qaryz a one-on-one's link carries, until the other person opens
    // it and it becomes a real one. `recordedBy` is what its maker is in it.
    draft: v.optional(
      v.object({
        recordedBy: v.union(v.literal("lender"), v.literal("borrower")),
        amount: v.number(),
        note: v.optional(v.string()),
      }),
    ),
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

  // What qaryz keeps about a person beyond their auth user. No row yet means
  // they haven't picked their name: Google's is only a first guess.
  profiles: defineTable({
    userId: v.string(),
    // When they last confirmed or changed their name (`profiles.setName`).
    nameSetAt: v.number(),
  }).index("by_user", ["userId"]),

  // A single "qaryz": `borrowerId` owes `lenderId` `amount`.
  debts: defineTable({
    groupId: v.id("groups"),
    lenderId: v.string(),
    borrowerId: v.string(),
    // Stored in hundredths (2 implied decimals) to avoid float drift, in
    // the stored currency.
    amount: v.number(),
    // Currency when written down. null means no currency was set; missing
    // means a legacy row awaiting backfill. Never follow later group changes.
    currency: v.optional(v.union(v.string(), v.null())),
    // Accepted principal has been processed for yearly totals. Unknown
    // currencies are deliberately skipped rather than summed together.
    statsRecorded: v.optional(v.boolean()),
    note: v.optional(v.string()),
    status: debtStatus,
    // Who added it. A lender's qaryz waits for the borrower to approve it; a
    // borrower's counts right away. Missing means the lender: borrowers
    // couldn't add their own at first.
    recordedBy: v.optional(v.union(v.literal("lender"), v.literal("borrower"))),
    respondedAt: v.optional(v.number()),
    // Sum of confirmed repayments, in hundredths. Missing means nothing has
    // been paid back yet; read it through `remaining()` in amounts.ts.
    repaid: v.optional(v.number()),
    settledAt: v.optional(v.number()),
    // Set when this qaryz is someone's share of a split bill.
    billId: v.optional(v.id("bills")),
  })
    .index("by_group", ["groupId"])
    .index("by_borrower_and_status", ["borrowerId", "status"])
    .index("by_lender_and_status", ["lenderId", "status"])
    .index("by_bill", ["billId"]),

  // A bill one person paid and split between several. Each other person's
  // share is an ordinary qaryz (`debts.billId`) that they approve on their
  // own; the payer's share is only recorded here.
  bills: defineTable({
    groupId: v.id("groups"),
    payerId: v.string(),
    total: v.number(),
    currency: v.optional(v.union(v.string(), v.null())),
    note: v.optional(v.string()),
    // The payer's own part of the total; 0 if they weren't part of it.
    payerShare: v.number(),
    // Everyone the bill was split between, including the payer if they
    // took part.
    shareCount: v.number(),
  }).index("by_group", ["groupId"]),

  // Private totals of accepted principal, per person, currency and UTC year.
  // No counterpart, note or group is retained here. These survive a group
  // being deleted; account deletion must remove the user's rows too.
  yearlyStats: defineTable({
    userId: v.string(),
    year: v.number(),
    currency: v.string(),
    lent: v.number(),
    borrowed: v.number(),
    lentCount: v.number(),
    borrowedCount: v.number(),
  }).index("by_user_and_year_and_currency", ["userId", "year", "currency"]),

  // Money paid back towards a qaryz, all at once or in parts. When the lender
  // records it, it's confirmed straight away; when the borrower does, the
  // lender has to confirm it. A borrower has at most one pending at a time.
  repayments: defineTable({
    debtId: v.id("debts"),
    groupId: v.id("groups"),
    lenderId: v.string(),
    amount: v.number(),
    recordedBy: v.union(v.literal("lender"), v.literal("borrower")),
    status: repaymentStatus,
    respondedAt: v.optional(v.number()),
    // "offset" when settling up cancelled it against money owed the other
    // way. Missing means an actual payment.
    kind: v.optional(v.union(v.literal("payment"), v.literal("offset"))),
    // Set on the repayments a settle-up spread across several qaryz.
    settlementId: v.optional(v.id("settlements")),
  })
    .index("by_debt", ["debtId"])
    .index("by_group", ["groupId"])
    .index("by_lender_and_status", ["lenderId", "status"]),

  // Settling up everything between two people in a group: what they owe each
  // other cancels out (`offset`), and the one who owes more pays the rest, or
  // part of it (`cash`). When confirmed, it's spread across their open qaryz,
  // oldest first, as repayments. A settle-up recorded by the payer with cash
  // in it waits for the receiver to confirm; anything else applies at once.
  settlements: defineTable({
    groupId: v.id("groups"),
    payerId: v.string(),
    receiverId: v.string(),
    offset: v.number(),
    cash: v.number(),
    recordedBy: v.union(v.literal("payer"), v.literal("receiver")),
    status: repaymentStatus,
    respondedAt: v.optional(v.number()),
  })
    .index("by_group", ["groupId"])
    .index("by_receiver_and_status", ["receiverId", "status"]),
});
