"use server";

import { revalidatePath } from "next/cache";
import { assertRole } from "@/lib/session";
import { runReminder } from "@/lib/reminder";
import { runReport } from "@/lib/report-job";
import { todayIST } from "@/lib/time";

export async function sendReminderNowAction(): Promise<string> {
  await assertRole("ADMIN");
  const r = await runReminder({ manual: true });
  revalidatePath("/status");
  if (r.skipped) return `Skipped: ${r.skipped}.`;
  return `Reminders sent: ${r.sent}, failed: ${r.failed}, already sent earlier: ${r.alreadySent}.`;
}

export async function sendReportNowAction(
  _prev: string | null,
  formData: FormData,
): Promise<string> {
  await assertRole("ADMIN");
  const resend = formData.get("resend") === "1";
  const r = await runReport({ manual: true, resend, date: todayIST() });
  revalidatePath("/status");
  revalidatePath("/admin/logs");
  if (r.error) return `Failed: ${r.error}`;
  if (r.skipped) return `Skipped: ${r.skipped}.`;
  return r.aiSummary ? "Report sent with AI summary." : "Report sent (without AI summary).";
}

export async function reminderFormAction(): Promise<string> {
  return sendReminderNowAction();
}
