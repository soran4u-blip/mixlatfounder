# Mixlat — bilingual MVP (web)

Iraq's Entrepreneurship & Innovation Ecosystem: startup directory, events with QR tickets,
opportunities board, partner inquiries, member accounts and an admin console, in English and Arabic (RTL).

Built from `mixlat_master_project_plan_v1_5.md`. Screen structure comes from the Google Stitch designs in `../design/stitch/`;
the visual style (cream, ink, one orange accent, light grotesk headings, pill buttons) is modelled on tolans.com.
The Latin font is Libre Franklin (free) because GT America needs a paid Grilli Type web licence. To switch, buy the
licence, add the files with `next/font/local` in `src/app/[lang]/layout.tsx`, and keep the `--font-latin` variable name.

## Run locally

Needs Node 22.5 or newer (uses the built-in `node:sqlite`). Tested on Node 26.

```powershell
cd web
npm install
copy .env.example .env.local   # then set your own admin email + a long password
npm run dev                     # http://localhost:3000
```

On the first request the database `data/mixlat.db` is created and seeded with **sample data**
(8 startups, 4 events, 8 opportunities) plus the admin account from `.env.local`.
To start fresh, stop the server and delete the `data/` folder.

Other commands: `npm run build`, `npm start`, `npm run lint`, `npx tsc --noEmit`.

## What is in the MVP

| Area | Pages |
|---|---|
| Public | Home, startup directory (search + filters), startup profile, events, event detail, opportunities (category tabs, filters incl. closing within 7/30/90 days), submit opportunity, apply through Mixlat, news & announcements, about + contact, founder profiles (verified-founder badge), become a partner, partner directory + partner pages (logos only with written consent), privacy, terms (editable) |
| Members | Register (with consent; a confirmation email is sent, and introduction requests and founder verification need a confirmed address — opening an emailed sign-in or reset link also confirms it), sign in with password or emailed link, self-service password reset, account (profile, visibility, my startups, intro requests, tickets, applications to my opportunities, signed-in devices, data export, delete account), add/edit startup + logo upload (re-encoded to WebP) + request verification, founder verification request, accept/decline partner introductions (contacts shared only after accepting), team invites, private pitch deck (PDF) |
| Events | Register signed-in (one click) or as guest, ticket email + page with QR code, optional reminder email, add to calendar, capacity limits; events created by organisers wait for admin approval, and organisers see only their own events |
| Admin | KPI dashboard + search analytics, verification queue (approve/reject + note, feature), founder verification, opportunity moderation + applications (expired ones archive automatically), events (create, camera or code check-in, send reminders, attendee CSV), announcements + site banner + images, editable legal pages, media library, partner directory (consent record, publish), partner introductions with status tracking, email outbox, inquiries & messages, users & roles (reset links), audit log, delete sample data |
| API | `GET /api/v1/startups` (verified, public fields), `GET /api/v1/me/export`, attendee CSV, event `.ics`, pitch deck download (permission-checked), logo and media uploads, `POST /api/v1/cron/reminders` (also archives expired opportunities). Personal-data exports are recorded in the audit log |

Roles: member, founder, investor, organizer, editor, admin. Intro requests are double opt-in.
Public forms have a honeypot field and a simple per-IP rate limit.

## Deviations from the plan (to resolve before launch)

