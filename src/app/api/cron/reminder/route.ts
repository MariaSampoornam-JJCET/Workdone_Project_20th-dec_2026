import { NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron-auth";
import { runReminder } from "@/lib/reminder";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isCronAuthorized(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  return NextResponse.json(await runReminder());
}
