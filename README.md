# Mehramat Nivaas — Booking Portal & Roof Snow Load Monitor

Unified repository for **Mehramat Nivaas** (`mehramatnivaas.com`) in South Lake Tahoe, combining:

1. **Booking Portal (`/`)**: Modernized Vite + React 18 + TypeScript + Tailwind CSS app backed by Firebase (`mk-nivaas`), live NWS Tahoe weather, Zelle + SMS booking requests, Stripe Checkout, and an Admin Panel with Gemini 3.5 Flash-Lite pricing suggestions.
2. **Tahoe Roof Snow Load Monitor (`/snow-load/`)**: Self-contained static dashboard displaying live NOHRSC SWE observations, NWS alerts, and 10-day snow-load projections refreshed hourly by GitHub Actions. Linked discreetly from the main booking footer and the Admin Panel header.

## Repository Layout

| Path | Purpose |
| --- | --- |
| `src/` | Modernized React + TypeScript booking portal & admin panel |
| `public/images/hero-tahoe.jpg` | Self-hosted hero image (previously hotlinked from Wix) |
| `public/snow-load/` | Public static snow-load dashboard (`index.html`, `data.json`, `history.json`) |
| `snow-load/state.json` | Internal automation state (kept outside `public/` so it is never published) |
| `snow-load/scripts/` | Python snow-load ETL, physics engine, email sender, and OAuth token helper |
| `snow-load/tests/` | Python unit tests for snow-load calculations and privacy sanitization |
| `.github/workflows/deploy.yml` | Builds Vite app and deploys `dist/` to GitHub Pages |
| `.github/workflows/update-snow-load.yml` | Hourly snow-load refresh + daily ~8:00 AM Pacific email + Pages redeploy |
| `firestore.rules.recommended` | Hardened reference Firestore rules (not auto-deployed) |
| `netlify.toml` | Optional Netlify fallback build config |

## Local Development & Tests

```bash
# Frontend
npm install
npm run dev
npm test
npm run build

# Snow-load Python tests
python3 -m venv .venv
.venv/bin/pip install -r snow-load/requirements.txt
.venv/bin/python -m unittest discover -s snow-load/tests -v
```

## Snow Load GitHub Secrets Cutover Checklist

The original `tarunsingh5/tahoe-roof-snow-load` repo is left untouched so hourly refreshes and daily emails continue uninterrupted until you cut over:

1. Open **Settings → Secrets and variables → Actions** in `tarunsingh5/mehramatnivaas`.
2. Copy your email/API secrets from `tahoe-roof-snow-load`:
   - `REPORT_TO_EMAIL`
   - Either `GMAIL_USER` + `GMAIL_APP_PASSWORD` **or** `GMAIL_CLIENT_ID` + `GMAIL_CLIENT_SECRET` + `GMAIL_REFRESH_TOKEN`
   - Optional: `GEMINI_API_KEY` (for roof photo email replies)
3. Set `DASHBOARD_URL` to:
   - `https://tarunsingh5.github.io/mehramatnivaas/snow-load/` (before DNS cutover)
   - `https://mehramatnivaas.com/snow-load/` (after DNS cutover)
4. Trigger **Actions → Update Tahoe Roof Snow Load → Run workflow** manually to verify `public/snow-load/data.json` updates, GitHub Pages redeploys, and the email arrives with the new URL.
5. Once verified, disable the scheduled workflow in `tarunsingh5/tahoe-roof-snow-load` to avoid duplicate daily emails.

## DNS Cutover Checklist (Netlify → GitHub Pages)

Before changing DNS, verify both preview URLs work:
- `https://tarunsingh5.github.io/mehramatnivaas/`
- `https://tarunsingh5.github.io/mehramatnivaas/snow-load/`

When ready to switch `mehramatnivaas.com` from Netlify to GitHub Pages:
1. In GitHub repo **Settings → Pages → Custom domain**, enter `mehramatnivaas.com` and enable **Enforce HTTPS** once DNS propagates.
2. In Netlify DNS (`dns1–4.p09.nsone.net`) or your registrar, replace the root `A` records with GitHub Pages IPs:
   - `185.199.108.153`
   - `185.199.109.153`
   - `185.199.110.153`
   - `185.199.111.153`
3. Point `www.mehramatnivaas.com` via `CNAME` to `tarunsingh5.github.io`.
4. Update `DASHBOARD_URL` secret to `https://mehramatnivaas.com/snow-load/`.

## Recommended Firebase (`mk-nivaas`) Security Hardening

This repo stays 100% compatible with your existing `mk-nivaas` Firestore schema and `createStripeCheckout` Cloud Function. When ready to harden the backend:
1. **Move Gemini API key to `config/adminKeys`**: Keep only `stripe_publishable` (`pk_...`) in `config/publicKeys` (the frontend already checks both `config/adminKeys` and legacy `config/keys`).
2. **Public availability projection**: Create a read-only `availability` collection (`{ startDate, endDate, type }`) so anonymous visitors don't need read access to guest PII in `bookings`.
3. **Server-side Stripe confirmation**: Add a Stripe webhook Cloud Function (`checkout.session.completed`) to mark bookings `paid` instead of relying on the `?stripe_payment=success` browser redirect.
4. **Update House Rules link**: Set a **view-only** Google Doc link in the Admin Panel (the old hardcoded `/edit` URL has been removed from confirmation emails).
5. **Apply `firestore.rules.recommended`** after completing items 1–2 and updating the admin email placeholder.
