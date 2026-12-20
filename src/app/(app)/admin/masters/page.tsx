import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { ui } from "@/lib/ui";
import {
  addClassAction,
  addSubjectAction,
  toggleClassAction,
  toggleSubjectAction,
} from "./actions";

export default async function MastersPage() {
  await requireRole("ADMIN");
  const [classes, subjects] = await Promise.all([
    db.classSection.findMany({ orderBy: { label: "asc" } }),
    db.subject.findMany({ orderBy: { code: "asc" } }),
  ]);

  return (
    <div className="space-y-6">
      <h1 className={ui.h1}>Classes and subjects</h1>
      <div className="grid gap-6 md:grid-cols-2">
        <section className={ui.card}>
          <h2 className={`${ui.h2} mb-3`}>Class / Section</h2>
          <form action={addClassAction} className="mb-4 flex gap-2">
            <input name="label" placeholder="e.g. II CSE B" required className={ui.input} />
            <button className={ui.btn}>Add</button>
          </form>
          <ul className="divide-y divide-slate-100">
            {classes.map((c) => (
              <li key={c.id} className="flex items-center justify-between py-2 text-sm">
                <span className={c.active ? "" : "text-slate-400 line-through"}>{c.label}</span>
                <form action={toggleClassAction}>
                  <input type="hidden" name="id" value={c.id} />
                  <button className={ui.btnGhost}>{c.active ? "Hide" : "Show"}</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
        <section className={ui.card}>
          <h2 className={`${ui.h2} mb-3`}>Subjects</h2>
          <form action={addSubjectAction} className="mb-4 flex gap-2">
            <input name="code" placeholder="Code (OOSE)" required className={`${ui.input} max-w-28`} />
            <input name="name" placeholder="Subject name" required className={ui.input} />
            <button className={ui.btn}>Add</button>
          </form>
          <ul className="divide-y divide-slate-100">
            {subjects.map((s) => (
              <li key={s.id} className="flex items-center justify-between py-2 text-sm">
                <span className={s.active ? "" : "text-slate-400 line-through"}>
                  <b>{s.code}</b> – {s.name}
                </span>
                <form action={toggleSubjectAction}>
                  <input type="hidden" name="id" value={s.id} />
                  <button className={ui.btnGhost}>{s.active ? "Hide" : "Show"}</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <p className="text-xs text-slate-500">
        Hidden items disappear from the entry dropdowns but stay on past reports.
      </p>
    </div>
  );
}
