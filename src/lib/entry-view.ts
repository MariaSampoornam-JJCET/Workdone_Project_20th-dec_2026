import type { DayInput } from "./report-columns";
import type {
  AdmissionActivity,
  ResearchStage,
  ResearchType,
  WorkCategory,
} from "./validation";

/** Prisma `include` that loads everything one day's entry shows. */
export const ENTRY_INCLUDE = {
  periods: { orderBy: { hour: "asc" as const }, include: { class: true, subject: true } },
  others: true,
  fees: { include: { class: true } },
  admissions: true,
  research: true,
};

/** The parts of a loaded entry that the report and history need. */
export type EntryRecord = {
  periods: {
    hour: number;
    endHour: number | null;
    isLab: boolean;
    activity: string;
    class: { label: string };
    subject: { code: string };
  }[];
  others: { category: string; details: string | null }[];
  fees: { class: { label: string } | null; studentsContacted: number | null; remarks: string | null }[];
  admissions: { activity: string; count: number | null; remarks: string | null }[];
  research: { type: string; title: string; stage: string; notes: string | null }[];
};

export function entryToDay(e: EntryRecord): DayInput {
  return {
    periods: e.periods.map((p) => ({
      hour: p.hour,
      endHour: p.endHour,
      isLab: p.isLab,
      classLabel: p.class.label,
      subjectLabel: p.subject.code,
      activity: p.activity,
    })),
    others: e.others.map((o) => ({ category: o.category as WorkCategory, details: o.details ?? "" })),
    fees: e.fees.map((f) => ({
      classLabel: f.class?.label ?? null,
      studentsContacted: f.studentsContacted,
      remarks: f.remarks ?? "",
    })),
    admissions: e.admissions.map((a) => ({
      activity: a.activity as AdmissionActivity,
      count: a.count,
      remarks: a.remarks ?? "",
    })),
    research: e.research.map((r) => ({
      type: r.type as ResearchType,
      title: r.title,
      stage: r.stage as ResearchStage,
      notes: r.notes ?? "",
    })),
  };
}
