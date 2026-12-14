# Firebase setup

You need a Firebase project on the **Blaze** (pay-as-you-go) plan, because Cloud
Storage for new projects requires it. Expected cost at ad-landing-page volumes is
low; set a budget alert in Google Cloud Billing.

## 1. Create the project
1. https://console.firebase.google.com → **Add project** (e.g. `herbalmaza-whatsapp`). Google Analytics for Firebase is optional.
2. **Build → Firestore Database → Create database** → Production mode → region close to your visitors (e.g. `asia-south1` Mumbai).
3. **Build → Authentication → Get started → Sign-in method → Email/Password → Enable.** Leave every other provider off. If your project shows **Settings → User actions → Enable create (sign-up)**, turn it off. Either way, an account someone creates for themselves gets no dashboard access, because access requires an active record in `admin_users` that only a Super Admin (or the setup script) can create.
4. **Build → Storage → Get started** (same region).
5. **Authentication → Settings → Authorized domains** → add `go.herbalmaza.com` (and your Vercel preview domain if you will log in there).

## 2. Web app config (public values)
**Project settings → General → Your apps → Add app → Web.** Copy `apiKey`, `authDomain`,
`projectId`, `storageBucket`, `appId` into the `NEXT_PUBLIC_FIREBASE_*` variables.

## 3. Service account (secret)
**Project settings → Service accounts → Generate new private key.** From the JSON:
- `project_id` → `FIREBASE_ADMIN_PROJECT_ID`
- `client_email` → `FIREBASE_ADMIN_CLIENT_EMAIL`
- `private_key` → `FIREBASE_ADMIN_PRIVATE_KEY`

Store the JSON file somewhere safe and delete the download. Never commit it.

## 4. Deploy rules and indexes
```bash
npx firebase login
npx firebase use --add          # choose your project
npx firebase deploy --only firestore:rules,firestore:indexes,storage
```
- `firebase/firestore.rules` denies all direct browser access (the server uses the Admin SDK).
- `firebase/storage.rules` allows public reads of `branding/**` only; no browser writes.
- `firebase/firestore.indexes.json` creates the composite indexes and **TTL policies** for `analytics.expireAt` and `analytics_visitors.expireAt` (raw events auto-delete after `ANALYTICS_EVENT_RETENTION_DAYS`, default 400; aggregated daily counters are kept).

Index builds can take a few minutes; filtered analytics queries return an error until they finish.

## 5. Password reset email
**Authentication → Templates → Password reset**: set the sender name to “Herbal Maza” and,
optionally, a custom action URL domain. Reset links send admins back to `/admin/login`.
