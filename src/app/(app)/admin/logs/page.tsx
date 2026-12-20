import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { toDateString } from "@/lib/settings";
import { ui } from "@/lib/ui";

export const dynamic = "force-dynamic";

export default async function LogsPage() {
  await requireRole("ADMIN");
  const logs = await db.notificationLog.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  const users = await db.user.findMany({ select: { id: true, name: true } });
  const names = new Map(users.map((u) => [u.id, u.name]));
  return (
    <div className="space-y-5">
      <h1 className={ui.h1}>Mail logs</h1>
      <section className={`${ui.card} overflow-x-auto`}>
        <table className="min-w-full divide-y divide-slate-200">
          <thead>
            <tr>
              <th className={ui.th}>When (IST)</th>
              <th className={ui.th}>Type</th>
              <th className={ui.th}>For</th>
              <th className={ui.th}>Day</th>
              <th className={ui.th}>Status</th>
              <th className={ui.th}>Error</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className={ui.td}>{l.createdAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</td>
                <td className={ui.td}>{l.type}</td>
                <td className={ui.td}>{l.userId === "system" ? "HOD report" : (names.get(l.userId) ?? l.userId)}</td>
                <td className={ui.td}>{toDateString(l.date)}</td>
                <td className={`${ui.td} ${l.status === "FAILED" ? "text-red-700" : "text-green-700"}`}>{l.status}</td>
                <td className={`${ui.td} max-w-xs break-words text-xs`}>{l.error ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {logs.length === 0 && <p className="p-3 text-sm text-slate-500">Nothing sent yet.</p>}
      </section>
      <p className="text-xs text-slate-500">
        Failed sends are retried by the next scheduled run. Use Resend report on the Status board to resend a report.
      </p>
    </div>
  );
}
