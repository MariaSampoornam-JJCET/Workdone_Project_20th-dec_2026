import NextAuth from "next-auth";
import { authConfig } from "./auth.config";

// Optimistic redirects only. Every page and action re-checks the session.
export default NextAuth(authConfig).auth;

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.svg$).*)"],
};
