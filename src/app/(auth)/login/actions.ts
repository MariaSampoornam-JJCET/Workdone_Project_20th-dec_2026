"use server";

import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { AuthError } from "next-auth";
import { signIn } from "@/auth";
import { db } from "@/lib/db";
import { checkLoginRate, rateKey } from "@/lib/rate-limit";

const GENERIC = "Invalid email or password, or too many attempts. Try again later.";

/**
 * Tells someone who signed up that their account is still waiting for the
 * admin, but only when the password is right, so the message cannot be used to
 * find out which emails are registered.
 */
async function pendingApprovalNotice(email: string, password: string): Promise<boolean> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  if (!checkLoginRate(rateKey("pending", `${email}|${ip}`))) return false;
  const user = await db.user.findUnique({
    where: { email: email.trim().toLowerCase() },
    select: { passwordHash: true, active: true, pendingApproval: true },
  });
  if (!user || user.active || !user.pendingApproval) return false;
  return bcrypt.compare(password, user.passwordHash);
}

export async function loginAction(
  _prev: string | null,
  formData: FormData,
): Promise<string | null> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  try {
    await signIn("credentials", { email, password, redirectTo: "/" });
    return null;
  } catch (error) {
    if (error instanceof AuthError) {
      if (await pendingApprovalNotice(email, password)) {
        return "Your account is waiting for admin approval. You can sign in once it is approved.";
      }
      return GENERIC;
    }
    throw error; // the redirect after a successful sign-in
  }
}
