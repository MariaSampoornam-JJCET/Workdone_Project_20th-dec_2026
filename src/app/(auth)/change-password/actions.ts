"use server";

import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { signOut } from "@/auth";
import { assertSignedIn } from "@/lib/session";

export async function changePasswordAction(
  _prev: string | null,
  formData: FormData,
): Promise<string | null> {
  const session = await assertSignedIn();
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("next") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (next.length < 10) return "New password must be at least 10 characters.";
  if (next !== confirm) return "The new passwords do not match.";
  if (next === current) return "Choose a password different from the current one.";

  const user = await db.user.findUnique({ where: { id: session.id } });
  if (!user || !(await bcrypt.compare(current, user.passwordHash))) {
    return "Current password is incorrect.";
  }

  await db.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await bcrypt.hash(next, 12),
      mustChangePassword: false,
      sessionVersion: { increment: 1 },
    },
  });

  // Force a fresh sign-in so the session no longer carries mustChangePassword.
  await signOut({ redirectTo: "/login" });
  return null;
}
