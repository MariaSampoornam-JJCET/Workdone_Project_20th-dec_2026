import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { toDateString } from "@/lib/settings";
import { ui } from "@/lib/ui";
import type { AiSummary } from "@/lib/ai-summary";

export default async function ReportsPage() {
  await requireRole("ADMIN", "HOD");
  const reports = await db.dailyReport.findMany({ orderBy: { date: "desc" }, take: 60 });
  return (
    <div className="space-y-5">
      <h1 className={ui.h1}>Reports</h1>
      {reports.length === 0 ? (
        <p className="text-sm text-slate-500">No reports have been sent yet.</p>
      ) : (
        <div className="space-y-3">
          {reports.map((r) => {
            const date = toDateString(r.date);
            const summary = r.summaryJson as AiSummary | null;
            return (
              <section key={date} className={ui.card}>
                <div className="flex items-center justify-between">
                  <h2 className={ui.h2}>{date}</h2>
                  <div className="flex gap-2">
                    <a href={`/api/reports/${date}/docx`} className={ui.btnGhost}>
                      Download Word
                    </a>
                    <a href={`/api/reports/${date}/pdf`} target="_blank" className={ui.btnGhost}>
                      Open PDF
                    </a>
                  </div>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Sent {r.sentAt ? r.sentAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : "–"}
                </p>
                {summary?.overview && <p className="mt-2 text-sm text-slate-700">{summary.overview}</p>}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
