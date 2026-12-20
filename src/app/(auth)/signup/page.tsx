import { SignupForm } from "./signup-form";

export default function SignupPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-xl font-semibold text-slate-900">Create an account</h1>
        <p className="mb-5 text-sm text-slate-500">
          Faculty and TAs register with their college email. An admin approves the account before you can sign in.
        </p>
        <SignupForm />
      </div>
    </main>
  );
}
