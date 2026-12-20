import { requireUser } from "@/lib/session";
import { PasswordForm } from "./password-form";

export default async function ChangePasswordPage() {
  const user = await requireUser({ allowMustChange: true });
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-xl font-semibold text-slate-900">Change password</h1>
        <p className="mb-5 text-sm text-slate-500">
          {user.mustChangePassword
            ? "Set a new password before you continue."
            : "Choose a new password."}{" "}
          You will sign in again afterwards.
        </p>
        <PasswordForm />
      </div>
    </main>
  );
}
