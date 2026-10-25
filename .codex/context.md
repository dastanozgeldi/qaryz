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
`bun run lint`, `bunx tsc --noEmit`, and `bun run build`; select checks appropriate
to the task. There is no dedicated test script. Keep credentials in their current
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
  currency choice (including an unset "Not in the list" option). Once set,
  currency can change only without pending/active debts. Changing it relabels
  history; that is a known tradeoff.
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
