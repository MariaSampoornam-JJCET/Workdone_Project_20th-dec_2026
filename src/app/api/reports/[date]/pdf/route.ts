import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import type { AiSummary } from "@/lib/ai-summary";
import { buildReportData } from "@/lib/report-data";
import { renderReportPdf } from "@/lib/report-pdf";
import { toDbDate } from "@/lib/settings";
import { verifyUser } from "@/lib/session";

export const dynamic = "force-dynamic";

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
  const pdf = await renderReportPdf(data, (stored?.summaryJson as AiSummary | null) ?? null);
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="work-done-${date}.pdf"`,
    },
  });
}
