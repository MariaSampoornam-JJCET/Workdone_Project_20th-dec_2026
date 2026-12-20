# Spec.md — Department Work Done Report Consolidation

Implements `plan.md`. Items marked **[ASSUMPTION]** are defaults for questions that are still open. Change them in `Settings` or here before building.

## 1. Assumptions (open questions)
| # | Question | Default used |
|---|---|---|
| A1 | Hours per day | 8 (`Settings.hoursPerDay`, editable) |
| A2 | Working days | Mon–Sat (`Settings.workingDays`) |
| A3 | Mail transport | SMTP via Nodemailer (host, port, user, password in env) |
| A4 | Recipients | To: HOD. CC: Principal and admin (`Settings`) |
| A5 | Schedule | Reminder 14:30 IST, cutoff and report 15:30 IST |
| A6 | TAs | Same role and form as faculty (`role = FACULTY`, `designation = TA`) |
| A7 | AI summary | Inside the PDF and as a short block in the email body |

## 2. Roles and permissions
| Capability | FACULTY (incl. TA) | ADMIN | HOD |
|---|---|---|---|
| Submit/edit own entry before cutoff | Yes | Yes (for anyone, any time) | No |
| View own history | Yes | Yes | Yes |
| View all entries and status board | No | Yes | Yes (read-only) |
| Manage users, classes, subjects, holidays, settings | No | Yes | No |
| Send reminder now, resend report | No | Yes | No |
| Download any day's PDF/CSV | No | Yes | Yes |

Enforce on the server in every route handler and server action. Hiding a button is not enough.

## 3. Data model (Prisma, PostgreSQL)
```prisma
enum Role { FACULTY ADMIN HOD }
enum EntryStatus { SUBMITTED ON_LEAVE }
enum WorkCategory { NOTES_PREP LOG_BOOK COURSE_FILE MEETING OTHER }
enum NotifType { REMINDER REPORT ALERT }
enum NotifStatus { SENT FAILED SKIPPED }

model User {
  id                 String   @id @default(cuid())
  name               String
  email              String   @unique
  passwordHash       String
  role               Role     @default(FACULTY)
  designation        String?          // "Assistant Professor", "TA"
  active             Boolean  @default(true)
  mustChangePassword Boolean  @default(true)
  entries            DailyEntry[]
}

model ClassSection { id String @id @default(cuid()); label String @unique; active Boolean @default(true) }
model Subject      { id String @id @default(cuid()); code String @unique; name String; active Boolean @default(true) }

model DailyEntry {
  id          String   @id @default(cuid())
  userId      String
  date        DateTime @db.Date            // plain IST calendar date
  status      EntryStatus
  submittedAt DateTime @default(now())
  updatedAt   DateTime @updatedAt
  editedByAdmin Boolean @default(false)
  user        User @relation(fields: [userId], references: [id])
  periods     PeriodItem[]
  others      OtherWorkItem[]
  @@unique([userId, date])
  @@index([date])
}

model PeriodItem {
  id        String @id @default(cuid())
  entryId   String
  hour      Int                            // 1..hoursPerDay
  classId   String
  subjectId String
  activity  String                         // Covered activity / topic
  remarks   String?
  entry     DailyEntry @relation(fields: [entryId], references: [id], onDelete: Cascade)
  @@unique([entryId, hour])
}

model OtherWorkItem {
  id       String @id @default(cuid())
  entryId  String
  category WorkCategory
  details  String?
  entry    DailyEntry @relation(fields: [entryId], references: [id], onDelete: Cascade)
}

model Holiday { date DateTime @id @db.Date; reason String }

model Setting { key String @id; value Json }   // see section 7

model NotificationLog {
  id        String @id @default(cuid())
  type      NotifType
  userId    String?
  date      DateTime @db.Date
  status    NotifStatus
  error     String?
  createdAt DateTime @default(now())
  @@unique([type, userId, date])               // idempotency key; userId null for REPORT uses a fixed sentinel row
}

model DailyReport {
  date        DateTime @id @db.Date
  summaryJson Json?
  pdfBlobUrl  String?
  sentAt      DateTime?
}
```
Prisma cannot put a unique constraint on a nullable column reliably. For REPORT rows use `userId = 'system'`.

