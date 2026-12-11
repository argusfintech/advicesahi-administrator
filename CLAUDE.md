# CLAUDE.md — AdviceSahi Administrator (admin.advicesahi.com)

## Purpose

The internal admin dashboard for AdviceSahi. Staff use it to see platform
analytics, review advisors, look up clients and their reports and policies,
manage advisor subscriptions, and read support and policy-import tickets.
It is the most sensitive surface in the platform, so every rule below is
mandatory.

## Where it runs and what it connects to

- **UI:** this repo (Next.js 14, App Router). Intended host: `admin.advicesahi.com`.
  It is a separate app from the old web app on `dash.advicesahi.com`, which
  has its own unrelated `/admin` panel. Do not reuse that panel or its login.
- **Data:** the mobile/staging Supabase project `rrbmjiilxlkspsnhbpve`. This
  is where advisors, clients, leads, policies, reports, and tickets live.
- **Only path to data:** the `admin-api` edge function in that project. The UI
  never reads or writes tables directly.

```
Browser (admin UI)
  -> sign in with phone + SMS code (admin-otp "request": code sent only to
     numbers in admin_users, others told "not an administrator"; "verify":
     code checked on the server, session returned only for admins, 5 tries /
     15 min). Every page then calls admin-api whoami; non-admins are signed out.
  -> every call: POST admin-api with the user's access token
Admin-api (edge function, project rrbmjiilxlkspsnhbpve = prod)
  -> 1. valid session?
  -> 2. user in admin_users?  (deny by default)
  -> 3. rate limit
  -> 4. typed action, zod-validated input
  -> 5. reads/writes with the server's privileged key, then an audit row
```

Note: `rrbmjiilxlkspsnhbpve` is now named advicesahi-prod. It is the live
production project, not staging.

## Main features

1. **Dashboard:** summary cards.
   - Advisors: total, paid (active subscription), ghost.
   - Clients: total, matched (has a lead with an advisor), unmatched, with and without policies, with and without report.
   - Reports: total.
2. **Advisors:** list (name, city, category, listing status, plan, joined). Detail shows profile, subscriptions, clients (each opens the client), and recent support tickets.
3. **Subscription actions (advisor detail):**
   - Assign a complimentary subscription (tier + mandatory reason).
   - Set add-on lead credits (mandatory reason).
   - Cancel a subscription. The record is kept with status `cancelled` (mandatory reason).