1. **SQLite instead of PostgreSQL** — Docker/Postgres were not installed. The schema in `src/lib/db.ts` is plain SQL and ports to Postgres.
2. **Custom auth instead of Auth.js** — scrypt passwords + database sessions in an httpOnly cookie, plus emailed one-time sign-in links (15 min) and reset links (1 hour). Admins can still create a reset link by hand (Admin → Users & roles). **WhatsApp and SMS one-time codes are not built**: they need a WhatsApp Business API / SMS provider account and approved message templates.
3. **Email needs a provider** — every email (ticket, reminder, reset, sign-in link, intro request/decision, verification result, opportunity decision, new application) goes through `src/lib/mail.ts`. Without `RESEND_API_KEY` + `MAIL_FROM` they are only recorded in Admin → Email outbox (with full text, for testing). With them they are sent through Resend and the text is not stored.
4. **Rate limiting is in memory** — move to a shared store (e.g. Redis) when running more than one server.
5. **Arabic copy** needs review by a native speaker; legal pages are marked **draft for legal review**.
6. **Sample data** is loaded only in development (or with `MIXLAT_SAMPLE_DATA=1`); a new production database starts with just the admin account. A database that already holds sample rows must have them deleted before launch (Admin → Dashboard → "Delete all sample data"). All sample rows are tagged `is_sample` and show a "Sample data" label.
7. **Share cards are English-only** — the image renderer (Satori) cannot apply Arabic letter-joining (it fails on the font's GSUB lookup type 5), so Arabic would show as disconnected letters. Revisit when `next/og` adds this, or pre-render a static Arabic PNG.
8. **Uploads are on local disk** (`data/uploads`, outside `public/`) and are **not virus-scanned**. Pitch decks must be real PDFs up to 10 MB; PDFs with JavaScript, launch actions or embedded files are refused. Before launch, move to S3-compatible storage (plan §7) and add malware scanning (e.g. ClamAV).
9. **Search is SQL `LIKE`, not Meilisearch** — fine for the MVP's size; switch when the directory grows or typo-tolerance is needed.
10. Regulatory gates from plan §20 (CMC classification, hosting location, data protection) are not code — they stay open.

## Production settings

- `NEXT_PUBLIC_SITE_URL` — the public address, used by the sitemap, robots.txt, share cards, calendar and email links. Set it before `npm run build`.
- `RESEND_API_KEY` and `MAIL_FROM` (e.g. `Mixlat <hello@your-domain>`, on a domain verified in Resend) — turn on real email sending.
- `CRON_SECRET` (16+ characters) — lets a scheduler call `POST /api/v1/cron/reminders` with `Authorization: Bearer <secret>` (e.g. every hour) to send the day-before event reminders automatically. Organizers can also press **Send reminders now** on the event's admin page.
- `MIXLAT_UPLOAD_DIR` (optional) — where private uploads are stored; defaults to `data/uploads`. Back it up together with the database.
- `MIXLAT_TRUSTED_PROXY_HOPS` — how many of your own proxies (load balancer, CDN) sit in front of the app, usually `1`. Without it, all signed-out visitors share one rate-limit allowance.
- `MIXLAT_SAMPLE_DATA` — leave unset in production (no sample content). `1` loads it, for a staging demo.

Security headers (frame blocking, nosniff, referrer and permissions policies, and HSTS in production) are set for every response in `next.config.ts`.

## Checks

```bash
npm run lint && npm run typecheck && npm run build
npm run test:smoke                # against a running server; BASE_URL=https://staging.example npm run test:smoke for another one
```

GitHub Actions (`.github/workflows/ci.yml`) runs all of these on every push and pull request, against a freshly built app.
`GET /api/health` answers `{"status":"ok"}` (or 503) for an uptime monitor.

## Launch checklist

1. Hosting with a **persistent disk** for `data/` (database + uploads), **daily off-site backups** of both, and a tested restore.
2. Production settings above; `NEXT_PUBLIC_SITE_URL` set **before** `npm run build`.
3. Email: Resend account, sending domain verified (SPF/DKIM), then send yourself a sign-in link and a password reset.
4. An hourly scheduler calling `POST /api/v1/cron/reminders` with `CRON_SECRET`.
5. An uptime monitor on `/api/health`, and alerts from the host's error logs.
6. Real, verified startups, events and opportunities added; no sample rows left (Admin → Dashboard).
7. Privacy and terms reviewed by a lawyer and the draft notice switched off (Admin → Legal pages); the plan's §20 regulatory items closed.
8. Arabic text reviewed by a native speaker.
9. Admin password long and unique; admin email a real, monitored inbox.
10. After deploying: `BASE_URL=https://your-domain npm run test:smoke` passes, and the site installs on a phone ("Add to Home Screen").

## Code map

- `src/proxy.ts` — redirects `/` to `/en` or `/ar` (cookie, then browser language)
- `src/lib/` — `db.ts` (schema), `seed.ts`, `auth.ts`, `actions.ts` (all form actions), `data.ts` (queries), `i18n.ts` (EN/AR text), `taxonomy.ts`
- `src/components/` — header/footer, cards and badges, form fields, startup form
- `src/app/[lang]/` — pages; `src/app/api/v1/` — API routes
- `src/app/globals.css` — Stitch design tokens (colours, radius, spacing, type scale)
