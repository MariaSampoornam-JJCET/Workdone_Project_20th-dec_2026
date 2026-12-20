import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { ui } from "@/lib/ui";
import { CreateUserForm, ResetPasswordForm } from "./forms";
import { toggleActiveAction } from "./actions";

export default async function FacultyPage() {
  const admin = await requireRole("ADMIN");
  const users = await db.user.findMany({ orderBy: [{ role: "asc" }, { name: "asc" }] });

  return (
    <div className="space-y-6">
      <h1 className={ui.h1}>Faculty and users</h1>
      <section className={ui.card}>
        <h2 className={`${ui.h2} mb-3`}>Add a user</h2>
        <CreateUserForm />
        <p className="mt-2 text-xs text-slate-500">
          A temporary password is generated and shown once. The user must change it at first sign-in.
        </p>
      </section>
      <section className={`${ui.card} overflow-x-auto`}>
        <table className="min-w-full divide-y divide-slate-200">
          <thead>
            <tr>
              <th className={ui.th}>Name</th>
              <th className={ui.th}>Email</th>
              <th className={ui.th}>Role</th>
              <th className={ui.th}>Status</th>
              <th className={ui.th}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u.id}>
                <td className={ui.td}>
                  {u.name}
                  {u.designation ? <span className="text-slate-400"> ({u.designation})</span> : null}
                </td>
                <td className={ui.td}>{u.email}</td>
                <td className={ui.td}>{u.role}</td>
                <td className={ui.td}>{u.active ? "Active" : u.pendingApproval ? "Pending approval" : "Inactive"}</td>
                <td className={`${ui.td} space-x-2`}>
                  <ResetPasswordForm id={u.id} />
                  {u.id !== admin.id && (
                    <form action={toggleActiveAction} className="inline">
                      <input type="hidden" name="id" value={u.id} />
                      <button className={u.active ? ui.btnDanger : ui.btnGhost}>
                        {u.active ? "Deactivate" : u.pendingApproval ? "Approve" : "Activate"}
                      </button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
