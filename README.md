# qaryz

A shared debt notebook for friends, one at a time or as a group. *Qaryz* (қарыз) is Kazakh for debt.

1. Sign in with Google, say what your friends call you, and start: write down what one friend owes you and send them the link, create a group (with its currency), or open an invite link.
2. Share the link: a one-on-one's in a chat with that friend, a group's in your group chat (there's a Telegram button).
3. Once someone joins, **+ Add** a qaryz: who owes you, how much, and an optional note.
4. It shows up in their inbox (live, with a toast). It only counts once they **Approve**.
   When you're the one who owes, add it under **I owe** instead. It counts right away, with nothing to approve.
5. When it's paid back, they mark it paid and you confirm, or you mark it paid yourself. Paid qaryz are crossed out in History.

Home (`/app`) is one list of everyone you keep qaryz with, one-on-ones and groups mixed, where something last happened first. Each row says where you stand there, or, in bold with a dot, what's waiting on you. There's no total across rows, since each has its own currency.

**One-on-ones** are for a single friend who has nothing to do with your groups. You write down the first qaryz (they owe you, or you owe them), name them for yourself, pick the currency, and get a link. The link carries that qaryz: whoever opens it first becomes the other person, and the qaryz becomes a real one under the usual rule (yours to approve if they say you owe; counted at once if they owe you). The link then stops working for anyone else. Until it's opened, the maker can reset or delete it, and the currency is locked like it would be for an open qaryz. After that, a one-on-one works like a two-person group: add, split, pay back, settle up. It's named after the other person; the name the maker typed is only shown to them, and only until the link is opened. Opening a second link from someone you already have a one-on-one with, in the same currency, adds its qaryz to that one instead of making another. There's no way to find people in qaryz: you only ever connect through a link one of you sends.

Your name starts out as the one on your Google account, which can be anything, so qaryz asks you to confirm or change it before you get in. Open **Profile** from the account menu to change it later; it changes everywhere you keep qaryz, history included.

Each group has a currency (₸, ₩, $, …), picked when the group is made, and new qaryz use that currency, including in the field you type into. There's no conversion between currencies. Whoever has been in the group longest runs its settings, the name and the currency. The currency can only change while no qaryz in the group is open (and no one-on-one invitation is out). Each qaryz and split bill keeps the currency it was created with, so changing the group's currency affects future entries. Qaryz written without a currency keep showing bare numbers.

Group settings also lists the members, with join dates to tell duplicate accounts apart. The admin can use a member's three-dot menu to remove them after their pending and active qaryz are resolved. Removal revokes group access and keeps existing history and private yearly totals. It doesn't merge accounts or transfer qaryz, and the person can join again through an invite link. Your own menu offers Leave group instead. Member removal is only available in groups, not one-on-ones.

**Profile** (`/profile`) is also the year-round home for your **You lent** and **You borrowed** cards. Switch between the current UTC year and all time to see private totals and accepted qaryz counts. Each currency has its own amount; there's no conversion or combined total.

These cards use the **yearly totals per currency** built as the foundation for Qaryz Wrapped. `stats.mine({ year: 2026 })` returns lent/borrowed principal and counts by currency for the signed-in user; omit `year` for all-time totals. A qaryz counts in the UTC year it becomes accepted (approval, or creation for “I owe”), including shares of split bills. Pending and declined requests don't count. Repayments and offsets don't subtract from principal lent/borrowed. Amounts without a known currency are excluded from monetary totals.

These personal totals remain after leaving a group or after its last member leaves and the detailed history is deleted. They contain no group, counterpart or note. Account deletion must also delete the user's `yearlyStats` rows.

## Stack

- **Next.js 16** (App Router, Cache Components, `proxy.ts`), Bun
- **Convex** for the database, real-time queries and mutations
- **Better Auth** through [`@convex-dev/better-auth`](https://labs.convex.dev/better-auth), with Google sign-in
- **shadcn/ui** on Base UI, Tailwind CSS 4

## Running it locally

The Convex project (`qaryz` on the `dastan-ozgeldi` team) and its dev deployment are already set up, and `.env.local` points at it. Auth settings live on the Convex deployment, not in `.env.local`, because the auth server runs inside Convex. The dev deployment has `BETTER_AUTH_SECRET`, `SITE_URL=http://localhost:3000`, and the dev Google OAuth client's `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`.

Google sign-in uses two OAuth clients in the GCP project `qaryz-app`: a dev one allowing `http://localhost:3000/api/auth/callback/google`, and a prod one allowing `https://qaryz.com/api/auth/callback/google`.

Run Convex and Next side by side:

```bash
bunx convex dev   # pushes convex/ and watches for changes
bun dev           # http://localhost:3000
```

Checks: `bun test`, `bun run lint`, `bunx next typegen && bunx tsc --noEmit`, and `bun run build`.

## How it fits together

```
convex/
  schema.ts       groups, members, profiles, debts (a "qaryz" is a row in debts), repayments, settlements, bills, yearlyStats
  auth.ts         Better Auth config (Google), keeps member names/avatars in sync
  profiles.ts     set the name your groups see (confirmed once, before using the app)
  groups.ts       your list (groups and one-on-ones), create, start a one-on-one, join by link, preview, settings, remove members, reset link, leave
  debts.ts        add (as lender or borrower), approve/decline, cancel, list with payments and bills, inbox
  bills.ts        split a bill: one qaryz per person's share
  repayments.ts   pay back in full or in parts; borrower's payments need confirming
  settlements.ts  settle up everything between two people in one go
  ledger.ts       shared server helpers: open qaryz between two people, oldest-first allocation, `touch` for the list's order
  amounts.ts      remaining(), shared with the client
  stats.ts        private annual/all-time totals by currency; paginated legacy backfill
  statsLedger.ts  currency snapshots and once-only accepted-principal accounting
  currencies.ts   the currencies a group can pick, shared with the client
  access.ts       signed-in, membership and admin checks shared by every function
app/
  page.tsx                 landing
  sign-in/                 Google sign-in, returns to ?next=
  privacy/                 privacy policy (keep it in sync with what convex/ stores)
  join/[code]/             a group's invite or a one-on-one's link (works signed out, metadata for link previews)
  (app)/app/               your list of one-on-ones and groups, or onboarding when there's nothing yet
  (app)/profile/           your name and private lending/borrowing totals, this year or all time
  (app)/g/[groupId]/       a group or one-on-one: balance, people, activity
  api/auth/[...all]/       proxies Better Auth requests to Convex
proxy.ts                   optimistic cookie check for redirects
```

A qaryz moves through these statuses:

| Status     | Meaning                                    | Who can act                                                 |
| ---------- | ------------------------------------------ | ----------------------------------------------------------- |
| `pending`  | Lender added it, waiting on the borrower   | Borrower: approve or decline. Lender: cancel (deletes it).  |
| `active`   | Approved, or added by the borrower; what's left counts towards balances | Either side records a payment (see below). |
| `declined` | Borrower said no                           | Only the two people involved can see it.                    |
| `settled`  | Confirmed payments add up to the amount    | Nothing; it's history.                                      |

Who added a qaryz is in `debts.recordedBy` (missing on old rows means the lender). One trust rule runs through all of it: whatever only works against you counts at once, and everything else waits for the other person. So a borrower saying they owe someone needs no approval (`debts.owe` creates it `active`), and neither does a lender recording a payment. Once a qaryz counts, however it got there, only payments close it.

Paying back can happen in parts. Each payment is a row in `repayments`, and the qaryz keeps a running `repaid` total:

- **Lender records it:** confirmed right away, since it only lowers what they're owed.
- **Borrower records it:** `pending` until the lender confirms it or says "not yet" (`rejected`). A borrower can have one pending payment per qaryz, and the lender can't record past it, so the same money can't count twice.
- When `repaid` reaches the amount, the qaryz becomes `settled`.

**Splitting a bill** (`bills`) is for when one person paid for several. Each other person's share becomes an ordinary qaryz linked by `debts.billId`, which they approve on their own; the payer's share is only recorded on the bill. An equal split of a whole total uses whole units, with any leftover going to the payer. Because shares are ordinary qaryz, balances, paybacks and settling up need nothing special. The activity list folds a bill's shares into one entry; it's open while any share is, and cancelling the last pending share deletes the bill.

**Settling up** (`settlements`) closes out everything between two people in a group in one go. What they owe each other cancels out in full (`offset`), and whoever owes more pays the rest or part of it (`cash`). It's spread across their open qaryz oldest first, as repayments marked `kind: "offset"` or regular payments. Same trust rule: when the payer records it with cash in it, the receiver confirms or says "not yet"; when the receiver records it, or nothing but cancelling out happens, it applies at once. While anything between the two is waiting for an answer, neither paybacks nor settle-ups can be recorded.

A one-on-one is a row in `groups` with `kind: "pair"` (missing means a group), so every table and rule above applies to it unchanged. Until its link is opened, the qaryz it carries waits on the group as `draft`, and `groups.join` turns it into a debt (`joinPair`). Every change to money in a group, or someone joining, stamps `groups.activityAt` (`touch` in ledger.ts), which orders the home list.

Amounts are stored in hundredths (`4 500` → `450000`) so sums never drift. Everyone in a group can see its qaryz. Every Convex function checks that the caller is signed in and in the group.

## Deploying

After deploying the currency/statistics foundation, run `bunx convex run stats:backfill '{}' --prod` once (omit `--prod` for dev). It processes bounded pages and schedules the rest, snapshots legacy debt/bill currencies, and seeds accepted-principal totals without double counting on retries. Legacy rows can only use their group's current currency; prior currency changes and deleted history cannot be reconstructed. New entries always store their own currency. Group currency changes and group deletion also preserve legacy totals before altering or removing history, even if the backfill has not reached those rows yet.

Production runs on Vercel (project `qaryz`) against the Convex prod deployment `different-firefly-115`. Every push to `main` deploys; other branches don't (`git.deploymentEnabled` in `vercel.json`), since sign-in can't work on preview URLs anyway.

`vercel.json` sets the build command to `npx convex deploy --cmd 'bun run build'`, which pushes `convex/` to prod and then builds Next.js with `NEXT_PUBLIC_CONVEX_URL` filled in. It also redirects `www.qaryz.com` to `qaryz.com`.

What's configured outside the repo:

- **Convex prod env:** `BETTER_AUTH_SECRET`, `SITE_URL=https://qaryz.com`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (the prod OAuth client)
- **Vercel production env:** `CONVEX_DEPLOY_KEY` (prod deploy key named `vercel-production`), `NEXT_PUBLIC_CONVEX_SITE_URL=https://different-firefly-115.convex.site`, `NEXT_PUBLIC_SITE_URL=https://qaryz.com`
- **DNS (Cloudflare):** `CNAME @` and `CNAME www`, both to `c8d7811661a2e276.vercel-dns-017.com` and both DNS only (grey cloud), so Vercel can issue certificates

To rotate the deploy key:

```bash
bunx convex deployment token delete vercel-production --prod
bunx convex deployment token create vercel-production --prod > key.txt
vercel env rm CONVEX_DEPLOY_KEY production --yes
vercel env add CONVEX_DEPLOY_KEY production --sensitive < key.txt && rm key.txt
```

## Not in the MVP (yet)

- Notifications outside the app (web push, or a Telegram bot that pings the group chat)
- Partial repayments, editing a qaryz, attaching receipts
- Splitting one bill across several people
- Simplifying debts across the group (A owes B, B owes C → A owes C)
