# plan.md — Department Work Done Report Consolidation

## 1. Context
Every day, faculty post their work in the department WhatsApp group before 2 PM. This covers hour-wise classes (e.g. "1st hour – II CSE B – OOSE") and extra work (notes preparation, log book, course file, meetings). One person then consolidates this by hand for the HOD.

This project replaces that with a web dashboard:
- Faculty and TAs enter daily work in a structured form (Hour – Class/Section – Subject – Covered Activity, plus other works).
- At **2:30 PM** the system emails a reminder to anyone who has not submitted.
- At **3:30 PM** it consolidates all entries into a PDF (with an AI-written summary) and emails it to the HOD, with the Principal and admin in CC.

Greenfield project in `D:\Workdone_Project_20.12.2026` (empty, not a git repo).

## 2. Decisions
| Area | Decision |
|---|---|
| Framework | Next.js (App Router, TypeScript), Tailwind + shadcn/ui, deployed on Vercel |
| DB / ORM | Postgres (Neon or Supabase free tier) via Prisma |
| Auth | Auth.js (Credentials) + bcrypt. Admin creates accounts. Password change on first login. Domain `@jjcet.ac.in` |
| Delivery | Email only for now (WhatsApp later) |
| Mail | Nodemailer with college SMTP or Gmail SMTP |
| AI | Claude API writes the per-faculty summary section of the report. Data tables stay deterministic. |
| Report | PDF built with `@react-pdf/renderer` (or `pdf-lib`), attached to the HOD mail |
| Scale | One department, under 30 faculty/TAs, Mon–Sat |
| Timezone | All schedule logic in Asia/Kolkata. Dates stored as plain dates, not timestamps |

### Schedule (IST, Mon–Sat, skipping holidays)
| Time | Event |
|---|---|
| Before 2:30 PM | Faculty submit entries (the old WhatsApp deadline was 2 PM) |
| **2:30 PM** | Reminder email to active faculty with no entry and not on leave |
| **3:30 PM** | Edit cutoff, consolidation, PDF mailed to HOD (CC Principal and admin). Entries lock; only admin can edit afterwards |

> **Reconciliation needed.** Earlier answers said "entries before 2:30, reminder 3:30, consolidation 4 PM". The attached plan says reminder 2:30 and report 3:30. This plan follows the attached one. Both times live in `Settings`, so changing them is a config edit, not a code change.

## 3. Roles
- **Faculty / TA:** log in, submit or edit today's entry until cutoff, view own history.
- **Admin / Coordinator** (the person who consolidates today): manage users, class/subject master data, holidays, settings; view the status dashboard; edit after lock; resend mails.
- **HOD:** read-only dashboard plus the emailed PDF.
- **Class advisor** (read-only, own sections): kept as an optional later add-on, not in v1.

## 4. Data model (Prisma)
- `User(id, name, email, passwordHash, role: FACULTY | ADMIN | HOD, active, mustChangePassword)`
- `ClassSection(id, label)`, e.g. "II CSE B", and `Subject(id, code/name)`, e.g. "OOSE". These are master lists that feed dropdowns.
- `DailyEntry(id, userId, date, submittedAt, status: SUBMITTED | ON_LEAVE)`, unique on `(userId, date)`
- `PeriodItem(entryId, hour 1–8, classId, subjectId, activity, remarks?)`, unique on `(entryId, hour)`
- `OtherWorkItem(entryId, category: NOTES_PREP | LOG_BOOK | COURSE_FILE | MEETING | OTHER, details)`
- `Holiday(date, reason)`
- `Settings(reminderTime, reportTime, hodEmail, principalEmail, ccList, hoursPerDay, workingDays)`
- `NotificationLog(type: REMINDER | REPORT, userId?, date, status, error?)`: makes sends idempotent so a retry never sends twice.
- `DailyReport(date, summaryJson, pdfPath, sentAt)`

