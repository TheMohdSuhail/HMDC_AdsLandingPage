# Architecture

## Request flow

| Step | Where | Notes |
|---|---|---|
| Visitor opens `/?campaign=slug` | `src/app/(public)/page.tsx` (Server Component) | Loads settings + campaign from Firestore through `loadPublicConfig`. The response contains **no phone number, number id, notes or fallback details**. |
| Page view | `TrackingManager` → `POST /api/public/track` | Sends PageView + ViewContent with a random event id and an anonymous 24-hour session id. The server works out campaign and number ids itself. |
| Meta Pixel / GA4 | `TrackingManager` | Loaded once per page, only when enabled and (if the banner is on) after consent. PageView + ViewContent on load, Contact on CTA click. |
| CTA click | plain `<a href="/api/public/whatsapp-redirect?campaign=…">` | Synchronous navigation works in Facebook/Instagram in-app browsers, iOS Safari and Android. Pixel/GA calls are queued, never awaited. |
| Redirect | `src/app/api/public/whatsapp-redirect/route.ts` | Reads the latest data, runs the resolver, records the click (max 1.5 s, failures ignored), 302 → `wa.me`. |

## Number selection (`src/lib/whatsapp/resolve.ts`)

A pure function, fed fresh Firestore data on every click:

1. Active campaign + active, valid assigned number → that number.
2. No `campaign` parameter → default number.
3. Unknown slug → default number.
4. Inactive campaign → inactive page, unless the campaign's fallback policy sends it somewhere explicitly.
5. Assigned number disabled → never used; fallback policy decides.
6. No usable default number → friendly unavailable page.
7. Assigned number deleted/missing/invalid → treated as invalid; fallback policy decides.

Fallback policies per campaign: `inherit` (global setting), `default_number`,
`specific_number` (+ `fallbackNumberId`), `none` (show the page). A fallback number
is itself checked for active + valid before use. The destination can never come
from the request.

`distribution.mode` is stored on every campaign (`single` today). `round_robin`
and `weighted` are reserved names: the resolver is the single place to add them
later, and validation rejects them until then.

## Firestore collections

| Collection | Doc id | Purpose |
|---|---|---|
| `whatsapp_numbers` | auto | label, description, phoneNumber (digits, e.g. `919876543210`), countryCode, isActive, defaultMessage, internalNotes, audit fields |
| `campaigns` | auto | name, slug, assignedNumberId, content, images, themeConfiguration, metaPixelId, googleAnalyticsId, isActive, fallbackPolicy, fallbackNumberId, distribution, audit fields |
| `campaign_slugs` | the slug | `{ campaignId }` — makes slugs unique inside transactions and gives a 2-read lookup |
| `settings` | `global` | defaultNumberId, pixel/GA ids + toggles, siteConfiguration (branding, copy, theme, footer, policies, default fallback), consentConfiguration |
| `analytics` | event id (UUID) | raw events; `create()` makes repeated ids fail → no double counting; `expireAt` for TTL |
| `analytics_daily` | `date_campaign_number_sShard` | pre-aggregated counters: pageViews, uniqueVisitors, viewContents, whatsappClicks, redirectFailures, sources.{source} |
| `analytics_totals` | `campaign_<id>_sN` / `number_<id>_sN` | all-time totals for the tables |
| `analytics_visitors` | `date_campaign_session` | marks a session as already counted today (TTL 3 days) |
| `admin_users` | Firebase uid | email, role, isActive |
| `audit_log` | auto | who changed numbers, campaigns, settings, admins; exports |

Counters are **sharded** (default 5 shards) so a busy campaign does not hit
Firestore's ~1 write/second per-document limit. Dashboards read only
`analytics_daily` (one query per range), not raw events — this keeps reads and cost low.

## Analytics definitions
- **Landing page visits** = PageView events (bots such as `facebookexternalhit` are skipped).
- **Unique visitors (est.)** = first PageView per anonymous session id per campaign per day. Best-effort.
- **WhatsApp CTA clicks** = clicks recorded by the redirect endpoint (server-side only — the browser cannot report a click).
- **CTA click conversion rate** = clicks ÷ visits × 100. A click does not prove a WhatsApp message was sent.
- Clicks are attributed to the number the visitor was actually sent to, so reassignments show up correctly per number.

## Code layout
```
src/app/(public)        landing, privacy, terms, unavailable
src/app/admin           login + (dashboard) pages, server-side session gate in the layout
src/app/api/public      campaign, track, whatsapp-redirect
src/app/api/admin       numbers, campaigns, analytics, overview, settings, export, admin-users, uploads, me
src/app/api/auth        session (login → HttpOnly cookie, logout)
src/lib                 firebase, auth (guard, roles), validation (Zod), whatsapp (phone, resolver), rate-limit, utils
src/services            numbers, campaigns, settings, tracking (record, reports, export), admin-users, uploads, audit
src/proxy.ts            fast cookie-presence redirect for /admin (real checks happen server-side)
firebase/               firestore.rules, firestore.indexes.json, storage.rules
tests/unit, tests/integration
```
