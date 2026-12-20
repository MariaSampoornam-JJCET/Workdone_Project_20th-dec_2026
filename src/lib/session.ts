import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import type { AppRole } from "@/auth.config";
import { db } from "@/lib/db";

export type VerifiedUser = {
  id: string;
  name: string;
  email: string;
  role: AppRole;
  mustChangePassword: boolean;
};

/**
 * The signed-in user, re-checked against the database on every request:
 * the account must still exist and be active, and the session must carry the
 * current sessionVersion (bumped on password reset or deactivation).
 * Role and mustChangePassword come from the database, not the token.
 * Returns null when there is no valid session.
 */
export const verifyUser = cache(async (): Promise<VerifiedUser | null> => {
  const session = await auth();
  if (!session?.user?.id) return null;
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      active: true,
      mustChangePassword: true,
      sessionVersion: true,
    },
  });
  if (!user || !user.active || user.sessionVersion !== session.user.sessionVersion) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    mustChangePassword: user.mustChangePassword,
  };
});

/** For pages: returns the user, or redirects. A revoked session is cleared first,
 *  otherwise the proxy would bounce between /login and / forever. */
export async function requireUser(opts: { allowMustChange?: boolean } = {}) {
  const user = await verifyUser();
  if (!user) redirect("/api/session-expired");
  if (user.mustChangePassword && !opts.allowMustChange) redirect("/change-password");
  return user;
}

/** Returns the user if their role is allowed, else redirects home. */
export async function requireRole(...roles: AppRole[]) {
  const user = await requireUser();
  if (!roles.includes(user.role)) redirect("/");
  return user;
}

/** For server actions: throws instead of redirecting. */
export async function assertRole(...roles: AppRole[]) {
  const user = await verifyUser();
  if (!user || user.mustChangePassword || !roles.includes(user.role)) {
    throw new Error("Not allowed");
  }
  return user;
}

/** For the change-password action only: allowed while a change is still required. */
export async function assertSignedIn() {
  const user = await verifyUser();
  if (!user) throw new Error("Not allowed");
  return user;
}
