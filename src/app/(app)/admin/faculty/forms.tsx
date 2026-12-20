"use client";

import { useActionState } from "react";
import { createUserAction, resetPasswordAction, type FacultyResult } from "./actions";
import { ui } from "@/lib/ui";

function Result({ state }: { state: FacultyResult }) {
  if (!state) return null;
  return state.error ? (
    <p className={ui.error}>{state.error}</p>
  ) : (
    <p className={ui.ok}>{state.message}</p>
  );
}

export function CreateUserForm() {
  const [state, action, pending] = useActionState(createUserAction, null);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-5">
      <input name="name" placeholder="Full name" required className={ui.input} />
      <input name="email" type="email" placeholder="name@jjcet.ac.in" required className={ui.input} />
      <input name="designation" placeholder="Designation (e.g. TA)" className={ui.input} />
      <select name="role" defaultValue="FACULTY" className={ui.input}>
        <option value="FACULTY">Faculty / TA</option>
        <option value="HOD">HOD</option>
        <option value="ADMIN">Admin</option>
      </select>
      <button disabled={pending} className={ui.btn}>Add user</button>
      <div className="sm:col-span-5"><Result state={state} /></div>
    </form>
  );
}

export function ResetPasswordForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(resetPasswordAction, null);
  return (
    <form action={action} className="inline">
      <input type="hidden" name="id" value={id} />
      <button disabled={pending} className={ui.btnGhost}>Reset password</button>
      {state && (
        <span className={state.error ? "ml-2 text-xs text-red-700" : "ml-2 text-xs text-green-700"}>
          {state.error ?? state.message}
        </span>
      )}
    </form>
  );
}
