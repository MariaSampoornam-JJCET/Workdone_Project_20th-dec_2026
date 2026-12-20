# plan.md — Faculty Daily Work Log Dashboard

## Context
Every day, faculty post their work in the department WhatsApp group before 2 PM. This covers hour-wise classes (e.g. "1st hour – II CSE B – OOSE") and extra work (notes preparation, log book, course file, meetings). One person then consolidates this by hand for the HOD.
This project replaces that with a web dashboard:
1. Faculty enter their daily work in a structured form.
2. At **2:30 PM** the system emails a reminder to faculty who haven't submitted.
3. At **3:30 PM** it consolidates all entries into a PDF and emails it to the HOD.

Decisions made: email delivery (WhatsApp later), Next.js + Vercel + hosted DB, PDF report, under 30 faculty, email + password login.

## Roles
- **Faculty**: log in, submit or edit today's entry, view their own history.
- **Coordinator/Admin** (the person who consolidates today): manage faculty list, class/subject master data, holidays, and view the status dashboard.
- **HOD**: read-only dashboard plus the emailed PDF.

## Data model (Postgres via Prisma)
- `User` (id, name, email, passwordHash, role: FACULTY | ADMIN | HOD, active)
- `ClassSection` (id, label e.g. "II CSE B") and `Subject` (id, code/name e.g. "OOSE"). These are master lists that feed dropdowns.
- `DailyEntry` (id, userId, date, submittedAt, status: SUBMITTED | ON_LEAVE, unique on userId+date)
- `PeriodItem` (entryId, hour 1–8, classId, subjectId, remarks?)
- `OtherWorkItem` (entryId, category enum, details): NOTES_PREP, LOG_BOOK, COURSE_FILE, MEETING, OTHER
- `Holiday` (date, reason) and `Settings` (reminder time, report time, HOD email, report CC list)
- `NotificationLog` (type: REMINDER | REPORT, userId?, date, status, error?). This makes sends idempotent, so a retry never sends twice.

## Features
1. **Auth**: Auth.js (credentials) with bcrypt. Admin creates the accounts and users change their password on first login.
2. **Daily entry form**: pick a date (defaults to today) and add rows of *Hour → Class → Subject*. Below that, checkboxes plus a free-text note for other works. A "On leave / no classes" toggle. Faculty can edit until the 3:30 PM cutoff. After that, entries are locked and only admin can edit.
3. **Status board (admin/HOD)**: today's list of Submitted / Pending / On leave, with a "Send reminder now" button.
4. **Reminder job (2:30 PM IST, Mon–Sat, skipping holidays)**: email each active faculty who has no entry for today and isn't on leave.
5. **Consolidation job (3:30 PM IST)**: build the PDF (below) and email it to the HOD, CC the admin. Faculty still pending are listed as "Not submitted".
6. **Report PDF**: header with department and date. One table of Faculty | Hour-wise classes | Other works. A summary line ("24 of 27 submitted") and a "Not submitted" list. Built with `@react-pdf/renderer` or `pdf-lib`.
7. **History/export**: date-range view per faculty, and a CSV or PDF download for any past day.

## Tech stack
- **Next.js (App Router, TypeScript)** with Tailwind and shadcn/ui, deployed on **Vercel**.
- **DB**: Neon or Supabase Postgres (free tier), accessed through **Prisma**.
- **Email**: Resend, or Nodemailer with Gmail or the college SMTP. Reminders are plain HTML mail with a link to the form. The report carries the PDF attachment.
- **Scheduling (important)**: Vercel Hobby cron runs only once a day with imprecise timing, so it can't reliably hit 2:30 and 3:30 PM. Use one of:
  - *Recommended*: free external scheduler (cron-job.org or GitHub Actions) that calls `/api/cron/reminder` and `/api/cron/report` at the exact IST times, with a `CRON_SECRET` bearer token.
  - Vercel Pro cron, if the department already pays for it.
  Both endpoints use the `NotificationLog` so they are safe to re-run.
- **Timezone**: all schedule logic in `Asia/Kolkata`. Store dates as plain dates, not timestamps.

## Project structure (proposed)
```
/prisma/schema.prisma, seed.ts
/src/app/(auth)/login
/src/app/(faculty)/entry, history
/src/app/(admin)/status, faculty, masters, holidays, settings
/src/app/api/cron/reminder/route.ts
/src/app/api/cron/report/route.ts
/src/lib/{db,auth,mailer,report-pdf,time}.ts
```

## Milestones
1. **Setup**: Next.js project, Prisma schema, Neon DB, seed data (sample faculty, classes, subjects), deploy a hello page on Vercel.
2. **Auth and admin master data**: login, roles, faculty/class/subject/holiday CRUD.
3. **Daily entry form**: create, edit and lock logic, validation (no duplicate hours, hour 1–8).
4. **Status board** for admin and HOD.
5. **Email and reminder job**: mailer, reminder endpoint, scheduler wiring, logs.
6. **PDF consolidation and HOD email**: report endpoint, layout, attachment.
7. **Hardening**: holidays/leave handling, idempotency, timezone tests, error alerts to admin if a send fails.
8. **Pilot**: run alongside the WhatsApp group for a week, compare the PDF with the manual consolidation, then switch over.

## Verification
- **Unit tests**: IST time-window logic, "who is pending" query, idempotency (second cron call sends nothing).
- **Manual end-to-end** (staging, with test mailboxes): submit as 2 faculty, leave 1 pending, call the reminder endpoint, confirm only the pending one gets mail, then call the report endpoint and open the PDF to check the "Not submitted" list.
- **Schedule check**: confirm the external scheduler fires at 14:30 and 15:30 IST for 3 consecutive days.
- **Edge cases**: holiday, Sunday, faculty on leave, edit after cutoff, duplicate submit, email failure (shows up in `NotificationLog` and alerts admin).
- **Pilot comparison**: PDF vs the manual consolidation for a week.

## Open items / future
- WhatsApp reminders (Meta WhatsApp Business API or Twilio, needs approved templates).
- Monthly summary report (per-faculty counts of classes and extra works).
- Timetable pre-fill: preload each faculty's weekly timetable so they only confirm or adjust.
- Questions to confirm before building: how many hours per day (7 or 8), whether Saturday is a working day, which college email or SMTP to send from, and whether the HOD wants a CC list.
