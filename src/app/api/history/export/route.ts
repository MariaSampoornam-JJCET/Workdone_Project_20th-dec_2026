import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ENTRY_INCLUDE, entryToDay } from "@/lib/entry-view";
import { hoursText } from "@/lib/report-columns";
import { toDateString, toDbDate } from "@/lib/settings";
import { ADMISSION_LABELS, CATEGORY_LABELS, RESEARCH_STAGE_LABELS, RESEARCH_TYPE_LABELS } from "@/lib/validation";
import { verifyUser } from "@/lib/session";

export const dynamic = "force-dynamic";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Guards against spreadsheet formula injection and quotes CSV fields. */
function csv(value: string | number): string {
  let s = String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replaceAll('"', '""')}"`;
}

export async function GET(request: Request) {
  const me = await verifyUser();
  if (!me || me.mustChangePassword) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const from = url.searchParams.get("from") ?? "";
  const to = url.searchParams.get("to") ?? "";
  if (!DATE_RE.test(from) || !DATE_RE.test(to)) {
    return NextResponse.json({ error: "bad date range" }, { status: 400 });
  }
  const days = (Date.parse(to) - Date.parse(from)) / 86_400_000;
  if (!(days >= 0) || days > 366) {
    return NextResponse.json({ error: "range must be 0 to 366 days" }, { status: 400 });
  }
  // Faculty can only export their own data.
  const requested = url.searchParams.get("user");
  const userId = me.role === "FACULTY" || !requested ? me.id : requested;

  const entries = await db.dailyEntry.findMany({
    where: { userId, date: { gte: toDbDate(from), lte: toDbDate(to) } },
    include: { user: { select: { name: true } }, ...ENTRY_INCLUDE },
    orderBy: { date: "asc" },
  });

  // One row per work item: Date, Faculty, Status, Section, Hours, Class, Subject, Details.
  const lines = [["Date", "Faculty", "Status", "Section", "Hours", "Class", "Subject", "Details"].map(csv).join(",")];
  const add = (e: (typeof entries)[number], section: string, hours: string, cls: string, subject: string, details: string) =>
    lines.push([toDateString(e.date), e.user.name, e.status, section, hours, cls, subject, details].map(csv).join(","));

  for (const e of entries) {
    const day = entryToDay(e);
    if (e.status === "ON_LEAVE") add(e, "Leave", "", "", "", "On leave");
    for (const p of day.periods) {
      add(e, p.isLab ? "Lab" : "Class", hoursText(p.hour, p.endHour).replace("Hours ", "").replace("Hour ", ""), p.classLabel, p.subjectLabel, p.activity);
    }
    for (const o of day.others) add(e, "Academic", "", "", "", CATEGORY_LABELS[o.category] + (o.details ? `: ${o.details}` : ""));
    for (const f of day.fees) {
      add(e, "Fees follow up", "", f.classLabel ?? "", "", [f.studentsContacted !== null ? `${f.studentsContacted} students contacted` : "", f.remarks].filter(Boolean).join(" – "));
    }
    for (const a of day.admissions) {
      add(e, "Admission", "", "", "", ADMISSION_LABELS[a.activity] + (a.count !== null ? ` (${a.count})` : "") + (a.remarks ? `: ${a.remarks}` : ""));
    }
    for (const r of day.research) {
      add(e, "Research work", "", "", "", `${RESEARCH_TYPE_LABELS[r.type]}: ${r.title} – ${RESEARCH_STAGE_LABELS[r.stage]}${r.notes ? `. ${r.notes}` : ""}`);
    }
  }

  return new NextResponse(lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="work-done-${from}_to_${to}.csv"`,
    },
  });
}
