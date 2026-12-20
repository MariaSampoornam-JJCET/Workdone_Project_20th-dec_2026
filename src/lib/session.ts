import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import type { AppRole } from "@/auth.config";

/** Returns the signed-in user or redirects to /login. */
export const requireUser = cache(async () => {
  const session = await auth();
  if (!session?.user) redirect("/login");
  return session.user;
});

/** Returns the signed-in user if their role is allowed, else redirects home. */
export async function requireRole(...roles: AppRole[]) {
  const user = await requireUser();
  if (!roles.includes(user.role)) redirect("/");
  return user;
}

/** For server actions: throw instead of redirecting. */
export async function assertRole(...roles: AppRole[]) {
  const session = await auth();
  const user = session?.user;
  if (!user || !roles.includes(user.role)) throw new Error("Not allowed");
  return user;
}
