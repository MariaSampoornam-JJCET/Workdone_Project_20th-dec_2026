import { signOut } from "@/auth";

// Landing point for a revoked or invalid session: clears the cookie, then goes to /login.
export async function GET() {
  await signOut({ redirectTo: "/login" });
}
