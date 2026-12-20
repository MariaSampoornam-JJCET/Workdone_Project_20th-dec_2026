import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import type { AiSummary } from "@/lib/ai-summary";
import { buildReportData } from "@/lib/report-data";
import { renderReportDocx } from "@/lib/report-docx";
import { toDbDate } from "@/lib/settings";
import { verifyUser } from "@/lib/session";

export const dynamic = "force-dynamic";

const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export async function GET(_req: Request, ctx: { params: Promise<{ date: string }> }) {
  const user = await verifyUser();
  if (!user || user.mustChangePassword || user.role === "FACULTY") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const { date } = await ctx.params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: "bad date" }, { status: 400 });
  }
  const [data, stored] = await Promise.all([
    buildReportData(date),
    db.dailyReport.findUnique({ where: { date: toDbDate(date) } }),
  ]);
  const file = await renderReportDocx(data, (stored?.summaryJson as AiSummary | null) ?? null);
  return new NextResponse(new Uint8Array(file), {
    headers: {
      "Content-Type": DOCX,
      "Content-Disposition": `attachment; filename="work-done-${date}.docx"`,
    },
  });
}
