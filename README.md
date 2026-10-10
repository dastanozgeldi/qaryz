# qaryz

A shared debt notebook for friend groups. *Qaryz* (қарыз) is Kazakh for debt.

1. Sign in with Google and create a group, or open an invite link.
2. Share the invite link in your group chat (there's a Telegram button).
3. Once someone joins, **+ Add** a qaryz: who owes you, how much, and an optional note.
4. It shows up in their inbox (live, with a toast). It only counts once they **Approve**.
5. When it's paid back, they mark it paid and you confirm, or you mark it paid yourself. Paid qaryz are crossed out in History.

There's no currency handling on purpose: amounts are plain numbers in whatever the group agrees on.

## Stack

- **Next.js 16** (App Router, Cache Components, `proxy.ts`), Bun
- **Convex** for the database, real-time queries and mutations
- **Better Auth** through [`@convex-dev/better-auth`](https://labs.convex.dev/better-auth), with Google sign-in
- **shadcn/ui** on Base UI, Tailwind CSS 4

## Running it locally

The Convex project (`qaryz` on the `dastan-ozgeldi` team) and its dev deployment are already set up; `.env.local` points at it. `BETTER_AUTH_SECRET` and `SITE_URL` are set on the dev deployment.

**One thing is missing: Google OAuth credentials.**

1. In [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials), create an **OAuth client ID** of type *Web application*.
   - Authorized JavaScript origins: `http://localhost:3000`, `https://qaryz.com`
   - Authorized redirect URIs: `http://localhost:3000/api/auth/callback/google`, `https://qaryz.com/api/auth/callback/google`
2. Put the credentials on the Convex deployment (not in `.env.local`; the auth server runs inside Convex):

   ```bash
   bunx convex env set GOOGLE_CLIENT_ID <client-id>
   bunx convex env set GOOGLE_CLIENT_SECRET <client-secret>
   ```

Then run Convex and Next side by side:

```bash
bunx convex dev   # pushes convex/ and watches for changes
bun dev           # http://localhost:3000
```

## How it fits together

```
convex/
  schema.ts       groups, members, debts (a "qaryz" is a row in debts)
  auth.ts         Better Auth config (Google), keeps member names/avatars in sync
  groups.ts       create, join by invite code, preview, rename, reset link, leave
  debts.ts        add, approve/decline, cancel, repayment claim/confirm, inbox
  access.ts       signed-in and membership checks shared by every function
app/
  page.tsx                 landing
  sign-in/                 Google sign-in, returns to ?next=
  join/[code]/             invite page (works signed out, metadata for link previews)
  (app)/app/               sends you to your last group, or onboarding
  (app)/new/               create or join another group
  (app)/g/[groupId]/       the group: balance, people, activity
  api/auth/[...all]/       proxies Better Auth requests to Convex
proxy.ts                   optimistic cookie check for redirects
```

A qaryz moves through these statuses:

| Status     | Meaning                                    | Who can act                                                 |
| ---------- | ------------------------------------------ | ----------------------------------------------------------- |
| `pending`  | Lender added it, waiting on the borrower   | Borrower: approve or decline. Lender: cancel (deletes it).  |
| `active`   | Approved; counts towards balances          | Borrower: "I paid this back". Lender: confirm, "not yet", or mark paid back. |
| `declined` | Borrower said no                           | Only the two people involved can see it.                    |
| `settled`  | Paid back, confirmed by the lender         | Nothing; it's history.                                      |

Amounts are stored in hundredths (`4 500` → `450000`) so sums never drift. Everyone in a group can see its qaryz. Every Convex function checks that the caller is signed in and in the group.

## Deploying

1. **Convex production:** set the same variables on the prod deployment:

   ```bash
   bunx convex env set --prod BETTER_AUTH_SECRET "$(openssl rand -base64 32)"
   bunx convex env set --prod SITE_URL https://qaryz.com
   bunx convex env set --prod GOOGLE_CLIENT_ID <client-id>
   bunx convex env set --prod GOOGLE_CLIENT_SECRET <client-secret>
   ```

2. **Vercel:** import the repo, and in project settings:
   - Build command: `bunx convex deploy --cmd 'bun run build'`
   - Environment variables:
     - `CONVEX_DEPLOY_KEY`: a production deploy key from the Convex dashboard
     - `NEXT_PUBLIC_CONVEX_SITE_URL`: `https://<prod-deployment>.convex.site`
     - `NEXT_PUBLIC_SITE_URL`: `https://qaryz.com`

     (`NEXT_PUBLIC_CONVEX_URL` is filled in by `convex deploy`.)
   - Add `qaryz.com` as the domain.

## Not in the MVP (yet)

- Notifications outside the app (web push, or a Telegram bot that pings the group chat)
- Partial repayments, editing a qaryz, attaching receipts
- Splitting one bill across several people
- Simplifying debts across the group (A owes B, B owes C → A owes C)
- An optional per-group currency label
