# Environment variables

Set these in `.env.local` locally and in **Vercel → Project → Settings → Environment
Variables** for Production (and Preview if you use it). After changing a
`NEXT_PUBLIC_*` value on Vercel you must **redeploy**, because those are built into
the browser bundle. Server variables apply on the next deployment as well.

| Variable | Secret? | Required | Where it comes from |
|---|---|---|---|
| `APP_URL` | no | yes | `https://go.herbalmaza.com` |
| `NEXT_PUBLIC_APP_URL` | no | yes | same as `APP_URL` |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | no* | yes | Firebase web app config |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | no | yes | Firebase web app config |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | no | yes | Firebase web app config |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | no | yes | Firebase web app config |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | no | yes | Firebase web app config |
| `FIREBASE_ADMIN_PROJECT_ID` | no | yes | service-account `project_id` |
| `FIREBASE_ADMIN_CLIENT_EMAIL` | **yes** | yes | service-account `client_email` |
| `FIREBASE_ADMIN_PRIVATE_KEY` | **yes** | yes | service-account `private_key` |
| `FIREBASE_STORAGE_BUCKET` | no | yes (uploads) | usually equal to the public bucket |
| `SESSION_MAX_AGE_DAYS` | no | no | 1–14, default 5 |
| `ADMIN_ALLOWED_ORIGINS` | no | no | extra origins for admin APIs, comma-separated |
| `ANALYTICS_TIMEZONE` | no | no | default `Asia/Kolkata` |
| `ANALYTICS_COUNTER_SHARDS` | no | no | default 5 |
| `ANALYTICS_EVENT_RETENTION_DAYS` | no | no | default 400 |
| `NEXT_PUBLIC_DEFAULT_META_PIXEL_ID` | no | no | starting value only; the dashboard setting wins |
| `NEXT_PUBLIC_DEFAULT_GA_ID` | no | no | starting value only |
| `RATE_LIMIT_*_PER_MINUTE` | no | no | see `.env.example` |

\*The Firebase web API key identifies the project; it is designed to be public.
Security comes from the rules and server checks, not from hiding it.

### The private key on Vercel
Paste the value **exactly as in the JSON**, including `-----BEGIN PRIVATE KEY-----`
and the `\n` sequences, without surrounding quotes in the Vercel UI. The app converts
`\n` to real newlines. If login fails with “Firebase Admin is not configured” or a
PEM error, re-paste this value.

### Never
- prefix a secret with `NEXT_PUBLIC_`
- commit `.env.local` or the service-account JSON (`.gitignore` already excludes `.env*` except `.env.example`)
- set `FIRESTORE_EMULATOR_HOST` / `FIREBASE_AUTH_EMULATOR_HOST` in production
