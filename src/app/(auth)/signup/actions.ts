"use server";

import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db";
import { isCollegeEmail } from "@/lib/passwords";
import { checkLoginRate, rateKey } from "@/lib/rate-limit";

export type SignupResult = { error?: string; message?: string } | null;

const schema = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email."),
  designation: z.string().trim().max(60).optional(),
  password: z.string().min(10, "Password must be at least 10 characters.").max(200),
  confirm: z.string(),
});

/**
 * Self-registration. The account is created as an inactive FACULTY user and
 * cannot sign in until an admin approves it, because the email address is not
 * verified and anyone could otherwise register as a colleague.
 */
export async function signupAction(
  _prev: SignupResult,
  formData: FormData,
): Promise<SignupResult> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  if (!checkLoginRate(rateKey("signup", ip))) {
    return { error: "Too many attempts. Try again in a few minutes." };
  }

  const parsed = schema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    designation: formData.get("designation") || undefined,
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form." };
  const { name, email, designation, password, confirm } = parsed.data;

  if (!isCollegeEmail(email)) return { error: "Use your college email (@jjcet.ac.in)." };
  if (password !== confirm) return { error: "The passwords do not match." };
  if (await db.user.findUnique({ where: { email } })) {
    return { error: "An account with this email already exists or is waiting for approval." };
  }

  await db.user.create({
    data: {
      name,
      email,
      designation,
      role: "FACULTY",
      active: false,
      pendingApproval: true,
      mustChangePassword: false, // they chose this password themselves
      passwordHash: await bcrypt.hash(password, 12),
    },
  });
  return {
    message: "Account created. You can sign in once the admin approves it.",
  };
}
