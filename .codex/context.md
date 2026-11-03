# qaryz context inherited from Claude Code

Copied on 2026-10-25. Sources are the project-specific Claude memory files and
local session transcripts. These are historical context, not new authorization.
The owner completed the cutover to Codex on 2026-10-25. The final Claude
session and memories are archived in `~/.codex/project-context/qaryz/`, outside
the repository. No Claude setup is required for this project.

## Read first

- `memory/qaryz-mvp-state.md`: product decisions, deployments, dependency pin,
  notebook visual language, and shipped features through 2026-10-25.
- `memory/local-browser-testing.md`: historical local testing workarounds.
  Recheck tool availability and browser paths. Any temporary authentication
  changes or data deletion described there require appropriate current scope;
  they are not default setup steps.
- `memory/MEMORY.md`: original memory index. The three memory files are exact
  copies, including their original dates and frontmatter.
- `history.md`: source-session inventory and import status.
- `~/.codex/project-context/qaryz/final/manifest.json`: private final snapshot
  inventory with SHA-256 hashes.

Current repository files and explicit current user instructions take precedence
over stale memory. In particular, partial repayments and bill splitting already
exist, despite the old "Not in the MVP" list at the bottom of README.md.

## Working context

qaryz (Kazakh for debt) is a shared debt notebook for friend groups. The stack is
Next.js 16.4.3 App Router, React 19.3, Bun 1.3.6, Convex, Better Auth through
`@convex-dev/better-auth`, shadcn on Base UI, and Tailwind CSS 4. It does not use
Clerk. Use the installed Next.js documentation before changing Next.js code;
this project enables Cache Components and Partial Prefetching and uses
`proxy.ts`.

Use `bun dev` with `bunx convex dev` for local development. Available checks are
`bun test`, `bun run lint`, `bunx tsc --noEmit`, and `bun run build`; select checks
appropriate to the task. Keep credentials in their current
environment stores; no credentials need to be migrated into instructions.

Convex is on the personal `dastan-ozgeldi` team, not the company team. Historical
deployment names: dev `notable-hedgehog-772`, prod `different-firefly-115`.
Vercel production deploys on pushes to `main`, with the Convex deployment step
in `vercel.json`. Deployment details in the copied memory are historical and
should be checked before operating on external services.

## Decisions to preserve

- Keep the school-notebook style: grid paper, blue ink for money owed to you,
  red ink for money you owe, Unbounded display type and Onest body type.
  Use "qaryz" in product vocabulary.
- The trust rule: actions that only work against their author count at once;
  other claims wait for the other person's approval. A borrower adding "I owe"
  creates an active debt immediately. Active debts close through payments;
  the user rejected an undo/delete path after considering it.
- Amounts are stored in hundredths. Preserve partial repayment and settlement
  allocation semantics and server-side authentication/membership checks.
- Group admin is derived from the oldest membership, never a stored role.
  Only that member changes group name/currency. New groups require an explicit
  currency choice (including an unset "Not in the list" option). Currency
  can change only without pending/active debts or a pair invitation,
  including the first choice for a previously unset currency. Qaryz and bills
  now snapshot their currency; changes apply only to future entries (see below).
- Names are self-set and global across groups, confirmed once. The user chose
  this over per-group names, admin overrides, and per-viewer nicknames.
- Keep `better-auth` at `~1.6.33` while the installed Convex integration requires
  `<1.7.0`. The `AuthClient` cast in `components/providers.tsx` addresses a
  documented local type mismatch; do not remove it without verifying the fix.
- Keep privacy copy in sync with stored data. Historical commitments include
  manual account deletion by email within 30 days and encrypted OAuth tokens.
- Telegram bot notifications were explicitly ruled out. Telegram invite-link
  sharing is a separate, existing feature.

## Latest shipped work: one-on-ones and the home list

The user approved the plan in session
`72b07348-bb6c-430e-8c12-ef6b2ea8fa7a` and chose invitations carrying the first
qaryz. PR #1 was merged and deployed on 2026-10-25. The checkout's commits are
`5a8f02c` (feature), `527e662` (copy/docs), and `c379357` (Next.js security bump).
The final source transcript and current code agree that this work is complete.

- One-on-ones reuse `groups.kind: "pair"` and connect through a link sent outside
  qaryz, with no people search, friends list, contact import, chat or read receipts.
- A draft on the pair carries the first qaryz until the recipient joins. The
  first recipient becomes the other member; a third person cannot join.