## 4. Time rules (`src/lib/time.ts`)
- One helper `nowIST()` and one `todayIST(): string` (`YYYY-MM-DD`). Never use `new Date()` for business rules elsewhere.
- `isWorkingDay(date)`: weekday in `workingDays` and not in `Holiday`.
- `isEditable(entryDate, now)`: true if `entryDate` is today (IST) and `now < cutoff`. Faculty cannot edit past or future days. Admin bypasses and sets `editedByAdmin = true`.
- Cutoff and times come from `Setting`, with the IST timezone fixed to `Asia/Kolkata`.

## 5. Screens
| Route | Role | Content |
|---|---|---|
| `/login` | all | Email + password. Rate limited |
| `/change-password` | all | Forced when `mustChangePassword` |
| `/entry` | FACULTY, ADMIN | Today's form (see 5.1). Date picker limited to today for faculty |
| `/history` | all | Date-range list of own entries (admin/HOD can pick a user). CSV export |
| `/status` | ADMIN, HOD | Today's board: Submitted / Pending / On leave counts and list. "Send reminder now" (admin) |
| `/reports` | ADMIN, HOD | Archive of past days: view summary, download PDF/CSV |
| `/admin/faculty` | ADMIN | Create, deactivate, reset password, change role |
| `/admin/masters` | ADMIN | Class/Section and Subject lists |
| `/admin/holidays` | ADMIN | Add/remove holidays |
| `/admin/settings` | ADMIN | Times, emails, hours per day, working days |
| `/admin/logs` | ADMIN | `NotificationLog` with failures and a Resend button |

### 5.1 Entry form
- Toggle **On leave / no classes**. When on, the period and other-work sections are hidden and `status = ON_LEAVE`.
- **Period rows:** Hour (1..N dropdown, used hours disabled) → Class/Section (dropdown) → Subject (dropdown) → Covered activity (text, required, max 300 chars) → Remarks (optional). "Add row" and remove.
- **Other works:** checkboxes for notes preparation, log book, course file, meeting, other, each with an optional details field.
- Rules: at least one period row or one other work item when not on leave. No duplicate hour. Server revalidates everything.
- Save is an upsert on `(userId, date)`. Replace child rows in one transaction.
- Show a banner with the cutoff time and a countdown. After cutoff the form is read-only with a "Locked" badge.

## 6. API / server actions
| Endpoint | Method | Auth | Behaviour |
|---|---|---|---|
| `saveEntry(input)` | server action | FACULTY/ADMIN | Validate with zod, check `isEditable`, upsert in a transaction |
| `POST /api/cron/reminder` | POST | `Authorization: Bearer $CRON_SECRET` | Skip if not a working day. For each active FACULTY with no entry for today: insert `NotificationLog(REMINDER)` first, send mail only if the insert succeeded (unique key prevents duplicates). Mark SENT or FAILED |
| `POST /api/cron/report` | POST | Bearer secret | Skip if not a working day. If a `REPORT` log row for today is SENT, return 200 "already sent". Else run consolidation (section 8) |
| `POST /api/admin/reminder` | POST | ADMIN | Same as the reminder job, run manually, still idempotent per user per day |
| `POST /api/admin/report/resend` | POST | ADMIN | Re-send today's or a chosen day's report. Clears the SENT guard on request |
| `GET /api/reports/[date]/pdf` | GET | ADMIN/HOD | Stream the stored PDF, regenerating it if missing |
| `GET /api/history/export` | GET | role-scoped | CSV for a user and date range |

Cron endpoints return JSON `{ sent, skipped, failed }` and never expose entry data.

## 7. Settings keys
`reminderTime` (`14:30`), `reportTime` (`15:30`), `cutoffTime` (`15:30`), `hoursPerDay` (`8`), `workingDays` (`[1,2,3,4,5,6]`), `departmentName`, `hodEmail`, `principalEmail`, `adminEmail`, `ccList` (array), `appBaseUrl`. The external scheduler fires at fixed times. The job should check the time window itself, so a mis-set scheduler cannot send at a wrong hour.

