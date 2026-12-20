import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { toDateString, toDbDate } from "@/lib/settings";
import { todayIST } from "@/lib/time";
import { ui } from "@/lib/ui";
import { CATEGORY_LABELS, type WORK_CATEGORIES } from "@/lib/validation";

function daysAgo(date: string, n: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export default async function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; user?: string }>;
}) {
  const me = await requireUser();
  const sp = await searchParams;
  const today = todayIST();
  const from = sp.from && DATE_RE.test(sp.from) ? sp.from : daysAgo(today, 14);
  const to = sp.to && DATE_RE.test(sp.to) ? sp.to : today;

  // Faculty always see only themselves. Admin/HOD may pick anyone.
  const canPick = me.role !== "FACULTY";
  const people = canPick
    ? await db.user.findMany({
        where: { role: { in: ["FACULTY", "ADMIN"] } },
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      })
    : [];
  // Default to yourself when you are in the list (admin), else the first person (HOD).
  const fallbackId = people.some((p) => p.id === me.id) ? me.id : (people[0]?.id ?? me.id);
  const userId = canPick ? (sp.user ?? fallbackId) : me.id;

  const entries = await db.dailyEntry.findMany({
    where: { userId, date: { gte: toDbDate(from), lte: toDbDate(to) } },
    include: { periods: { orderBy: { hour: "asc" }, include: { class: true, subject: true } }, others: true },
    orderBy: { date: "desc" },
  });

  const csvQuery = new URLSearchParams({ from, to, user: userId }).toString();

  return (
    <div className="space-y-5">
      <h1 className={ui.h1}>History</h1>
      <form className={`${ui.card} flex flex-wrap items-end gap-3`}>
        {canPick && (
          <div>
            <label className={ui.label}>Faculty</label>
            <select name="user" defaultValue={userId} className={ui.input}>
              {people.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label className={ui.label}>From</label>
          <input type="date" name="from" defaultValue={from} className={ui.input} />
        </div>
        <div>
          <label className={ui.label}>To</label>
          <input type="date" name="to" defaultValue={to} className={ui.input} />
        </div>
        <button className={ui.btn}>Show</button>
        <a href={`/api/history/export?${csvQuery}`} className={ui.btnGhost}>Download CSV</a>
      </form>

      {entries.length === 0 ? (
        <p className="text-sm text-slate-500">No entries in this range.</p>
      ) : (
        <div className="space-y-3">
          {entries.map((e) => (
            <section key={e.id} className={ui.card}>
              <h2 className={`${ui.h2} mb-2`}>
                {toDateString(e.date)}{" "}
                <span className="text-sm font-normal text-slate-500">
                  {e.status === "ON_LEAVE" ? "On leave" : "Submitted"}
                  {e.editedByAdmin ? " · edited by admin" : ""}
                </span>
              </h2>
              {e.periods.length > 0 && (
                <ul className="mb-2 space-y-0.5 text-sm">
                  {e.periods.map((p) => (
                    <li key={p.id}>
                      <b>Hour {p.hour}</b> – {p.class.label} – {p.subject.code}: {p.activity}
                    </li>
                  ))}
                </ul>
              )}
              {e.others.length > 0 && (
                <p className="text-sm text-slate-700">
                  <b>Other works:</b>{" "}
                  {e.others
                    .map(
                      (o) =>
                        CATEGORY_LABELS[o.category as (typeof WORK_CATEGORIES)[number]] +
                        (o.details ? ` (${o.details})` : ""),
                    )
                    .join(", ")}
                </p>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
