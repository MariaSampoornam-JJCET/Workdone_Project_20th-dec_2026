import { NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron-auth";
import { runReport } from "@/lib/report-job";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  if (!isCronAuthorized(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  return NextResponse.json(await runReport());
}
