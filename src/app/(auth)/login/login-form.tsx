"use client";

import { useActionState } from "react";
import { loginAction } from "./actions";
import { ui } from "@/lib/ui";

export function LoginForm() {
  const [error, formAction, pending] = useActionState(loginAction, null);
  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label className={ui.label} htmlFor="email">Email</label>
        <input id="email" name="email" type="email" required autoComplete="username" className={ui.input} />
      </div>
      <div>
        <label className={ui.label} htmlFor="password">Password</label>
        <input id="password" name="password" type="password" required autoComplete="current-password" className={ui.input} />
      </div>
      {error && <p className={ui.error}>{error}</p>}
      <button type="submit" disabled={pending} className={`${ui.btn} w-full`}>
        {pending ? "Signing in..." : "Sign in"}
      </button>
    </form>
  );
}
