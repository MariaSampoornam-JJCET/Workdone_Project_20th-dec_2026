import {
  ADMISSION_LABELS,
  CATEGORY_LABELS,
  RESEARCH_STAGE_LABELS,
  RESEARCH_TYPE_LABELS,
  WORK_CATEGORIES,
  type AdmissionActivity,
  type ResearchStage,
  type ResearchType,
  type WorkCategory,
} from "./validation";

export type PeriodLine = {
  hour: number;
  endHour: number | null;
  isLab: boolean;
  classLabel: string;
  subjectLabel: string;
  activity: string;
};
export type OtherLine = { category: WorkCategory; details: string };
export type FeesLine = { classLabel: string | null; studentsContacted: number | null; remarks: string };
export type AdmissionLine = { activity: AdmissionActivity; count: number | null; remarks: string };
export type ResearchLine = { type: ResearchType; title: string; stage: ResearchStage; notes: string };

export type DayInput = {
  periods: PeriodLine[];
  others: OtherLine[];
  fees: FeesLine[];
  admissions: AdmissionLine[];
  research: ResearchLine[];
};

/** The four work columns of the HOD report, one string per line of text. */
export type Columns = { academic: string[]; fees: string[]; admission: string[]; research: string[] };

const FEES_DEFAULT = "Follow up is being done";

export function hoursText(hour: number, endHour: number | null): string {
  return endHour && endHour > hour ? `Hours ${hour}–${endHour}` : `Hour ${hour}`;
}

/** Splits one person's day into the report columns. Pure, so it is easy to test. */
export function composeColumns(day: DayInput, onLeave: boolean): Columns {
  const cols: Columns = { academic: [], fees: [], admission: [], research: [] };
  if (onLeave) {
    cols.academic.push("On leave");
    return cols;
  }

  for (const p of day.periods) {
    const lab = p.isLab ? " · Lab" : "";
    cols.academic.push(
      `${hoursText(p.hour, p.endHour)}${lab} (${p.classLabel} – ${p.subjectLabel}): ${p.activity}`,
    );
  }
  for (const o of day.others) {
    const label = CATEGORY_LABELS[o.category];
    cols.academic.push(o.details ? `${label}: ${o.details}` : label);
  }

  for (const f of day.fees) {
    const parts = [
      f.classLabel,
      f.studentsContacted !== null ? `${f.studentsContacted} students contacted` : null,
      f.remarks || null,
    ].filter((x): x is string => Boolean(x));
    cols.fees.push(parts.length ? parts.join(" – ") : FEES_DEFAULT);
  }

  for (const a of day.admissions) {
    const count = a.count !== null ? ` (${a.count})` : "";
    cols.admission.push(`${ADMISSION_LABELS[a.activity]}${count}${a.remarks ? `: ${a.remarks}` : ""}`);
  }

  for (const r of day.research) {
    cols.research.push(
      `${RESEARCH_TYPE_LABELS[r.type]}: ${r.title} – ${RESEARCH_STAGE_LABELS[r.stage]}${r.notes ? `. ${r.notes}` : ""}`,
    );
  }
  return cols;
}

/** "Academic Work" line of the summary: what kinds of academic work were done that day. */
export function academicWorkSummary(
  people: { hasPeriods: boolean; hasLab?: boolean; categories: WorkCategory[] }[],
): string {
  const used = new Set<WorkCategory>();
  let classes = false;
  let labs = false;
  for (const p of people) {
    if (p.hasPeriods) classes = true;
    if (p.hasLab) labs = true;
    for (const c of p.categories) used.add(c);
  }
  const parts: string[] = [];
  if (classes) parts.push("Classes handled");
  if (labs) parts.push("Lab sessions");
  for (const c of WORK_CATEGORIES) if (used.has(c)) parts.push(CATEGORY_LABELS[c]);
  return parts.length ? parts.join(", ") : "None reported";
}

/** "Admission work: Counselling, School visit" style list, or null when there was none. */
export function admissionSummary(activities: AdmissionActivity[]): string | null {
  const set = new Set(activities);
  const labels = (Object.keys(ADMISSION_LABELS) as AdmissionActivity[])
    .filter((a) => set.has(a))
    .map((a) => ADMISSION_LABELS[a]);
  return labels.length ? labels.join(", ") : null;
}

/** "Research work: Journal, Patent" style list, or null when there was none. */
export function researchSummary(types: ResearchType[]): string | null {
  const set = new Set(types);
  const labels = (Object.keys(RESEARCH_TYPE_LABELS) as ResearchType[])
    .filter((t) => set.has(t))
    .map((t) => RESEARCH_TYPE_LABELS[t]);
  return labels.length ? labels.join(", ") : null;
}

/** "25.11.2024" from "2024-11-25". */
export function formatReportDate(date: string): string {
  const [y, m, d] = date.split("-");
  return `${d}.${m}.${y}`;
}