4. **Clients:** searchable list (name, phone, date joined). Detail shows contact details (phone masked by default), reports, policies, advisors contacted (current and past), support tickets, and policy import tickets.
5. **Reports:** list and detail with the report content.
6. **IRDAI approvals** (`/irdai`, added 2026-11-28): advisors with an IRDAI number, pending first, licence document link when uploaded, phones masked. Approve (with a note) sets `advisor_profiles.verified`. Reject (note required) records the reason; rejected advisors are listed with it and can be approved later (added 2026-12-05, migration 0099). Changing the number later resets to pending (DB trigger). Advisors cannot set verified/rejected on their own row (guard trigger, 0099). Kanchan is emailed whenever a number is added or changed.
7. **BD role** (added 2026-12-07, migration 0100 in the mobile repo). BDs
   (business development) sign in here with the same phone OTP and land on
   `/bd`: Cockpit (today vs daily target, pipeline, stale leads, recent
   activity), Leads (add, CSV import, search, status filter), lead detail
   (log calls/demos/WhatsApp/objections, edit, stage, WhatsApp app link,
   raise ticket), Advisors (only advisors who signed up with one of their
   leads' phones, after the lead was added; counts, never client rows) and
   Tickets. A BD can't open any admin page (redirected to `/bd`) and
   admin-api refuses them. Their only data path is the `bd-api` function.
   Admins get **BD team** (`/bd-team`): per-BD stats, open tickets to
   resolve, closed tickets with their resolution note (added 2026-12-11), all BD leads with a DND toggle. Clicking a BD opens
   `/bd-team/[bdId]` (target, counts, every lead with status, filter and
   search); clicking a lead opens `/bd-team/lead/[id]` (pipeline steps with
   the date each was reached, lead notes, every activity with its notes in
   order, tickets, and the advisor it became with first payment date).
   **Field ops** (2026-12-08, migration 0102): BDs get a Field tab —
   Today (3 meetings/day pace, backlog, standup status, log a meeting with
   a live camera photo geotagged with GPS; always saved, with the distance
   from the branch recorded — never shown as "not verified"),
   Branch pipeline, Standup (AM/PM), My meetings (with proof photos), Team &
   coverage. Admins get /bd-team/field (team pace, pipeline, standups,
   latest meetings with photos) and a field section on each BD's page. BD accounts live in
   `bd_members`; the founder sends numbers and they're added server-side.

## Definitions (confirmed by founder)

- **Ghost advisor:** signed up more than 10 days ago and added zero clients in their first 10 days after signing up.
- **Matched client:** a client who has a lead with an advisor (has chosen an advisor).
- **Current advisor:** a lead that is not lost or expired.
- **Past advisor:** any other connection, including ones withdrawn or disconnected.

## Security rules (non-negotiable)

- Admin rights come only from the `admin_users` list in the staging project. Account type confers nothing.
- BD rights come only from an active `bd_members` row, and give access only
  through `bd-api` (own leads + advisors they brought in). Never add a BD to
  `admin_users`.
- The browser never holds a database service key. Only `admin-api` does.
- Sign-in is phone + SMS code (founder decision 2026-11-10, replacing phone +
  password). reCAPTCHA and MFA step-up were built, then paused the same day;
  `admin-login-captcha` is still deployed if they come back.
- Every read of client or advisor data writes an `admin_audit_log` row.
- Every change requires a written reason (5 or more characters), stored in the audit log.
- Changes never delete records. Cancelling sets a status.
- Phone numbers and policy numbers are masked by default.
- Admin pages send `no-store`, `noindex`, a strict CSP, and `frame-ancestors 'none'`.
- The API accepts requests only from its own origin allowlist (`localhost:3000` for development, `admin.advicesahi.com` for production).
- Secrets: no `SUPABASE_SECRET_KEY` or service key in this repo. Only the public publishable key is used in the UI. Never commit `.env.local`.
- Passwords are never written to code, migrations, or docs.
- 2026-11-29: the login page used to say "code sent" for any number and
  completed sign-in in the browser, so an app user could land on the empty
  admin shell (no data: admin-api always refused them). Fixed: non-admin
  numbers are rejected at the send step, the code is verified in admin-otp,
  and a valid code for a non-admin is revoked. No admin phone has a fixed
  test code on prod (checked). The old "verify_gate" action was removed once
  this build (3873efc) was live.

## Known constraints

- Admin login uses the staging project's Auth. Its phone number must not be
  a customer or advisor account. The current admin account is the founder's own number.
- Exception (founder decision 2026-12-07): the first two BDs, Joseph
  Sugirtharaj and Muralidharan Swaminathan, sign in with phones that are also
  their advisor accounts in the app.
  2026-12-11: Joseph removed as a BD at the founder's request (bd_members row
  deleted; he had no BD leads, activity, meetings or tickets). His advisor
  account is untouched. Prod now: 3 admins, 1 BD (Muralidharan).
- Last-opened tracking is not built. It was deferred by the founder.
- Support tickets and policy import tickets are read-only for now.

## Running locally

```
npm install
cp .env.example .env.local   # then set NEXT_PUBLIC_SUPABASE_ANON_KEY to the staging publishable key
npm run dev                  # http://localhost:3000
```

## Mobile layout

Below 900px wide the header collapses to the title and a ☰ button that
opens the links as a vertical menu (closes on page change); wide tables
scroll sideways instead of stretching the page (added 2026-12-07).

## Local testing against staging

`next.config.mjs` builds the CSP from `NEXT_PUBLIC_SUPABASE_URL` (falls back
to prod), so the UI can run locally against the staging branch
(`mgsdupznvgbawnkznljw`) using its test-OTP numbers. On Vercel the CSP is
unchanged (prod URL).

## Status

- Built: login, dashboard, advisors (list, detail, subscription actions, photos), clients (list, detail), reports (list, detail), security incidents, and the security headers.
- **Live since 2026-11-23** at `https://admin.advicesahi.com` (Vercel project
  `advicesahi-administrator`, team argusfintechs-projects, deploys from
  `main`). Hostinger DNS: CNAME `admin` → `1463912779b9f0a6.vercel-dns-016.com`
  plus a `_vercel` TXT verification record. Env vars: `NEXT_PUBLIC_SUPABASE_URL`
  (prod + preview), `NEXT_PUBLIC_SUPABASE_ANON_KEY` (prod). `vercel.json` pins
  the framework to Next.js; the project's preset had been "Other", which is
  why every deploy since 2026-10-05 failed. The URL env var was also an invalid
  value until 2026-11-23.
- `advicesahi-administrator.vercel.app` also serves the UI publicly, but
  admin-api and admin-otp only accept the two allowlisted origins, so login
  can't work there.
- Not yet built: the access gate in front of the host, and the external penetration test before real data is used.
