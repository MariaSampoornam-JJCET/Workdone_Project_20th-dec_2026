import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole, assertRole } from "@/lib/session";
import { toDateString, toDbDate } from "@/lib/settings";
import { ui } from "@/lib/ui";

async function addHoliday(formData: FormData) {
  "use server";
  await assertRole("ADMIN");
  const date = String(formData.get("date") ?? "");
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 100);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !reason) return;
  await db.holiday.upsert({
    where: { date: toDbDate(date) },
    update: { reason },
    create: { date: toDbDate(date), reason },
  });
  revalidatePath("/admin/holidays");
}

async function removeHoliday(formData: FormData) {
  "use server";
  await assertRole("ADMIN");
  const date = String(formData.get("date") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
  await db.holiday.deleteMany({ where: { date: toDbDate(date) } });
  revalidatePath("/admin/holidays");
}

export default async function HolidaysPage() {
  await requireRole("ADMIN");
  const holidays = await db.holiday.findMany({ orderBy: { date: "asc" } });
  return (
    <div className="space-y-6">
      <h1 className={ui.h1}>Holidays</h1>
      <section className={ui.card}>
        <form action={addHoliday} className="flex flex-wrap gap-2">
          <input type="date" name="date" required className={`${ui.input} max-w-44`} />
          <input name="reason" placeholder="Reason" required className={`${ui.input} max-w-xs`} />
          <button className={ui.btn}>Add holiday</button>
        </form>
        <p className="mt-2 text-xs text-slate-500">
          No reminders or reports are sent on holidays. Sundays are skipped automatically through the working-days setting.
        </p>
      </section>
      <section className={ui.card}>
        {holidays.length === 0 ? (
          <p className="text-sm text-slate-500">No holidays added.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {holidays.map((h) => (
              <li key={h.date.toISOString()} className="flex items-center justify-between py-2 text-sm">
                <span>
                  <b>{toDateString(h.date)}</b> – {h.reason}
                </span>
                <form action={removeHoliday}>
                  <input type="hidden" name="date" value={toDateString(h.date)} />
                  <button className={ui.btnDanger}>Remove</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
