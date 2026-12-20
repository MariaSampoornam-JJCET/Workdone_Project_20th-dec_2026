"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { assertRole } from "@/lib/session";

export async function addClassAction(formData: FormData) {
  await assertRole("ADMIN");
  const label = String(formData.get("label") ?? "").trim();
  if (!label || label.length > 40) return;
  await db.classSection.upsert({ where: { label }, update: { active: true }, create: { label } });
  revalidatePath("/admin/masters");
}

export async function addSubjectAction(formData: FormData) {
  await assertRole("ADMIN");
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  const name = String(formData.get("name") ?? "").trim();
  if (!code || !name || code.length > 20 || name.length > 100) return;
  await db.subject.upsert({ where: { code }, update: { name, active: true }, create: { code, name } });
  revalidatePath("/admin/masters");
}

export async function toggleClassAction(formData: FormData) {
  await assertRole("ADMIN");
  const id = String(formData.get("id") ?? "");
  const row = await db.classSection.findUnique({ where: { id } });
  if (row) await db.classSection.update({ where: { id }, data: { active: !row.active } });
  revalidatePath("/admin/masters");
}

export async function toggleSubjectAction(formData: FormData) {
  await assertRole("ADMIN");
  const id = String(formData.get("id") ?? "");
  const row = await db.subject.findUnique({ where: { id } });
  if (row) await db.subject.update({ where: { id }, data: { active: !row.active } });
  revalidatePath("/admin/masters");
}
