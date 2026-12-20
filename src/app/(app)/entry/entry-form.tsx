"use client";

import { useState, useTransition, type ReactNode } from "react";
import { saveEntryAction } from "./actions";
import { ui } from "@/lib/ui";
import {
  ADMISSION_ACTIVITIES,
  ADMISSION_LABELS,
  CATEGORY_LABELS,
  MAX_BLOCK_HOURS,
  RESEARCH_STAGE_LABELS,
  RESEARCH_TYPES,
  RESEARCH_TYPE_LABELS,
  STAGES_BY_TYPE,
  WORK_CATEGORIES,
  type AdmissionActivity,
  type ResearchStage,
  type ResearchType,
  type WorkCategory,
} from "@/lib/validation";

type Option = { id: string; label: string };
type PeriodRow = {
  hour: number;
  endHour: number;
  isLab: boolean;
  classId: string;
  subjectId: string;
  activity: string;
  remarks: string;
};
type OtherRow = { category: WorkCategory; details: string };
type FeesRow = { classId: string; studentsContacted: string; remarks: string };
type AdmissionRow = { activity: AdmissionActivity; count: string; remarks: string };
type ResearchRow = { type: ResearchType; title: string; stage: ResearchStage; notes: string };

export type InitialEntry = {
  onLeave: boolean;
  periods: PeriodRow[];
  others: OtherRow[];
  fees: FeesRow[];
  admissions: AdmissionRow[];
  research: ResearchRow[];
};

function Section(props: { title: string; hint: string; onAdd?: ReactNode; children: ReactNode }) {
  return (
    <section className={ui.card}>
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h2 className={ui.h2}>{props.title}</h2>
        <div className="flex gap-2">{props.onAdd}</div>
      </div>
      <p className="mb-3 text-xs text-slate-500">{props.hint}</p>
      {props.children}
    </section>
  );
}

