import { db } from "@/lib/db";
import { toDbDate } from "@/lib/settings";

type NotifType = "REMINDER" | "REPORT" | "ALERT";

function isUniqueViolation(e: unknown) {
  return typeof e === "object" && e !== null && (e as { code?: string }).code === "P2002";
}

/** An "in progress" claim older than this is treated as a crashed run and may be retried. */
export const STALE_CLAIM_MS = 10 * 60 * 1000;

/**
 * Atomically claims the right to send one notification. The unique key
 * (type, userId, date) means two concurrent runs cannot both claim it.
 * Returns false if it was already sent or is being sent. A previous
 * FAILED attempt (with a real error) may be retried, and so may an
 * "in progress" claim older than STALE_CLAIM_MS (the function was killed).
 */
export async function claimNotification(
  type: NotifType,
  userId: string,
  date: string,
): Promise<boolean> {
  try {
    await db.notificationLog.create({
      data: { type, userId, date: toDbDate(date), status: "FAILED", error: "in progress" },
    });
    return true;
  } catch (e) {
    if (!isUniqueViolation(e)) throw e;
    const existing = await db.notificationLog.findUnique({
      where: { type_userId_date: { type, userId, date: toDbDate(date) } },
    });
    if (!existing || existing.status !== "FAILED") return false;
    const stale = Date.now() - existing.updatedAt.getTime() > STALE_CLAIM_MS;
    if (existing.error === "in progress" && !stale) return false;
    // Compare-and-set on updatedAt so two retries cannot both take over the same claim.
    const taken = await db.notificationLog.updateMany({
      where: { id: existing.id, status: "FAILED", updatedAt: existing.updatedAt },
      data: { error: "in progress" },
    });
    return taken.count === 1;
  }
}

export async function finishNotification(
  type: NotifType,
  userId: string,
  date: string,
  status: "SENT" | "FAILED",
  error?: string,
) {
  await db.notificationLog.update({
    where: { type_userId_date: { type, userId, date: toDbDate(date) } },
    data: { status, error: status === "SENT" ? null : (error ?? "unknown error").slice(0, 500) },
  });
}

/** Admin "resend": forget the previous attempt so the job can run again. */
export async function resetNotification(type: NotifType, userId: string, date: string) {
  await db.notificationLog.deleteMany({
    where: { type, userId, date: toDbDate(date) },
  });
}
