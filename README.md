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
| 14:30 | `POST /api/cron/reminder` | email faculty with no entry |
| 15:30 | `POST /api/cron/report` | consolidate, PDF, email HOD (CC principal, admin) |

The workflow fires at 14:37 and 15:07 (reminder) and 15:37 and 16:07 (report) IST: odd minutes because GitHub delays jobs at :00, and a second slot that retries failed sends and takes over a stalled run (a claim stuck "in progress" for more than 10 minutes).

**GitHub only runs scheduled workflows from the default branch.** Merge `dev` into `main` before relying on it, and use "Run workflow" to test. GitHub also switches schedules off after 60 days without repo activity, so for a dependable trigger add cron-job.org (POST with the bearer header) as well.

Both need `Authorization: Bearer $CRON_SECRET`, skip Sundays/holidays, only act inside a time window after the scheduled time, and never send twice for the same day (`NotificationLog`). `.github/workflows/cron.yml` calls them; add repo secrets `APP_URL` and `CRON_SECRET`. cron-job.org works too.

## Environment
`DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, `CRON_SECRET`, `SMTP_HOST/PORT/USER/PASS`, `MAIL_FROM`, `ANTHROPIC_API_KEY` (optional: without it the report goes out without the AI summary), `APP_BASE_URL`, `AUTH_TRUST_HOST` (self-hosting only).

## Checks
`npm test`, `npm run lint`, `npm run typecheck`, `npm run build`
