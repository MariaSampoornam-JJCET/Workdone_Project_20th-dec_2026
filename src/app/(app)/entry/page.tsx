import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { getSettings, toDbDate } from "@/lib/settings";
import { isEditable, todayIST } from "@/lib/time";
import { ui } from "@/lib/ui";
import { EntryForm, type InitialEntry } from "./entry-form";

export default async function EntryPage() {
  const user = await requireRole("FACULTY");
  const settings = await getSettings();
  const date = todayIST();

  const [classes, subjects, entry] = await Promise.all([
    db.classSection.findMany({ where: { active: true }, orderBy: { label: "asc" } }),
    db.subject.findMany({ where: { active: true }, orderBy: { code: "asc" } }),
    db.dailyEntry.findUnique({
      where: { userId_date: { userId: user.id, date: toDbDate(date) } },
      include: { periods: { orderBy: { hour: "asc" } }, others: true, fees: true, admissions: true, research: true },
    }),
  ]);

  const initial: InitialEntry | null = entry
    ? {
        onLeave: entry.status === "ON_LEAVE",
        periods: entry.periods.map((p) => ({
          hour: p.hour,
          endHour: p.endHour ?? p.hour,
          isLab: p.isLab,
          classId: p.classId,
          subjectId: p.subjectId,
          activity: p.activity,
          remarks: p.remarks ?? "",
        })),
        others: entry.others.map((o) => ({ category: o.category, details: o.details ?? "" })),
        fees: entry.fees.map((f) => ({
          classId: f.classId ?? "",
          studentsContacted: f.studentsContacted === null ? "" : String(f.studentsContacted),
          remarks: f.remarks ?? "",
        })),
        admissions: entry.admissions.map((a) => ({
          activity: a.activity,
          count: a.count === null ? "" : String(a.count),
          remarks: a.remarks ?? "",
        })),
        research: entry.research.map((r) => ({
          type: r.type,
          title: r.title,
          stage: r.stage,
          notes: r.notes ?? "",
        })),
      }
    : null;

  const editable = isEditable(date, settings.cutoffTime);

  return (
    <div className="space-y-4">
      <div>
        <h1 className={ui.h1}>Today&apos;s work done</h1>
        <p className="text-sm text-slate-600">
          {date} · {editable ? `Edit until ${settings.cutoffTime} IST` : "Locked"}
          {entry ? " · Submitted" : " · Not submitted yet"}
        </p>
      </div>
      {classes.length === 0 || subjects.length === 0 ? (
        <p className={ui.error}>
          No classes or subjects exist yet. Ask the admin to add them under Classes &amp; subjects.
        </p>
      ) : (
        <EntryForm
          classes={classes.map((c) => ({ id: c.id, label: c.label }))}
          subjects={subjects.map((s) => ({ id: s.id, label: `${s.code} – ${s.name}` }))}
          hoursPerDay={settings.hoursPerDay}
          initial={initial}
          editable={editable}
        />
      )}
    </div>
  );
}