const rowBox = "grid gap-2 rounded-md border border-slate-200 p-3 md:grid-cols-12";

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
  const [fees, setFees] = useState<FeesRow[]>(initial?.fees ?? []);
  const [admissions, setAdmissions] = useState<AdmissionRow[]>(initial?.admissions ?? []);
  const [research, setResearch] = useState<ResearchRow[]>(initial?.research ?? []);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const allHours = Array.from({ length: hoursPerDay }, (_, i) => i + 1);

  /** Hours already used by every row except `skip`. */
  function takenHours(skip: number) {
    const taken = new Set<number>();
    periods.forEach((p, i) => {
      if (i === skip) return;
      for (let h = p.hour; h <= p.endHour; h++) taken.add(h);
    });
    return taken;
  }
  /** Last hour a block starting at `start` can reach (stops at the next used hour, max 4 hours). */
  function maxEnd(skip: number, start: number) {
    const taken = takenHours(skip);
    let end = start;
    while (end + 1 <= hoursPerDay && end + 1 - start + 1 <= MAX_BLOCK_HOURS && !taken.has(end + 1)) end++;
    return end;
  }

  function addPeriod(isLab: boolean) {
    const taken = takenHours(-1);
    const start = allHours.find((h) => !taken.has(h));
    if (!start) return;
    const reach = maxEnd(-1, start);
    // A lab defaults to a 3-hour block (or as much as is free).
    const endHour = isLab ? Math.min(start + 2, reach) : start;
    setPeriods([
      ...periods,
      { hour: start, endHour, isLab, classId: classes[0].id, subjectId: subjects[0].id, activity: "", remarks: "" },
    ]);
  }
  function updatePeriod(index: number, patch: Partial<PeriodRow>) {
    setPeriods(periods.map((p, i) => (i === index ? { ...p, ...patch } : p)));
  }
  function changeStart(index: number, start: number) {
    const reach = maxEnd(index, start);
    const span = periods[index].endHour - periods[index].hour;
    updatePeriod(index, { hour: start, endHour: Math.min(start + span, reach) });
  }

  function toggleOther(category: WorkCategory, on: boolean) {
    setOthers(on ? [...others, { category, details: "" }] : others.filter((o) => o.category !== category));
  }
  function updateOther(category: WorkCategory, details: string) {
    setOthers(others.map((o) => (o.category === category ? { ...o, details } : o)));
  }

  const num = (s: string) => (s.trim() === "" ? undefined : Number(s));

  function submit() {
    setMessage(null);
    startTransition(async () => {
      const result = await saveEntryAction({
        onLeave,
        periods: onLeave
          ? []
          : [...periods]
              .sort((a, b) => a.hour - b.hour)
              .map((p) => ({
                hour: p.hour,
                endHour: p.endHour > p.hour ? p.endHour : undefined,
                isLab: p.isLab,
                classId: p.classId,
                subjectId: p.subjectId,
                activity: p.activity,
                remarks: p.remarks || undefined,
              })),
        others: onLeave ? [] : others.map((o) => ({ ...o, details: o.details || undefined })),
        fees: onLeave
          ? []
          : fees.map((f) => ({
              classId: f.classId || undefined,
              studentsContacted: num(f.studentsContacted),
              remarks: f.remarks || undefined,
            })),
        admissions: onLeave
          ? []
          : admissions.map((a) => ({ activity: a.activity, count: num(a.count), remarks: a.remarks || undefined })),
        research: onLeave
          ? []
          : research.map((r) => ({ type: r.type, title: r.title, stage: r.stage, notes: r.notes || undefined })),
      });
      setMessage(result.ok ? { ok: true, text: "Saved." } : { ok: false, text: result.error });
    });
  }

  const noHourLeft = takenHours(-1).size >= hoursPerDay;

  return (
    <fieldset disabled={!editable || pending} className="space-y-5">
      <label className="flex items-center gap-2 text-sm font-medium text-slate-800">
        <input type="checkbox" checked={onLeave} onChange={(e) => setOnLeave(e.target.checked)} />
        On leave / no classes today
      </label>

      {!onLeave && (
        <>
          <Section
            title="1. Classes and labs"
            hint={`One row per class hour. For a lab or practical that runs 2 to ${MAX_BLOCK_HOURS} hours, add a lab row, pick the first and last hour, and write the combined work done.`}
            onAdd={
              <>
                <button type="button" onClick={() => addPeriod(false)} disabled={noHourLeft} className={ui.btnGhost}>
                  + Class hour
                </button>
                <button type="button" onClick={() => addPeriod(true)} disabled={noHourLeft} className={ui.btnGhost}>
                  + Lab / block
                </button>
              </>
            }
          >
            {periods.length === 0 && <p className="text-sm text-slate-500">No classes added.</p>}
            <div className="space-y-3">
              {periods.map((p, i) => {
                const taken = takenHours(i);
                const reach = maxEnd(i, p.hour);
                return (
                  <div key={i} className={rowBox}>
                    <select
                      aria-label="From hour"
                      value={p.hour}
                      onChange={(e) => changeStart(i, Number(e.target.value))}
                      className={`${ui.input} min-w-16 md:col-span-1`}
                    >
                      {allHours.map((h) => (
                        <option key={h} value={h} disabled={taken.has(h)}>{h}</option>
                      ))}
                    </select>
                    <select
                      aria-label="To hour"
                      value={p.endHour}
                      onChange={(e) => updatePeriod(i, { endHour: Number(e.target.value) })}
                      className={`${ui.input} min-w-16 md:col-span-1`}
                    >
                      {allHours.filter((h) => h >= p.hour && h <= reach).map((h) => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                    <label className="flex items-center gap-1.5 text-sm md:col-span-2">
                      <input
                        type="checkbox"
                        checked={p.isLab}
                        onChange={(e) => updatePeriod(i, { isLab: e.target.checked })}
                      />
                      Lab / practical
                    </label>
                    <select
                      aria-label="Class"
                      value={p.classId}
                      onChange={(e) => updatePeriod(i, { classId: e.target.value })}
                      className={`${ui.input} md:col-span-3`}
                    >
                      {classes.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                    </select>
                    <select
                      aria-label="Subject"
                      value={p.subjectId}
                      onChange={(e) => updatePeriod(i, { subjectId: e.target.value })}
                      className={`${ui.input} md:col-span-4`}
                    >
                      {subjects.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                    </select>
                    <button
                      type="button"
                      onClick={() => setPeriods(periods.filter((_, k) => k !== i))}
                      className={`${ui.btnDanger} md:col-span-1`}
                      aria-label="Remove row"
                    >
                      ✕
                    </button>
                    <textarea
                      aria-label="Covered activity"
                      placeholder={
                        p.endHour > p.hour
                          ? `Combined work done for hours ${p.hour}–${p.endHour} (experiment / topic, what was completed)`
                          : "Covered activity / topic"
                      }
                      maxLength={500}
                      rows={p.endHour > p.hour ? 3 : 1}
                      value={p.activity}
                      onChange={(e) => updatePeriod(i, { activity: e.target.value })}
                      className={`${ui.input} md:col-span-12`}
                    />
                  </div>
                );
              })}
            </div>
          </Section>

          <Section title="2. Other academic works" hint="Tick what you did and add details if useful.">
            <div className="grid gap-2 md:grid-cols-2">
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
                        className={`${ui.input} max-w-xs`}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </Section>

          <Section
            title="3. Fees follow-up"
            hint="Which class you followed up, how many students you contacted, and the outcome."
            onAdd={
              <button
                type="button"
                onClick={() => setFees([...fees, { classId: "", studentsContacted: "", remarks: "" }])}
                className={ui.btnGhost}
              >
                + Add
              </button>
            }
          >
            {fees.length === 0 && <p className="text-sm text-slate-500">No fees follow-up today.</p>}
            <div className="space-y-3">
              {fees.map((f, i) => (
                <div key={i} className={rowBox}>
                  <select
                    aria-label="Class followed up"
                    value={f.classId}
                    onChange={(e) => setFees(fees.map((x, k) => (k === i ? { ...x, classId: e.target.value } : x)))}
                    className={`${ui.input} md:col-span-3`}
                  >
                    <option value="">Class (optional)</option>
                    {classes.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                  </select>
                  <input
                    aria-label="Students contacted"
                    type="number"
                    min={0}
                    max={5000}
                    placeholder="Students contacted"
                    value={f.studentsContacted}
                    onChange={(e) => setFees(fees.map((x, k) => (k === i ? { ...x, studentsContacted: e.target.value } : x)))}
                    className={`${ui.input} md:col-span-3`}
                  />
                  <input
                    aria-label="Fees remarks"
                    placeholder="Remarks (e.g. parents informed, promised by Friday)"
                    maxLength={300}
                    value={f.remarks}
                    onChange={(e) => setFees(fees.map((x, k) => (k === i ? { ...x, remarks: e.target.value } : x)))}
                    className={`${ui.input} md:col-span-5`}
                  />
                  <button
                    type="button"
                    onClick={() => setFees(fees.filter((_, k) => k !== i))}
                    className={`${ui.btnDanger} md:col-span-1`}
                    aria-label="Remove row"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </Section>

          <Section
            title="4. Admission work"
            hint="Admission-related duties: calls, counselling, verification, school visits and so on."
            onAdd={
              <button
                type="button"
                onClick={() => setAdmissions([...admissions, { activity: ADMISSION_ACTIVITIES[0], count: "", remarks: "" }])}
                className={ui.btnGhost}
              >
                + Add
              </button>
            }
          >
            {admissions.length === 0 && <p className="text-sm text-slate-500">No admission work today.</p>}
            <div className="space-y-3">
              {admissions.map((a, i) => (
                <div key={i} className={rowBox}>
                  <select
                    aria-label="Admission activity"
                    value={a.activity}
                    onChange={(e) =>
                      setAdmissions(admissions.map((x, k) => (k === i ? { ...x, activity: e.target.value as AdmissionActivity } : x)))
                    }
                    className={`${ui.input} md:col-span-4`}
                  >
                    {ADMISSION_ACTIVITIES.map((act) => <option key={act} value={act}>{ADMISSION_LABELS[act]}</option>)}
                  </select>
                  <input
                    aria-label="Count"
                    type="number"
                    min={0}
                    max={5000}
                    placeholder="How many"
                    value={a.count}
                    onChange={(e) => setAdmissions(admissions.map((x, k) => (k === i ? { ...x, count: e.target.value } : x)))}
                    className={`${ui.input} md:col-span-2`}
                  />
                  <input
                    aria-label="Admission remarks"
                    placeholder="Remarks"
                    maxLength={300}
                    value={a.remarks}
                    onChange={(e) => setAdmissions(admissions.map((x, k) => (k === i ? { ...x, remarks: e.target.value } : x)))}
                    className={`${ui.input} md:col-span-5`}
                  />
                  <button
                    type="button"
                    onClick={() => setAdmissions(admissions.filter((_, k) => k !== i))}
                    className={`${ui.btnDanger} md:col-span-1`}
                    aria-label="Remove row"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </Section>

          <Section
            title="5. Research work"
            hint="ATAL FDP, journal, conference, patent or book work, with its title and how far it has progressed."
            onAdd={
              <button
                type="button"
                onClick={() =>
                  setResearch([...research, { type: "JOURNAL", title: "", stage: STAGES_BY_TYPE.JOURNAL[0], notes: "" }])
                }
                className={ui.btnGhost}
              >
                + Add
              </button>
            }
          >
            {research.length === 0 && <p className="text-sm text-slate-500">No research work today.</p>}
            <div className="space-y-3">
              {research.map((r, i) => (
                <div key={i} className={rowBox}>
                  <select
                    aria-label="Research type"
                    value={r.type}
                    onChange={(e) => {
                      const type = e.target.value as ResearchType;
                      const stage = STAGES_BY_TYPE[type].includes(r.stage) ? r.stage : STAGES_BY_TYPE[type][0];
                      setResearch(research.map((x, k) => (k === i ? { ...x, type, stage } : x)));
                    }}
                    className={`${ui.input} md:col-span-2`}
                  >
                    {RESEARCH_TYPES.map((t) => <option key={t} value={t}>{RESEARCH_TYPE_LABELS[t]}</option>)}
                  </select>
                  <input
                    aria-label="Title"
                    placeholder={r.type === "ATAL_FDP" ? "FDP title / programme" : "Title"}
                    maxLength={200}
                    value={r.title}
                    onChange={(e) => setResearch(research.map((x, k) => (k === i ? { ...x, title: e.target.value } : x)))}
                    className={`${ui.input} md:col-span-5`}
                  />
                  <select
                    aria-label="Progress"
                    value={r.stage}
                    onChange={(e) =>
                      setResearch(research.map((x, k) => (k === i ? { ...x, stage: e.target.value as ResearchStage } : x)))
                    }
                    className={`${ui.input} md:col-span-4`}
                  >
                    {STAGES_BY_TYPE[r.type].map((s) => <option key={s} value={s}>{RESEARCH_STAGE_LABELS[s]}</option>)}
                  </select>
                  <button
                    type="button"
                    onClick={() => setResearch(research.filter((_, k) => k !== i))}
                    className={`${ui.btnDanger} md:col-span-1`}
                    aria-label="Remove row"
                  >
                    ✕
                  </button>
                  <input
                    aria-label="Work done today"
                    placeholder="Work done today on this item (optional)"
                    maxLength={300}
                    value={r.notes}
                    onChange={(e) => setResearch(research.map((x, k) => (k === i ? { ...x, notes: e.target.value } : x)))}
                    className={`${ui.input} md:col-span-12`}
                  />
                </div>
              ))}
            </div>
          </Section>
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
