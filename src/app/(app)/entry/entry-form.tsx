"use client";

import { useState, useTransition } from "react";
import { saveEntryAction } from "./actions";
import { ui } from "@/lib/ui";
import { CATEGORY_LABELS, WORK_CATEGORIES } from "@/lib/validation";

type Option = { id: string; label: string };
type Category = (typeof WORK_CATEGORIES)[number];
type PeriodRow = { hour: number; classId: string; subjectId: string; activity: string; remarks: string };
type OtherRow = { category: Category; details: string };
export type InitialEntry = { onLeave: boolean; periods: PeriodRow[]; others: OtherRow[] };

export function EntryForm(props: {
  classes: Option[];
  subjects: Option[];
  hoursPerDay: number;
  initial: InitialEntry | null;
  editable: boolean;
}) {
  const { classes, subjects, hoursPerDay, initial, editable } = props;
  const [onLeave, setOnLeave] = useState(initial?.onLeave ?? false);
  const [periods, setPeriods] = useState<PeriodRow[]>(initial?.periods ?? []);
  const [others, setOthers] = useState<OtherRow[]>(initial?.others ?? []);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const usedHours = new Set(periods.map((p) => p.hour));
  const nextFreeHour = Array.from({ length: hoursPerDay }, (_, i) => i + 1).find((h) => !usedHours.has(h));

  function addPeriod() {
    if (!nextFreeHour) return;
    setPeriods([
      ...periods,
      { hour: nextFreeHour, classId: classes[0].id, subjectId: subjects[0].id, activity: "", remarks: "" },
    ]);
  }
  function updatePeriod(index: number, patch: Partial<PeriodRow>) {
    setPeriods(periods.map((p, i) => (i === index ? { ...p, ...patch } : p)));
  }
  function toggleOther(category: Category, on: boolean) {
    setOthers(on ? [...others, { category, details: "" }] : others.filter((o) => o.category !== category));
  }
  function updateOther(category: Category, details: string) {
    setOthers(others.map((o) => (o.category === category ? { ...o, details } : o)));
  }

  function submit() {
    setMessage(null);
    startTransition(async () => {
      const result = await saveEntryAction({
        onLeave,
        periods: onLeave
          ? []
          : [...periods]
              .sort((a, b) => a.hour - b.hour)
              .map((p) => ({ ...p, remarks: p.remarks || undefined })),
        others: onLeave ? [] : others.map((o) => ({ ...o, details: o.details || undefined })),
      });
      setMessage(result.ok ? { ok: true, text: "Saved." } : { ok: false, text: result.error });
    });
  }

  return (
    <fieldset disabled={!editable || pending} className="space-y-5">
      <label className="flex items-center gap-2 text-sm font-medium text-slate-800">
        <input type="checkbox" checked={onLeave} onChange={(e) => setOnLeave(e.target.checked)} />
        On leave / no classes today
      </label>

      {!onLeave && (
        <>
          <section className={ui.card}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className={ui.h2}>Hour-wise classes</h2>
              <button type="button" onClick={addPeriod} disabled={!nextFreeHour} className={ui.btnGhost}>
                + Add hour
              </button>
            </div>
            {periods.length === 0 && <p className="text-sm text-slate-500">No classes added.</p>}
            <div className="space-y-3">
              {periods.map((p, i) => (
                <div key={i} className="grid gap-2 rounded-md border border-slate-200 p-3 md:grid-cols-12">
                  <select
                    aria-label="Hour"
                    value={p.hour}
                    onChange={(e) => updatePeriod(i, { hour: Number(e.target.value) })}
                    className={`${ui.input} md:col-span-1`}
                  >
                    {Array.from({ length: hoursPerDay }, (_, k) => k + 1).map((h) => (
                      <option key={h} value={h} disabled={usedHours.has(h) && h !== p.hour}>
                        {h}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Class"
                    value={p.classId}
                    onChange={(e) => updatePeriod(i, { classId: e.target.value })}
                    className={`${ui.input} md:col-span-2`}
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>{c.label}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Subject"
                    value={p.subjectId}
                    onChange={(e) => updatePeriod(i, { subjectId: e.target.value })}
                    className={`${ui.input} md:col-span-3`}
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>{s.label}</option>
                    ))}
                  </select>
                  <input
                    aria-label="Covered activity"
                    placeholder="Covered activity / topic"
                    maxLength={300}
                    value={p.activity}
                    onChange={(e) => updatePeriod(i, { activity: e.target.value })}
                    className={`${ui.input} md:col-span-5`}
                  />
                  <button
                    type="button"
                    onClick={() => setPeriods(periods.filter((_, k) => k !== i))}
                    className={`${ui.btnDanger} md:col-span-1`}
                    aria-label="Remove row"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className={ui.card}>
            <h2 className={`${ui.h2} mb-3`}>Other works</h2>
            <div className="space-y-2">
              {WORK_CATEGORIES.map((cat) => {
                const row = others.find((o) => o.category === cat);
                return (
                  <div key={cat} className="flex flex-wrap items-center gap-3">
                    <label className="flex w-48 items-center gap-2 text-sm">
                      <input type="checkbox" checked={Boolean(row)} onChange={(e) => toggleOther(cat, e.target.checked)} />
                      {CATEGORY_LABELS[cat]}
                    </label>
                    {row && (
                      <input
                        placeholder="Details (optional)"
                        maxLength={300}
                        value={row.details}
                        onChange={(e) => updateOther(cat, e.target.value)}
                        className={`${ui.input} max-w-md`}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}

      {message && <p className={message.ok ? ui.ok : ui.error}>{message.text}</p>}
      {editable ? (
        <button type="button" onClick={submit} className={ui.btn}>
          {pending ? "Saving..." : initial ? "Update entry" : "Submit entry"}
        </button>
      ) : (
        <p className="text-sm text-slate-500">This entry is locked. Contact the admin for changes.</p>
      )}
    </fieldset>
  );
}
