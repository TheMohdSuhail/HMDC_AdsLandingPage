# Deployment (Vercel + go.herbalmaza.com)

## 1. Push the code
Put the project in a private GitHub repository (the `.gitignore` already excludes
secrets and build output).

## 2. Create the Vercel project
1. https://vercel.com/new → import the repository. Framework: **Next.js** (auto-detected). Node.js **20.9+** (22 recommended).
2. Add every variable from [ENVIRONMENT_VARIABLES.md](ENVIRONMENT_VARIABLES.md) for **Production**.
3. Deploy.

## 3. Custom domain
1. Vercel → Project → **Settings → Domains → Add** `go.herbalmaza.com`.
2. At your DNS provider for `herbalmaza.com`, add the record Vercel shows (normally `CNAME go → cname.vercel-dns.com`). HTTPS is issued automatically.
3. Firebase Console → Authentication → Settings → **Authorized domains** → add `go.herbalmaza.com`.
4. Make sure `APP_URL` / `NEXT_PUBLIC_APP_URL` are `https://go.herbalmaza.com`, then redeploy.

## 4. Meta setup
- **Domain verification:** Meta Business Settings → Brand Safety → Domains → add `herbalmaza.com` (covers `go.`) so Pixel events are attributed to your business.
- Use `https://go.herbalmaza.com/?campaign=<slug>` as each ad's website URL (copy it from the Campaigns page).
- Keep landing page copy factual: Meta reviews destination pages, and health-related claims are a common cause of ad rejection.

## 5. Recommended Vercel hardening
- **Firewall → Rate limiting rule**: e.g. 60 requests/minute per IP on `/api/public/*`. The app's own limiter is per server instance; this makes it global.
- **Deployment Protection** on Preview deployments, so preview URLs are not public.

## 6. Production verification checklist
Run through this after the first deploy and after any change to environment variables.

- [ ] `https://go.herbalmaza.com/` loads with your branding on a phone.
- [ ] `/admin/numbers` without signing in redirects to `/admin/login`.
- [ ] Sign in as the Super Admin; Overview shows real counts (0 is fine).
- [ ] Add one test number you can receive messages on; set it as **default**.
- [ ] `https://go.herbalmaza.com/?campaign=anything` → tap the button → WhatsApp opens to the default number with the global message.
- [ ] Create campaign `test01` assigned to number A → open `/?campaign=test01` on a phone → WhatsApp opens to A with the campaign message.
- [ ] Reassign `test01` to number B in the dashboard → open the same URL again → WhatsApp opens to B.
- [ ] Deactivate `test01` → the URL shows “This offer is no longer active” (or goes to its fallback, per policy).
- [ ] Analytics shows the visits and clicks under `test01` and under the correct numbers.
- [ ] Download each CSV export and open it in Excel.
- [ ] If the Pixel is enabled: Meta Events Manager → Test events shows PageView, ViewContent and Contact (after accepting the consent banner), each once.
- [ ] Open the campaign URL inside the Facebook and Instagram apps (send it to yourself in Messenger) and tap the button.
- [ ] Delete the test campaign and test number (or reassign).
