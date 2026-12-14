# Herbal Maza — Dynamic WhatsApp Landing Page & Number Management

One landing page (`go.herbalmaza.com`) + one admin dashboard + unlimited WhatsApp
numbers + campaign-wise number assignment, for Dr. Yunus Malik / Herbal Maza
Facebook & Instagram ads.

```
Ad click → https://go.herbalmaza.com/?campaign=december01
        → landing page (content from Firestore, no phone number in the page)
        → "Chat on WhatsApp" → /api/public/whatsapp-redirect?campaign=december01
        → server reads the LATEST campaign → number assignment, validates it,
          applies the fallback policy, records the click
        → 302 to https://wa.me/<number>?text=<message>
```

Change a campaign's number in the dashboard and the **same URL** uses the new
number on the very next click — no code change, no redeploy.

## Stack
Next.js 16 (App Router, TypeScript strict, Tailwind 4) · Firebase Auth ·
Cloud Firestore · Firebase Storage · Firebase Admin SDK · Zod · Recharts · Vitest ·
Vercel.

## Quick start (local, no real Firebase needed)

```bash
npm install
npx firebase emulators:start --only firestore,auth --project demo-herbalmaza   # terminal 1
cp .env.example .env.local    # then set the emulator lines at the bottom, FIREBASE_ADMIN_PROJECT_ID=demo-herbalmaza
npm run create-admin -- --email you@herbalmaza.com --password "choose-a-long-one"
npm run dev                                                                      # terminal 2
```

Open http://localhost:3000/admin/login.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run typecheck` / `lint` | TypeScript strict check / ESLint |
| `npm test` | Unit tests (no Firebase needed) |
| `npm run test:integration` | Integration tests against the real Firestore + Auth emulators (needs Java 21+) |
| `npm run test:all` | Both |
| `npm run create-admin -- --email …` | Controlled creation of the first Super Admin |

## Documentation
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — data model, number selection & fallback, analytics design
- [docs/FIREBASE_SETUP.md](docs/FIREBASE_SETUP.md) — creating the Firebase project, rules, indexes, TTL
- [docs/ENVIRONMENT_VARIABLES.md](docs/ENVIRONMENT_VARIABLES.md) — every variable and where it comes from
- [docs/ADMIN_SETUP.md](docs/ADMIN_SETUP.md) — first admin account, roles, inviting staff
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — Vercel, custom domain, production verification checklist
- [docs/SECURITY.md](docs/SECURITY.md) — threat model and controls
- [docs/TESTING.md](docs/TESTING.md) — what is tested and how to run it
