# Security

## Principles
1. **The browser never chooses the destination.** The redirect endpoint reads the campaign → number assignment from Firestore and ignores any phone-like parameter. Only numbers that are active and valid by real numbering-plan metadata are ever used.
2. **The browser never touches Firestore.** Firestore rules deny all client reads/writes. All data flows through server routes using the Admin SDK, each doing its own authorisation.
3. **Public responses carry only what the page needs.** The public campaign API and landing HTML contain no phone numbers, number ids, internal notes, fallback configuration or admin data.

## Controls

| Area | Control | Where |
|---|---|---|
| Admin auth | Firebase email/password → server-verified ID token (must be < 5 min old) → Firebase **session cookie**: `HttpOnly`, `Secure` (production), `SameSite=Strict`, max 14 days | `src/app/api/auth/session` |
| Session checks | Every admin request: verify cookie signature **and revocation**, then `admin_users/{uid}` must exist, be active and have a valid role | `src/lib/auth/guard.ts` |
| Page protection | Server-side gate in the dashboard layout; `src/proxy.ts` is only a fast redirect | `src/app/admin/(dashboard)/layout.tsx` |
| RBAC | Super Admin / Admin / Manager / Analyst permission map, enforced in each API | `src/lib/auth/roles.ts` |
| CSRF | `SameSite=Strict` cookie **plus** `Origin` must match `APP_URL` on every non-GET admin request | `assertSameOrigin` |
| Logout / disable | Revokes refresh tokens; revoked cookies fail immediately | session DELETE, admin-users PATCH |
| Validation | Strict Zod schemas (unknown keys rejected), length limits, control-character stripping, hex colours, slug pattern, GA/Pixel id formats, image URLs limited to Firebase Storage or `/public` | `src/lib/validation/schemas.ts` |
| Phone numbers | `libphonenumber-js` (max metadata): country-specific validation, stored as international digits, re-checked at redirect | `src/lib/whatsapp/phone.ts` |
| Body size | JSON bodies capped (8–128 KB); uploads 2 MB | `readJson`, uploads |
| Uploads | Admin-only; JPG/PNG/WebP with **magic-byte check**; SVG refused; random file names; served from `branding/` | `src/services/uploads` |
| Rate limiting | Per-IP fixed window on public, track, redirect, login and admin routes. **Per instance** — add a Vercel Firewall rule for global limits | `src/lib/rate-limit` |
| Analytics integrity | Counters written only by the server; browser can report only PageView/ViewContent; event ids are unique (`create()`), so replays don't inflate counts; bots skipped | `src/services/tracking` |
| Errors | Visitors see friendly pages; APIs return `{code, message}` without stack traces; server logs are structured JSON without bodies or secrets | `src/lib/http` |
| Audit | Number, campaign, settings, admin and export actions written to `audit_log` with uid/email | `src/services/audit` |
| Headers | `X-Content-Type-Options`, `X-Frame-Options: DENY`, HSTS, `Referrer-Policy`, `Permissions-Policy`; `noindex` on admin and API | `next.config.ts` |
| Tracking privacy | Pixel/GA load only when enabled and, with the banner, after consent; no PII, phone numbers or message text are sent to Meta/Google | `src/components/landing` |

## Secrets
Only `FIREBASE_ADMIN_CLIENT_EMAIL` and `FIREBASE_ADMIN_PRIVATE_KEY` are secrets. They are
read only in `src/lib/firebase/admin.ts` (marked `server-only`, so importing it from
browser code fails the build). Rotate the key in Google Cloud → IAM → Service
accounts if it is ever exposed.

## Known limitations
- The in-app rate limiter is per serverless instance (see Vercel Firewall above).
- Unique visitors are an estimate from an anonymous 24-hour id; clearing storage or switching browsers counts as a new visitor.
- A CTA click is not proof that a WhatsApp chat started. Confirming conversations would need the WhatsApp Business Platform and is out of scope.
