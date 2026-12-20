# Work Done Report

Daily work-done reporting for the department. Faculty and TAs enter hour-wise classes and other work; the system reminds anyone who has not submitted and emails a consolidated PDF (with an AI summary) to the HOD.

See `plan.md` (what and why) and `Spec.md` (how).

## Run locally
1. `npm install`
2. Copy `.env.example` to `.env` and fill it in. Supabase needs both `DATABASE_URL` (pooled, port 6543) and `DIRECT_URL` (session pooler, port 5432). Percent-encode special characters in the password.
3. `npx prisma migrate deploy` then `npx prisma db seed` (the seed users share `SEED_PASSWORD` and must change it at first sign-in).
4. `npm run dev`

## Scheduled jobs (IST, Mon-Sat)
| Time | Endpoint | What |
|---|---|---|
| 14:30 | `GET /api/cron/reminder` | email faculty with no entry |
| 15:30 | `GET /api/cron/report` | consolidate, PDF, email HOD (CC principal, admin) |

Both need `Authorization: Bearer $CRON_SECRET`, skip Sundays/holidays, only act inside a time window after the scheduled time, and never send twice for the same day (`NotificationLog`). `.github/workflows/cron.yml` calls them; add repo secrets `APP_URL` and `CRON_SECRET`. cron-job.org works too.

## Environment
`DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, `CRON_SECRET`, `SMTP_HOST/PORT/USER/PASS`, `MAIL_FROM`, `ANTHROPIC_API_KEY` (optional: without it the report goes out without the AI summary), `APP_BASE_URL`, `AUTH_TRUST_HOST` (self-hosting only).

## Checks
`npm test`, `npm run lint`, `npm run typecheck`, `npm run build`
