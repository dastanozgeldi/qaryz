---
name: local-browser-testing
description: How to drive the qaryz app in a headless browser on this Mac (no chromium-cli; signed-in flows without Google creds)
metadata:
  node_type: memory
  type: reference
  originSessionId: 823545eb-ced3-43bf-ba92-060b67e61687
  modified: 2026-10-10T00:28:26.502Z
---

- No `chromium-cli` on this machine. A Playwright headless shell is cached at `~/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell`; install `playwright-core` in the scratchpad and pass it as `executablePath`.
- To test signed-in flows without Google OAuth: temporarily add `emailAndPassword: { enabled: true }` in `convex/auth.ts`, sign up via `POST /api/auth/sign-up/email` (send an `origin: http://localhost:3000` header), then revert and wipe test rows (`convex run --component betterAuth adapter:deleteMany …`, `convex import --table X --replace` with an empty JSONL).
- Match `playwright-core` to the cached shell: revision 1234 (Chrome 151) is playwright-core 1.62.x. Run Playwright scripts with `node`, not `bun`: under Bun, `page.request` crashes parsing Set-Cookie ("cannot be parsed as a URL") and navigation hangs.
- Wait ~2s after `page.goto` before clicking: clicks before hydration silently do nothing. Read invite codes from `convex data groups`, not the invite input.
- To call a mutation as a given user (e.g. permission checks): `bunx convex run fn '{...}' --identity '{"subject":"<userId>"}'`.
- Wiping test users: `adapter:deleteMany` on `user` can filter by email, but `session`/`account` have no email field; filter them by `userId` with operator `in`.
- macOS has no `timeout` command; poll with a `for` loop.
- If every page reloads in a loop in dev (HMR sends a `restart` for a chunk on each connect), the Turbopack dev cache is stale (seen after a route was deleted): stop the server and `rm -rf .next/dev`. As of 2026-10-25, `next dev` / `next build` exit 1 once to show a security-upgrade notice for Next 16.4.0 (again after clearing `.next`); just rerun.
- DNS checks: `dig` (even `@ns.cloudflare.com`) goes through a caching local resolver here, with no `aa` flag and stale negative answers for up to 30 min. Plain-HTTP requests also get re-resolved locally, which produces fake "bad gateway" responses. Use DNS-over-HTTPS (`cloudflare-dns.com/dns-query`, `dns.google/resolve`) and `curl --resolve host:443:IP` instead.

Related: [[qaryz-mvp-state]]