## 5. Features
1. **Auth:** login, roles, forced password change on first login, password reset by email.
2. **Daily entry form:** date picker (defaults to today). Add rows of Hour → Class → Subject → Covered Activity. Below that, checkboxes plus a free-text note for other works. An "On leave / no classes" toggle. Edit allowed until the 3:30 PM cutoff, enforced server-side using IST. Validation: hour 1–8, no duplicate hour.
3. **Status board (Admin/HOD):** today's Submitted / Pending / On leave, with a "Send reminder now" button.
4. **Reminder job:** 2:30 PM. Plain HTML mail with a link to the form, sent only to pending faculty.
5. **Consolidation job:** 3:30 PM. Builds the PDF and emails it to the HOD, CC Principal and admin.
6. **Report PDF:** header with department and date. One table of Faculty | Hour-wise classes | Other works. A summary line ("24 of 27 submitted"), a "Not submitted" list, and an AI summary grouped by faculty/class/subject. The AI sees only DB rows, and a prompt rule forbids adding anything not in them.
7. **History/export:** date-range view per faculty, and CSV or PDF download for any past day.
8. **Rollups (v1.1):** weekly (Saturday) and monthly summaries: hours taken per faculty, coverage per subject.
9. **Failure alerts:** if a mail or AI call fails, the admin gets an alert and a "Resend" button. If the AI fails, the PDF still goes out without the summary.

## 6. Scheduling
Vercel Hobby cron runs only once a day with imprecise timing, so it cannot hit 2:30 and 3:30 PM reliably.
- **Recommended:** free external scheduler (cron-job.org or GitHub Actions) calls `/api/cron/reminder` at 14:30 IST and `/api/cron/report` at 15:30 IST, with a `CRON_SECRET` bearer token.
- **Alternative:** Vercel Pro cron, if the department already pays for it (UTC: 09:00 and 10:00).
- Both endpoints check Mon–Sat and holidays, and use `NotificationLog`, so they are safe to re-run.

## 7. Project structure
```
/prisma/schema.prisma, seed.ts
/src/app/(auth)/login
/src/app/(faculty)/entry, history
/src/app/(admin)/status, faculty, masters, holidays, settings
/src/app/api/cron/reminder/route.ts
/src/app/api/cron/report/route.ts
/src/lib/{db,auth,mailer,report-pdf,consolidate,time}.ts
```

## 8. Milestones
1. **Setup:** Next.js project, Prisma schema, Neon DB, seed data (sample faculty, classes, subjects), deploy a hello page on Vercel.
2. **Auth and admin master data:** login, roles, faculty/class/subject/holiday CRUD.
3. **Daily entry form:** create, edit and lock logic, validation.
4. **Status board** for admin and HOD.
5. **Email and reminder job:** mailer, reminder endpoint, scheduler wiring, logs.
6. **PDF consolidation and HOD email:** report endpoint, layout, attachment, Claude summary.
7. **Hardening:** holidays/leave handling, idempotency, timezone tests, error alerts to admin.
8. **Pilot:** run alongside the WhatsApp group for a week, compare the PDF with the manual consolidation, then switch over.

## 9. Verification
- **Unit tests:** IST time-window logic, "who is pending" query, idempotency (a second cron call sends nothing), cutoff lock.
- **End-to-end (staging, test mailboxes):** submit as 2 faculty, leave 1 pending, call the reminder endpoint and confirm only the pending one gets mail, then call the report endpoint and open the PDF to check the "Not submitted" list and summary.
- **Schedule check:** confirm the scheduler fires at 14:30 and 15:30 IST for 3 consecutive days.
- **Edge cases:** holiday, Sunday, faculty on leave, edit after cutoff, duplicate submit, email failure (appears in `NotificationLog` and alerts admin), AI failure (PDF still sent).
- **Pilot comparison:** PDF vs the manual consolidation for a week.
- `next build`, `tsc` and lint clean before deploy.

## 10. Open items / future
- WhatsApp reminders (Meta WhatsApp Business API or Twilio, needs approved templates).
- Timetable pre-fill so faculty only confirm or adjust.
- Class advisor read-only role.

### Questions to confirm before Spec.md
1. Hours per day: 7 or 8?
2. Is Saturday a working day? (Assumed yes.)
3. Which college email or SMTP sends the mail? Gmail SMTP has app-password and daily limits.
4. HOD, Principal and admin email addresses, and who is on the CC list.
5. Confirm the schedule: reminder 2:30 and report 3:30 (attached plan), not 3:30 and 4:00.
6. Do TAs fill the same form as faculty, or a shorter one?
7. Should AI summary content be in the PDF only, or also in the email body?

## 11. Next step
After approval: save this as `D:\Workdone_Project_20.12.2026\plan.md`, then write `Spec.md` (screens, API, data model details, prompts, email templates).
