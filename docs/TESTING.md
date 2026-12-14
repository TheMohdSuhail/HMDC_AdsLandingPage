# Testing

```bash
npm test                  # unit tests, no Firebase needed
npm run test:integration  # real Firestore + Auth emulators (Java 21+; firebase-tools downloads the emulator once)
npm run test:all          # everything
npm run typecheck && npm run lint && npm run build
```

Integration tests call the actual Next.js route handlers with real requests,
against the real Firestore and Auth emulators: real session cookies, real
transactions and the real security rules. Nothing is mocked except one test that
simulates an analytics outage on purpose.

## Last recorded run (before packaging, 12 Dec 2026)

| Check | Result |
|---|---|
| `tsc --noEmit` (strict) | 0 errors |
| ESLint (next core-web-vitals + TS) | 0 errors, 0 warnings |
| `next build` | success |
| Unit tests | 47 passed |
| Integration tests (emulators) | 45 passed |
| **Total** | **92 passed, 0 failed** |

## Mapping to the specification's test list

| # | Requirement | Test |
|---|---|---|
| 1–8 | Number add / edit / delete / unsafe-delete protection / activate / deactivate / phone validation / default number | `integration/numbers.test.ts`, `unit/phone.test.ts` |
| 9–15 | Multiple campaigns, slug generation & uniqueness, different numbers, reassignment, same URL uses latest assignment, activate/deactivate | `integration/campaigns.test.ts`, `unit/resolve.test.ts` |
| 16–24 | Every redirect scenario incl. missing/invalid/disabled campaign, disabled/missing number, missing default, invalid destination, message encoding | `integration/redirect.test.ts`, `unit/resolve.test.ts` |
| 25 | Mobile redirection | `redirect.test.ts` (iOS Safari, Android Chrome, Facebook in-app and desktop user agents) + manual browser run below |
| 26–27 | Unauthorized admin access / API requests (no cookie, forged cookie, inactive admin, revoked session, wrong role, CSRF) | `integration/security.test.ts` |
| 28 | Public API exposes no phone data | `security.test.ts`, `unit/public-config.test.ts` |
| 29 | Arbitrary number injection | `redirect.test.ts`, `unit/schemas.test.ts` |
| 30 | Invalid payloads | `security.test.ts`, `unit/schemas.test.ts` |
| 31 | Rate limiting | `security.test.ts`, `unit/misc.test.ts` |
| 32 | Direct unauthorized Firestore writes | `security.test.ts` (rules loaded into the emulator, anonymous and signed-in clients) |
| 33–35 | PageView / ViewContent / click (Contact) tracking | `integration/analytics.test.ts` |
| 36 | Duplicate event prevention | `analytics.test.ts` |
| 37–38 | Campaign and number attribution | `analytics.test.ts`, `integration/scale.test.ts` |
| 39 | Unique visitor estimation | `analytics.test.ts` |
| 40 | Date filtering | `analytics.test.ts`, `unit/misc.test.ts` |
| 41 | CSV export (escaping, formula injection, UTF-8 BOM) | `analytics.test.ts`, `unit/csv.test.ts` |
| 42–46 | 35 numbers, 35 campaigns, reassignment, same URL → new number, analytics correct | `integration/scale.test.ts` |
| 47 | Redirect still works when analytics fails | `integration/redirect-tracking-failure.test.ts` |

## Manual browser run (headless Chrome against the emulators)
- Mobile landing page (390×844): portrait, heading and WhatsApp button visible on the first screen; sticky button appears after scrolling.
- Tapping the button opened `wa.me/<assigned number>?text=…`.
- Changing the campaign's number from the **dashboard UI** switched the same URL to the new number.
- `/admin/*` without a session redirected to `/admin/login`; signing in through the login page worked.
- No browser console errors on the landing, privacy and inactive-campaign pages.

## Not covered by automated tests (verify in production)
- **Meta Pixel and GA4 in the browser:** the loading logic is in place, but firing can only be confirmed with a real Pixel ID (Meta Events Manager → Test events) and GA4 DebugView. Use the checklist in `DEPLOYMENT.md`.
- **Image upload to Firebase Storage:** file validation is unit-tested; the actual upload needs a real bucket.
- **Password reset emails:** sent by Firebase; check delivery once in production.
- **Real WhatsApp app hand-off** on physical iOS/Android devices.
