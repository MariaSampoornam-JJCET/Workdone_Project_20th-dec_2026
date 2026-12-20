"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { assertRole } from "@/lib/session";
import { getSettings, toDbDate } from "@/lib/settings";
import { isEditable, todayIST } from "@/lib/time";
import { entrySchema, type EntryInput } from "@/lib/validation";

export type SaveResult = { ok: true } | { ok: false; error: string };

/** Creates or replaces the signed-in user's entry for today. */
export async function saveEntryAction(input: EntryInput): Promise<SaveResult> {
  const user = await assertRole("FACULTY", "ADMIN");
  const settings = await getSettings();
  const date = todayIST();

  if (!isEditable(date, settings.cutoffTime)) {
    return { ok: false, error: `Entries lock at ${settings.cutoffTime} IST. Ask the admin to edit.` };
  }

  const parsed = entrySchema(settings.hoursPerDay).safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid entry." };
  }
  const data = parsed.data;

  // Class and subject must exist and be active.
  const [classes, subjects] = await Promise.all([
    db.classSection.findMany({ where: { active: true }, select: { id: true } }),
    db.subject.findMany({ where: { active: true }, select: { id: true } }),
  ]);
  const classIds = new Set(classes.map((c) => c.id));
  const subjectIds = new Set(subjects.map((s) => s.id));
  if (!data.onLeave && data.periods.some((p) => !classIds.has(p.classId) || !subjectIds.has(p.subjectId))) {
    return { ok: false, error: "Choose a valid class and subject for every row." };
  }

  await saveEntryRows({ userId: user.id, date, data, editedByAdmin: false });
  revalidatePath("/entry");
  return { ok: true };
}

export async function saveEntryRows(args: {
  userId: string;
  date: string;
  data: EntryInput;
  editedByAdmin: boolean;
}) {
  const { userId, date, data, editedByAdmin } = args;
  await db.$transaction(async (tx) => {
    const entry = await tx.dailyEntry.upsert({
      where: { userId_date: { userId, date: toDbDate(date) } },
      update: { status: data.onLeave ? "ON_LEAVE" : "SUBMITTED", editedByAdmin },
      create: {
        userId,
        date: toDbDate(date),
        status: data.onLeave ? "ON_LEAVE" : "SUBMITTED",
        editedByAdmin,
      },
    });
    await tx.periodItem.deleteMany({ where: { entryId: entry.id } });
    await tx.otherWorkItem.deleteMany({ where: { entryId: entry.id } });
    if (!data.onLeave) {
      await tx.periodItem.createMany({
        data: data.periods.map((p) => ({ ...p, entryId: entry.id })),
      });
      await tx.otherWorkItem.createMany({
        data: data.others.map((o) => ({ ...o, entryId: entry.id })),
      });
    }
  });
}
