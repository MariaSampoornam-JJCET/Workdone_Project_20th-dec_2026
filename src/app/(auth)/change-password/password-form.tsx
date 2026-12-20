"use client";

import { useActionState } from "react";
import { changePasswordAction } from "./actions";
import { ui } from "@/lib/ui";

export function PasswordForm() {
  const [error, formAction, pending] = useActionState(changePasswordAction, null);
  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label className={ui.label} htmlFor="current">Current password</label>
        <input id="current" name="current" type="password" required autoComplete="current-password" className={ui.input} />
      </div>
      <div>
        <label className={ui.label} htmlFor="next">New password (min 10 characters)</label>
        <input id="next" name="next" type="password" required minLength={10} autoComplete="new-password" className={ui.input} />
      </div>
      <div>
        <label className={ui.label} htmlFor="confirm">Confirm new password</label>
        <input id="confirm" name="confirm" type="password" required minLength={10} autoComplete="new-password" className={ui.input} />
      </div>
      {error && <p className={ui.error}>{error}</p>}
      <button type="submit" disabled={pending} className={`${ui.btn} w-full`}>
        {pending ? "Saving..." : "Change password"}
      </button>
    </form>
  );
}
