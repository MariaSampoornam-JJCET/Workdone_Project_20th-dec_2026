"use client";

import { useActionState } from "react";
import { reminderFormAction, sendReportNowAction } from "./actions";
import { ui } from "@/lib/ui";

export function AdminButtons() {
  const [reminderMsg, reminderAction, reminderPending] = useActionState(
    async () => reminderFormAction(),
    null as string | null,
  );
  const [reportMsg, reportAction, reportPending] = useActionState(sendReportNowAction, null);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <form action={reminderAction}>
          <button disabled={reminderPending} className={ui.btn}>
            {reminderPending ? "Sending..." : "Send reminder now"}
          </button>
        </form>
        <form action={reportAction}>
          <input type="hidden" name="resend" value="0" />
          <button disabled={reportPending} className={ui.btnGhost}>
            {reportPending ? "Building report..." : "Send report now"}
          </button>
        </form>
        <form action={reportAction}>
          <input type="hidden" name="resend" value="1" />
          <button disabled={reportPending} className={ui.btnGhost}>Resend report</button>
        </form>
      </div>
      {reminderMsg && <p className="text-sm text-slate-700">{reminderMsg}</p>}
      {reportMsg && <p className="text-sm text-slate-700">{reportMsg}</p>}
    </div>
  );
}
