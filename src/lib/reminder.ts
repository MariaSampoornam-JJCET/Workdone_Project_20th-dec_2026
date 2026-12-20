import { loadDayStatus } from "@/lib/day-status";
import { escapeHtml, sendMail } from "@/lib/mailer";
import { claimNotification, finishNotification } from "@/lib/notifications";
import { getHolidayDates, getSettings } from "@/lib/settings";
import { inWindow, isWorkingDay, todayIST } from "@/lib/time";

export type JobResult = {
  skipped?: string;
  sent: number;
  failed: number;
  alreadySent: number;
};

/** Emails every active faculty member who has no entry for today.
 *  `manual` (admin button) skips the time-window check, not the working-day check. */
export async function runReminder(opts: { manual?: boolean } = {}): Promise<JobResult> {
  const result: JobResult = { sent: 0, failed: 0, alreadySent: 0 };
  const settings = await getSettings();
  const date = todayIST();

  if (!isWorkingDay(date, settings.workingDays, await getHolidayDates())) {
    return { ...result, skipped: "not a working day" };
  }
  if (!opts.manual && !inWindow(settings.reminderTime, 60)) {
    return { ...result, skipped: "outside the reminder window" };
  }

  const { pending } = await loadDayStatus(date);
  const link = `${process.env.APP_BASE_URL ?? "http://localhost:3000"}/entry`;

  for (const person of pending) {
    if (!(await claimNotification("REMINDER", person.id, date))) {
      result.alreadySent += 1;
      continue;
    }
    try {
      await sendMail({
        to: person.email,
        subject: `Reminder: submit today's work done by ${settings.cutoffTime}`,
        html: `<p>Hello ${escapeHtml(person.name)},</p>
<p>You have not submitted today's work done report (${date}). Please submit it before <b>${escapeHtml(settings.cutoffTime)} IST</b>.</p>
<p><a href="${link}">Open the entry form</a></p>
<p style="color:#64748b;font-size:12px">If you are on leave, open the form and tick "On leave".</p>`,
      });
      await finishNotification("REMINDER", person.id, date, "SENT");
      result.sent += 1;
    } catch (e) {
      await finishNotification("REMINDER", person.id, date, "FAILED", String(e));
      result.failed += 1;
    }
  }
  return result;
}
