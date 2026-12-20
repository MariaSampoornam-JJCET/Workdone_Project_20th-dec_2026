import { db } from "@/lib/db";
import { summarizeDay, type AiSummary } from "@/lib/ai-summary";
import { escapeHtml, sendMail } from "@/lib/mailer";
import { claimNotification, finishNotification, resetNotification } from "@/lib/notifications";
import { buildReportData } from "@/lib/report-data";
import { renderReportDocx } from "@/lib/report-docx";
import { renderReportPdf } from "@/lib/report-pdf";
import { getHolidayDates, getSettings, toDbDate } from "@/lib/settings";
import { inWindow, isWorkingDay, todayIST } from "@/lib/time";

export type ReportResult = { skipped?: string; sent: boolean; aiSummary: boolean; error?: string };

/** Consolidates a day, builds the PDF and mails it to the HOD (CC principal, admin, ccList).
 *  `manual` skips the time-window check. `resend` ignores an earlier SENT record. */
export async function runReport(
  opts: { manual?: boolean; resend?: boolean; date?: string } = {},
): Promise<ReportResult> {
  const settings = await getSettings();
  const date = opts.date ?? todayIST();

  if (!isWorkingDay(date, settings.workingDays, await getHolidayDates())) {
    return { sent: false, aiSummary: false, skipped: "not a working day" };
  }
  if (!opts.manual && !inWindow(settings.reportTime, 90)) {
    return { sent: false, aiSummary: false, skipped: "outside the report window" };
  }
  if (!settings.hodEmail) {
    return { sent: false, aiSummary: false, error: "HOD email is not set in Settings" };
  }

  if (opts.resend) await resetNotification("REPORT", "system", date);
  if (!(await claimNotification("REPORT", "system", date))) {
    return { sent: false, aiSummary: false, skipped: "already sent" };
  }

  try {
    const data = await buildReportData(date);

    let summary: AiSummary | null = null;
    try {
      summary = await summarizeDay(data);
    } catch (e) {
      console.error("AI summary failed; sending report without it:", e);
      await logAlert(`AI summary failed for ${date}: ${String(e).slice(0, 200)}`);
    }

    const [pdf, docx] = await Promise.all([renderReportPdf(data, summary), renderReportDocx(data, summary)]);
    const cc = [settings.principalEmail, settings.adminEmail, ...settings.ccList].filter(Boolean);
    const reported = data.submittedCount + data.onLeaveCount;

    await sendMail({
      to: settings.hodEmail,
      cc: [...new Set(cc)],
      subject: `Work Done Report – ${date} (${reported}/${data.totalPeople} reported)`,
      html: `<p>Please find the daily work done report for <b>${date}</b> attached.</p>
<p><b>${reported} of ${data.totalPeople}</b> reported${data.onLeaveCount ? `, ${data.onLeaveCount} on leave` : ""}.</p>
${summary ? `<p>${escapeHtml(summary.overview)}</p>` : ""}
${
  data.notSubmitted.length
    ? `<p><b>Not submitted:</b> ${escapeHtml(data.notSubmitted.map((n) => n.name).join(", "))}</p>`
    : "<p>Everyone has reported.</p>"
}`,
      attachments: [
        { filename: `work-done-${date}.pdf`, content: pdf, contentType: "application/pdf" },
        {
          filename: `work-done-${date}.docx`,
          content: docx,
          contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        },
      ],
    });

    // Mark SENT first: if a later step fails, the next run must not email the HOD again.
    await finishNotification("REPORT", "system", date, "SENT");
    try {
      await db.dailyReport.upsert({
        where: { date: toDbDate(date) },
        update: { summaryJson: (summary ?? undefined) as never, sentAt: new Date() },
        create: { date: toDbDate(date), summaryJson: (summary ?? undefined) as never, sentAt: new Date() },
      });
    } catch (e) {
      console.error("Report sent but the archive record could not be saved:", e);
      await logAlert(`Report for ${date} was sent, but saving it to the archive failed: ${String(e).slice(0, 200)}`);
    }
    return { sent: true, aiSummary: Boolean(summary) };
  } catch (e) {
    await finishNotification("REPORT", "system", date, "FAILED", String(e));
    await logAlert(`Report for ${date} failed: ${String(e).slice(0, 300)}`);
    return { sent: false, aiSummary: false, error: String(e) };
  }
}

async function logAlert(message: string) {
  try {
    const settings = await getSettings();
    if (!settings.adminEmail) return;
    await sendMail({
      to: settings.adminEmail,
      subject: "Work Done Report: action needed",
      html: `<p>${escapeHtml(message)}</p><p>Open Mail logs in the app to resend.</p>`,
    });
  } catch (e) {
    console.error("Could not send alert email:", e);
  }
}
