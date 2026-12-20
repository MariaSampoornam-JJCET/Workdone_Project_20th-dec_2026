import Link from "next/link";
import { requireUser } from "@/lib/session";
import { signOut } from "@/auth";
import { ui } from "@/lib/ui";

const links: { href: string; label: string; roles: string[] }[] = [
  { href: "/entry", label: "Today's entry", roles: ["FACULTY", "ADMIN"] },
  { href: "/history", label: "History", roles: ["FACULTY", "ADMIN", "HOD"] },
  { href: "/status", label: "Status board", roles: ["ADMIN", "HOD"] },
  { href: "/reports", label: "Reports", roles: ["ADMIN", "HOD"] },
  { href: "/admin/faculty", label: "Faculty", roles: ["ADMIN"] },
  { href: "/admin/masters", label: "Classes & subjects", roles: ["ADMIN"] },
  { href: "/admin/holidays", label: "Holidays", roles: ["ADMIN"] },
  { href: "/admin/settings", label: "Settings", roles: ["ADMIN"] },
  { href: "/admin/logs", label: "Mail logs", roles: ["ADMIN"] },
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3">
          <span className="font-semibold text-slate-900">Work Done Report</span>
          <nav className="flex flex-1 flex-wrap gap-x-4 gap-y-1 text-sm">
            {links
              .filter((l) => l.roles.includes(user.role))
              .map((l) => (
                <Link key={l.href} href={l.href} className="text-slate-600 hover:text-indigo-700">
                  {l.label}
                </Link>
              ))}
          </nav>
          <div className="flex items-center gap-3 text-sm text-slate-600">
            <span>
              {user.name} <span className="text-slate-400">({user.role})</span>
            </span>
            <Link href="/change-password" className="hover:text-indigo-700">Password</Link>
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/login" });
              }}
            >
              <button className={ui.btnGhost}>Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}
