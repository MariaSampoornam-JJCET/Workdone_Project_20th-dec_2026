import type { NextAuthConfig } from "next-auth";

export type AppRole = "FACULTY" | "ADMIN" | "HOD";

declare module "next-auth" {
  interface User {
    role?: AppRole;
    mustChangePassword?: boolean;
    sessionVersion?: number;
  }
  interface Session {
    user: {
      id: string;
      name: string;
      email: string;
      role: AppRole;
      mustChangePassword: boolean;
      sessionVersion: number;
    };
  }
}

/** Edge-safe config (no database). Used by the proxy for optimistic checks.
 *  Real authorization is re-checked on the server in src/lib/session.ts. */
export const authConfig = {
  pages: { signIn: "/login" },
  session: { strategy: "jwt", maxAge: 60 * 60 * 12 },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;
      const user = auth?.user;
      if (pathname === "/login" || pathname === "/signup") {
        return user ? Response.redirect(new URL("/", request.nextUrl)) : true;
      }
      if (!user) return false;
      if (user.mustChangePassword && pathname !== "/change-password") {
        return Response.redirect(new URL("/change-password", request.nextUrl));
      }
      if (pathname.startsWith("/admin") && user.role !== "ADMIN") {
        return Response.redirect(new URL("/", request.nextUrl));
      }
      if (
        (pathname.startsWith("/status") || pathname.startsWith("/reports")) &&
        user.role === "FACULTY"
      ) {
        return Response.redirect(new URL("/", request.nextUrl));
      }
      return true;
    },
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.mustChangePassword = user.mustChangePassword;
        token.sessionVersion = user.sessionVersion;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.id as string;
      session.user.role = token.role as AppRole;
      session.user.mustChangePassword = Boolean(token.mustChangePassword);
      session.user.sessionVersion = Number(token.sessionVersion ?? 0);
      return session;
    },
  },
} satisfies NextAuthConfig;