## 8. Consolidation (`src/lib/consolidate.ts`)
1. Load all active FACULTY and today's entries with periods and other works.
2. Compute `submitted`, `onLeave`, `pending`. Pending are listed as "Not submitted".
3. Build the structured JSON: per faculty → periods sorted by hour, other works.
4. **AI summary:** send the JSON to Claude and request a JSON reply: `{ overview: string, perFaculty: [{ userId, summary }] }`.
   - System prompt: use only the supplied data, invent nothing, one or two sentences per faculty, neutral tone, keep class and subject names verbatim.
   - Validate the reply with zod and check that every `userId` exists. Drop unknown ids.
   - Timeout 30 s, one retry. On failure, send the report without the summary and write an `ALERT` log row.
5. Render the PDF (`@react-pdf/renderer`): header (department, date), summary line "24 of 27 submitted", main table (Faculty | Hour-wise classes | Other works), AI summary section, Not-submitted list. Landscape A4.
6. Email: To HOD, CC principal, admin and `ccList`. Subject `Work Done Report – DD MMM YYYY (24/27 submitted)`. HTML body has the counts and the AI overview, and the PDF is attached.
7. Write the `DailyReport` row, then the `NotificationLog(REPORT)` row as SENT or FAILED. On failure, email the admin an alert.

## 9. Emails
- **Reminder:** subject `Reminder: submit today's work done by 3:30 PM`. Body: greeting, deadline, button link to `{appBaseUrl}/entry`.
- **Report:** see section 8.
- **Alert (admin):** what failed, the date, the error text, and a link to `/admin/logs`.
- **Password reset:** one-time link, expires in 1 hour.

## 10. Security
- bcrypt (cost 12) password hashes. Auth.js JWT sessions, httpOnly cookies.
- Only `@jjcet.ac.in` addresses can be created as users.
- Rate limit login (for example 5 attempts per 15 minutes per IP+email).
- Cron secret compared in constant time. Secrets only in env vars: `DATABASE_URL`, `AUTH_SECRET`, `CRON_SECRET`, `SMTP_*`, `ANTHROPIC_API_KEY`.
- Entry text is rendered escaped. The AI input is data, so entry text must never be placed into the system prompt as instructions.
- Audit: record admin edits (`editedByAdmin`) and resend actions in `NotificationLog`.

## 11. Folder structure
```
prisma/schema.prisma, seed.ts
src/app/(auth)/login, change-password
src/app/(faculty)/entry, history
src/app/(admin)/status, reports, admin/{faculty,masters,holidays,settings,logs}
src/app/api/cron/{reminder,report}/route.ts
src/app/api/{admin,reports,history}/...
src/lib/{db,auth,mailer,time,consolidate,report-pdf,validation}.ts
src/components/...
tests/
```

## 12. Seed data
One admin, one HOD, five faculty (one marked TA), sections (II CSE A, II CSE B, III CSE A), subjects (OOSE, DBMS, CN, OS), two sample holidays. Passwords come from the `SEED_PASSWORD` env variable.

## 13. Acceptance criteria
1. Faculty can create, edit and see today's entry before cutoff, and cannot after. Admin can after.
2. Duplicate hours, hours outside 1..N and empty entries are rejected by the server.
3. The reminder job emails only pending, non-leave, active faculty, and a second call sends nothing.
4. The report job on a working day sends one email with the PDF to the right recipients, and a second call sends nothing.
5. On Sundays and holidays neither job sends.
6. The "Not submitted" list in the PDF matches the status board.
7. AI failure still produces and sends the PDF, and the admin is alerted.
8. Every failed send appears in `/admin/logs` with a Resend action.
9. Role checks hold: faculty cannot open admin routes or other people's data.

## 14. Tests
- **Unit (Vitest):** `time.ts` (IST boundaries, Sunday, holiday), pending-faculty query, validation, AI reply validation, idempotency of both cron handlers with a mocked mailer.
- **Integration:** save entry transaction, role guards.
- **E2E (Playwright):** admin creates faculty → faculty submits → status board updates → cron reminder → cron report, using a local Mailpit SMTP.

## 15. Build order
Follows plan.md milestones 1–8. First deliverable: login, master data and the entry form working locally with seed data.

## 16. Out of scope for v1
WhatsApp delivery, timetable pre-fill, class-advisor role, weekly and monthly rollups (v1.1).
