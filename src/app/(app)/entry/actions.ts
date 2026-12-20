"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { assertRole } from "@/lib/session";
import { getSettings, toDbDate } from "@/lib/settings";
import { isEditable, todayIST } from "@/lib/time";
import { entrySchema, type EntryInput, type ParsedEntry } from "@/lib/validation";

export type SaveResult = { ok: true } | { ok: false; error: string };

/** Creates or replaces the signed-in user's entry for today. */
export async function saveEntryAction(input: EntryInput): Promise<SaveResult> {
  const user = await assertRole("FACULTY");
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
  if (!data.onLeave && data.fees.some((f) => f.classId && !classIds.has(f.classId))) {
    return { ok: false, error: "Choose a valid class for the fees follow-up." };
  }

  await saveEntryRows({ userId: user.id, date, data, editedByAdmin: false });
  revalidatePath("/entry");
  return { ok: true };
}

export async function saveEntryRows(args: {
  userId: string;
  date: string;
  data: ParsedEntry;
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
    await tx.feesItem.deleteMany({ where: { entryId: entry.id } });
    await tx.admissionItem.deleteMany({ where: { entryId: entry.id } });
    await tx.researchItem.deleteMany({ where: { entryId: entry.id } });
    if (!data.onLeave) {
      const entryId = entry.id;
      await tx.periodItem.createMany({
        data: data.periods.map((p) => ({
          entryId,
          hour: p.hour,
          // A one-hour row stores no end hour; a block stores its last hour.
          endHour: p.endHour && p.endHour > p.hour ? p.endHour : null,
          isLab: p.isLab,
          classId: p.classId,
          subjectId: p.subjectId,
          activity: p.activity,
          remarks: p.remarks,
        })),
      });
      await tx.otherWorkItem.createMany({
        data: data.others.map((o) => ({ entryId, category: o.category, details: o.details })),
      });
      await tx.feesItem.createMany({
        data: data.fees.map((f) => ({
          entryId,
          classId: f.classId,
          studentsContacted: f.studentsContacted,
          remarks: f.remarks,
        })),
      });
      await tx.admissionItem.createMany({
        data: data.admissions.map((a) => ({ entryId, activity: a.activity, count: a.count, remarks: a.remarks })),
      });
      await tx.researchItem.createMany({
        data: data.research.map((r) => ({
          entryId,
          type: r.type,
          title: r.title,
          stage: r.stage,
          notes: r.notes,
        })),
      });
    }
  });
}
