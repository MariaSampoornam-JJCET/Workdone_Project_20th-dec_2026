"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { assertRole } from "@/lib/session";
import { generateTempPassword, isCollegeEmail } from "@/lib/passwords";

export type FacultyResult = { error?: string; message?: string } | null;

const createSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email(),
  role: z.enum(["FACULTY", "ADMIN", "HOD"]),
  designation: z.string().trim().max(60).optional(),
});

export async function createUserAction(
  _prev: FacultyResult,
  formData: FormData,
): Promise<FacultyResult> {
  await assertRole("ADMIN");
  const parsed = createSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    role: formData.get("role"),
    designation: formData.get("designation") || undefined,
  });
  if (!parsed.success) return { error: "Enter a valid name, email and role." };
  const { name, email, role, designation } = parsed.data;
  if (!isCollegeEmail(email)) return { error: "Email must end with @jjcet.ac.in." };
  if (await db.user.findUnique({ where: { email } })) {
    return { error: "A user with this email already exists." };
  }

  const temp = generateTempPassword();
  await db.user.create({
    data: {
      name,
      email,
      role,
      designation,
      passwordHash: await bcrypt.hash(temp, 12),
      mustChangePassword: true,
    },
  });
  revalidatePath("/admin/faculty");
  return { message: `Created ${email}. Temporary password (shown once): ${temp}` };
}

export async function resetPasswordAction(
  _prev: FacultyResult,
  formData: FormData,
): Promise<FacultyResult> {
  await assertRole("ADMIN");
  const id = String(formData.get("id") ?? "");
  const user = await db.user.findUnique({ where: { id } });
  if (!user) return { error: "User not found." };
  const temp = generateTempPassword();
  await db.user.update({
    where: { id },
    data: {
      passwordHash: await bcrypt.hash(temp, 12),
      mustChangePassword: true,
      sessionVersion: { increment: 1 },
    },
  });
  return { message: `New temporary password for ${user.email} (shown once): ${temp}` };
}

export async function toggleActiveAction(formData: FormData) {
  const admin = await assertRole("ADMIN");
  const id = String(formData.get("id") ?? "");
  if (id === admin.id) return; // an admin cannot deactivate themselves
  const user = await db.user.findUnique({ where: { id } });
  if (!user) return;
  await db.user.update({
    where: { id },
    data: { active: !user.active, pendingApproval: false, sessionVersion: { increment: 1 } },
  });
  revalidatePath("/admin/faculty");
}
