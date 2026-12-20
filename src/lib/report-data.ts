import { db } from "@/lib/db";
import { loadExpectedPeople, splitStatus } from "@/lib/day-status";
import { ENTRY_INCLUDE, entryToDay } from "@/lib/entry-view";
import {
  academicWorkSummary,
  admissionSummary,
  composeColumns,
  researchSummary,
  type Columns,
  type DayInput,
} from "@/lib/report-columns";
import { getSettings, toDbDate } from "@/lib/settings";
import type { AdmissionActivity, ResearchType, WorkCategory } from "@/lib/validation";

export type ReportRow = {
  userId: string;
  name: string;
  designation: string | null;
  onLeave: boolean;
  /** The raw content of the day, used for the AI summary. */
  day: DayInput;
  /** The same content split into Academic / Fees follow up / Admission / Research work. */
  columns: Columns;
};

export type ReportData = {
  date: string;
  department: string;
  departmentShort: string;
  /** "Academic Work" line of the summary. */
  academicWork: string;
  /** "Fees follow up" line of the summary, or null when nobody reported fees work. */
  feesLine: string | null;
  /** "Admission work" line of the summary, or null when there was none. */
  admissionWork: string | null;
  /** "Research work" line of the summary, or null when there was none. */
  researchWork: string | null;
  totalPeople: number;
  submittedCount: number;
  onLeaveCount: number;
  rows: ReportRow[];
  notSubmitted: { userId: string; name: string }[];
};

export async function buildReportData(date: string): Promise<ReportData> {
  const [settings, people, entries] = await Promise.all([
    getSettings(),
    loadExpectedPeople(),
    db.dailyEntry.findMany({
      where: { date: toDbDate(date), user: { role: "FACULTY", active: true } },
      include: { user: { select: { name: true, designation: true } }, ...ENTRY_INCLUDE },
      orderBy: { user: { name: "asc" } },
    }),
  ]);

  const { submitted, onLeave, pending } = splitStatus(
    people,
    entries.map((e) => ({ userId: e.userId, status: e.status })),
  );

  const working = entries.filter((e) => e.status !== "ON_LEAVE");
  const rows: ReportRow[] = entries.map((e) => {
    const isLeave = e.status === "ON_LEAVE";
    const day = entryToDay(e);
    return {
      userId: e.userId,
      name: e.user.name,
      designation: e.user.designation,
      onLeave: isLeave,
      day,
      columns: composeColumns(day, isLeave),
    };
  });

  const academicWork = academicWorkSummary(
    working.map((e) => ({
      hasPeriods: e.periods.length > 0,
      hasLab: e.periods.some((p) => p.isLab),
      categories: e.others.map((o) => o.category as WorkCategory),
    })),
  );
  const hasFees = working.some((e) => e.fees.length > 0);

  return {
    date,
    department: settings.departmentName,
    departmentShort: settings.departmentShort,
    academicWork,
    feesLine: hasFees ? settings.feesNote || null : null,
    admissionWork: admissionSummary(
      working.flatMap((e) => e.admissions.map((a) => a.activity as AdmissionActivity)),
    ),
    researchWork: researchSummary(working.flatMap((e) => e.research.map((r) => r.type as ResearchType))),
    totalPeople: people.length,
    submittedCount: submitted.length,
    onLeaveCount: onLeave.length,
    rows,
    notSubmitted: pending.map((p) => ({ userId: p.id, name: p.name })),
  };
}
