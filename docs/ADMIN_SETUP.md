# Admin accounts

There is **no public registration** and **no default password**.

## First Super Admin (one time)
With the production variables in `.env.local` on a trusted computer:

```bash
npm run create-admin -- --email owner@herbalmaza.com
```

The script creates the Firebase Auth user with a random password, grants
`super_admin` in `admin_users`, and prints a **one-time password-setup link**. Open it,
choose a strong password, then sign in at `https://go.herbalmaza.com/admin/login`.

(`--password "…"` sets a password directly — min 12 characters — useful with the emulators.)

## Inviting staff
Dashboard → **Admin Users → Invite admin**. Pick the role; the dashboard shows a
one-time setup link to send privately (e.g. WhatsApp to the staff member). Disabling a
user or changing their role signs them out everywhere immediately.

| Role | Can do |
|---|---|
| Super Admin | everything, including admin users |
| Admin | + Landing Page / Tracking settings, set default number, delete numbers |
| Manager | add/edit/activate numbers, create/edit/assign campaigns, upload images |
| Analyst | view dashboard and analytics, export CSV |

Every admin API re-checks the session cookie and role on the server; hiding a menu
item is only cosmetic.

## Everyday tasks
- **Add the 35 numbers:** WhatsApp Numbers → Add number (international format, e.g. `+91 98765 43210`). Then ★ “Set as default” on one active number.
- **New ad:** Campaigns → New campaign → name, slug (e.g. `december01`), assigned number → Save → copy the URL into Meta Ads Manager as the website URL. Add UTM parameters in Ads Manager if you like (`utm_source=facebook&utm_campaign=…`); they are recorded.
- **Move an ad to another executive:** edit the campaign, change “Assigned WhatsApp number”, save. Same URL, new number, immediately.
- **Executive leaves:** deactivate their number (campaigns fall back per policy) or delete it and choose “Reassign everything to …”.
- **Branding:** Landing Page Settings → upload the official portrait of Dr. Yunus Malik and the Herbal Maza logo (JPG/PNG/WebP ≤ 2 MB). Until then, clearly labelled placeholders are shown.
