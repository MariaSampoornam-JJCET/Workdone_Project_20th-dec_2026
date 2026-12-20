import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole, assertRole } from "@/lib/session";
import { getSettings, saveSettings } from "@/lib/settings";
import { ui } from "@/lib/ui";

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const emailOrBlank = z.union([z.literal(""), z.string().trim().toLowerCase().email()]);

const schema = z.object({
  reminderTime: hhmm,
  reportTime: hhmm,
  cutoffTime: hhmm,
  hoursPerDay: z.coerce.number().int().min(1).max(12),
  hodEmail: emailOrBlank,
  principalEmail: emailOrBlank,
  adminEmail: emailOrBlank,
  departmentName: z.string().trim().min(2).max(120),
  departmentShort: z.string().trim().min(1).max(12),
  feesNote: z.string().trim().max(300),
});

async function save(formData: FormData) {
  "use server";
  await assertRole("ADMIN");
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;
  const workingDays = formData.getAll("workingDays").map(Number).filter((n) => n >= 0 && n <= 6);
  const ccList = String(formData.get("ccList") ?? "")
    .split(/[,\n;]/)
    .map((s) => s.trim().toLowerCase())
    .filter((s) => z.string().email().safeParse(s).success);
  await saveSettings({ ...parsed.data, workingDays, ccList });
  revalidatePath("/admin/settings");
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default async function SettingsPage() {
  await requireRole("ADMIN");
  const s = await getSettings();
  return (
    <div className="space-y-6">
      <h1 className={ui.h1}>Settings</h1>
      <form action={save} className={`${ui.card} grid gap-4 md:grid-cols-2`}>
        <div>
          <label className={ui.label}>Department name (report heading)</label>
          <input name="departmentName" defaultValue={s.departmentName} required className={ui.input} />
        </div>
        <div>
          <label className={ui.label}>Short name (signature line, e.g. IT)</label>
          <input name="departmentShort" defaultValue={s.departmentShort} required className={ui.input} />
        </div>
        <div className="md:col-span-2">
          <label className={ui.label}>Fees follow-up note (printed in the report summary)</label>
          <input name="feesNote" defaultValue={s.feesNote} className={ui.input} />
        </div>
        <div>
          <label className={ui.label}>Reminder time (IST)</label>
          <input type="time" name="reminderTime" defaultValue={s.reminderTime} required className={ui.input} />
        </div>
        <div>
          <label className={ui.label}>Edit cutoff (IST)</label>
          <input type="time" name="cutoffTime" defaultValue={s.cutoffTime} required className={ui.input} />
        </div>
        <div>
          <label className={ui.label}>Report time (IST)</label>
          <input type="time" name="reportTime" defaultValue={s.reportTime} required className={ui.input} />
        </div>
        <div>
          <label className={ui.label}>Hours per day</label>
          <input type="number" min={1} max={12} name="hoursPerDay" defaultValue={s.hoursPerDay} required className={ui.input} />
        </div>
        <div>
          <label className={ui.label}>HOD email</label>
          <input type="email" name="hodEmail" defaultValue={s.hodEmail} className={ui.input} />
        </div>
        <div>
          <label className={ui.label}>Principal email (CC)</label>
          <input type="email" name="principalEmail" defaultValue={s.principalEmail} className={ui.input} />
        </div>
        <div>
          <label className={ui.label}>Admin email (CC and alerts)</label>
          <input type="email" name="adminEmail" defaultValue={s.adminEmail} className={ui.input} />
        </div>
        <div>
          <label className={ui.label}>Extra CC list (comma separated)</label>
          <input name="ccList" defaultValue={s.ccList.join(", ")} className={ui.input} />
        </div>
        <fieldset className="md:col-span-2">
          <legend className={ui.label}>Working days</legend>
          <div className="flex flex-wrap gap-4 text-sm">
            {DAYS.map((d, i) => (
              <label key={d} className="flex items-center gap-1.5">
                <input type="checkbox" name="workingDays" value={i} defaultChecked={s.workingDays.includes(i)} />
                {d}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="md:col-span-2">
          <button className={ui.btn}>Save settings</button>
          <p className="mt-2 text-xs text-slate-500">
            The external scheduler fires at fixed times. Jobs also check these times and the working days before sending anything.
          </p>
        </div>
      </form>
    </div>
  );
}
