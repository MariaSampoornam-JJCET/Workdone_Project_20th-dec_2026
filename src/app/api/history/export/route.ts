import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { toDateString, toDbDate } from "@/lib/settings";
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
    include: {
      user: { select: { name: true } },
      periods: { orderBy: { hour: "asc" }, include: { class: true, subject: true } },
      others: true,
    },
    orderBy: { date: "asc" },
  });

  const lines = [["Date", "Faculty", "Status", "Hour", "Class", "Subject", "Activity", "Other works"].map(csv).join(",")];
  for (const e of entries) {
    const others = e.others.map((o) => `${o.category}${o.details ? `: ${o.details}` : ""}`).join("; ");
    if (e.periods.length === 0) {
      lines.push([toDateString(e.date), e.user.name, e.status, "", "", "", "", others].map(csv).join(","));
    }
    for (const p of e.periods) {
      lines.push(
        [toDateString(e.date), e.user.name, e.status, p.hour, p.class.label, p.subject.code, p.activity, others]
          .map(csv)
          .join(","),
      );
    }
  }

  return new NextResponse(lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="work-done-${from}_to_${to}.csv"`,
    },
  });
}
