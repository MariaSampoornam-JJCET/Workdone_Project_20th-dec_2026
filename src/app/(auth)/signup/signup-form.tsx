"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signupAction } from "./actions";
import { ui } from "@/lib/ui";

export function SignupForm() {
  const [result, formAction, pending] = useActionState(signupAction, null);

  if (result?.message) {
    return (
      <div className="space-y-4">
        <p className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800">{result.message}</p>
        <Link href="/login" className={`${ui.btn} block w-full text-center`}>
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label className={ui.label} htmlFor="name">Full name</label>
        <input id="name" name="name" required autoComplete="name" className={ui.input} />
      </div>
      <div>
        <label className={ui.label} htmlFor="email">College email</label>
        <input id="email" name="email" type="email" required autoComplete="username" placeholder="name@jjcet.ac.in" className={ui.input} />
      </div>
      <div>
        <label className={ui.label} htmlFor="designation">Designation (optional)</label>
        <input id="designation" name="designation" placeholder="Assistant Professor / TA" className={ui.input} />
      </div>
      <div>
        <label className={ui.label} htmlFor="password">Password (10+ characters)</label>
        <input id="password" name="password" type="password" required minLength={10} autoComplete="new-password" className={ui.input} />
      </div>
      <div>
        <label className={ui.label} htmlFor="confirm">Confirm password</label>
        <input id="confirm" name="confirm" type="password" required minLength={10} autoComplete="new-password" className={ui.input} />
      </div>
      {result?.error && <p className={ui.error}>{result.error}</p>}
      <button type="submit" disabled={pending} className={`${ui.btn} w-full`}>
        {pending ? "Creating..." : "Create account"}
      </button>
      <p className="text-center text-sm text-slate-500">
        Already registered?{" "}
        <Link href="/login" className="font-medium text-slate-900 underline">Sign in</Link>
      </p>
    </form>
  );
}
