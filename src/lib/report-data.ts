import { db } from "@/lib/db";
import { loadExpectedPeople, splitStatus } from "@/lib/day-status";
import { getSettings, toDbDate } from "@/lib/settings";
import { CATEGORY_LABELS, type WORK_CATEGORIES } from "@/lib/validation";

export type ReportRow = {
  userId: string;
  name: string;
  designation: string | null;
  onLeave: boolean;
  periods: { hour: number; classLabel: string; subjectLabel: string; activity: string }[];
  others: { category: string; details: string }[];
};

export type ReportData = {
  date: string;
  department: string;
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
      include: {
        user: { select: { name: true, designation: true } },
        periods: {
          orderBy: { hour: "asc" },
          include: { class: true, subject: true },
        },
        others: true,
      },
      orderBy: { user: { name: "asc" } },
    }),
  ]);

  const { submitted, onLeave, pending } = splitStatus(
    people,
    entries.map((e) => ({ userId: e.userId, status: e.status })),
  );

  const rows: ReportRow[] = entries.map((e) => ({
    userId: e.userId,
    name: e.user.name,
    designation: e.user.designation,
    onLeave: e.status === "ON_LEAVE",
    periods: e.periods.map((p) => ({
      hour: p.hour,
      classLabel: p.class.label,
      subjectLabel: p.subject.code,
      activity: p.activity,
    })),
    others: e.others.map((o) => ({
      category: CATEGORY_LABELS[o.category as (typeof WORK_CATEGORIES)[number]],
      details: o.details ?? "",
    })),
  }));

  return {
    date,
    department: settings.departmentName,
    totalPeople: people.length,
    submittedCount: submitted.length,
    onLeaveCount: onLeave.length,
    rows,
    notSubmitted: pending.map((p) => ({ userId: p.id, name: p.name })),
  };
}