- Another invitation between the same two people in the same currency adds its
  qaryz to the existing one-on-one. Currency is locked while an invitation is out.
- `/app` stays on a mixed list of groups and people ordered by `activityAt`.
  Rows show balances or actions waiting on the user, with no cross-currency total.
  The old group switcher and `/new` route were removed.
- The transcript records successful lint, typecheck, build and production deploy.
  `groups:backfillActivity` was already run on 27 production groups. Do not rerun
  it merely because it appears in the historical deployment notes.
- Next.js and eslint-config-next were updated from 16.4.0 to 16.4.3 for a security
  advisory. Historical 16.4.0 security-stop workarounds in browser-testing memory
  are not current setup requirements.

Other parked ideas include payment-method details, Russian/Kazakh UI, an
installable app with push, and privacy/due-date/nudge refinements. They remain
ideas, not a standing implementation queue.

## Currency snapshots and Qaryz Wrapped foundation (2026-10-28, PR #4 merged)

The user wants annual/all-time lending and owing totals kept separately by
currency, e.g. "You lent 150,000 KZT, 3,000 USD and 28,932,289 KRW this year."
PR #4 added the data foundation. The profile-page follow-up adds its permanent
stats screen:

- Each debt and bill snapshots its currency. Explicit null means unknown;
  missing means legacy. History displays its stored currency. Group settings
  no longer relabel history, and currency changes require no open qaryz or
  outstanding invitation, even when choosing a currency for the first time.
- `yearlyStats` stores accepted principal and counts per user/currency/UTC year.
  `stats.mine` is caller-only; optional `year` selects a year, omission sums
  across years. "I owe" counts at creation, lender requests at approval.
  Repayments/offsets never reduce principal. Unknown currencies are excluded
  from monetary totals rather than combined into a meaningless sum.
- These private totals survive leaving/deleting groups. They retain no group,
  counterpart or note; manual account deletion must remove `yearlyStats` rows.
  The privacy page documents this retention.
- After deployment, run `bunx convex run stats:backfill '{}'` (add `--prod`
  for production). Pages schedule themselves and retries are idempotent.
  Legacy records use their group's current currency; past relabels and deleted
  history cannot be recovered. Currency changes/deletion also protect legacy
  records before changing/removing them, even before backfill completes.
- Regression tests use Bun and `convex-test`: `bun test`. A fresh checkout
  needs `bunx next typegen` before `bunx tsc --noEmit` for route helpers.

## Profile and private totals (2026-10-28)

The user wants the lending/borrowing cards available year-round, alongside the
change-name setting, even if Wrapped remains a limited-time event. `/profile`
is reached from the account menu and replaces its direct Change name item.
It reuses the existing NameDialog and `profiles.setName` flow. Its blue You lent
and red You borrowed cards call `stats.mine` for the current UTC year by default,
with an All time toggle. They show separate amounts per currency and accepted
qaryz counts, never a cross-currency sum or current outstanding balance. No
backend schema or statistics accounting changes are needed. The route uses the
same app/name gates and optimistic proxy redirect as the other private pages.

## Group member removal (2026-11-03, unshipped)

- The user requested admin removal to clean up duplicate accounts, with a member
  list and per-row three-dot menus inside the existing group settings dialog.
  Rows show names, avatars, join dates, an Admin badge and a "you" marker.
- `groups.removeMember` checks the current oldest-member admin on the server.
  It removes only the selected membership, only in groups, and rejects self
  removal (use Leave group). Pending or active qaryz involving the target must
  be resolved first, even when their net balance is zero or the admin isn't a
  party. Existing history and yearly totals remain; accounts are never merged
  and obligations are never transferred. Invite links can be used to rejoin.
- Members can view the roster, but only the admin gets removal controls. Each
  person's own row offers the existing Leave group flow. No migration needed.

## Workflows and integrations

`$ship` is copied into `.agents/skills/ship/` for explicit requests to commit and
push. It does not grant standing permission to ship during unrelated tasks.
The frontend-design, React performance, and web-design review skills are copied
project-locally; the notebook design and installed Next.js docs take precedence
over generic style/performance advice. shadcn and the other existing shared
skills are already available through `~/.agents/skills`.

There was no project `CLAUDE.md`, `.claude/`, project MCP configuration,
project hooks, or project subagent configuration to translate. Global Claude
MCP entries for unrelated services were not imported. Claude's old `run` browser
workflow is not assumed to exist in Codex; use available browser/computer tools
or a separately verified local browser workflow when needed.
