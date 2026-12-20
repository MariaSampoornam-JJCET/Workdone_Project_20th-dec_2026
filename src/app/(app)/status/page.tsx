import { requireRole } from "@/lib/session";
import { loadDayStatus } from "@/lib/day-status";
import { getSettings } from "@/lib/settings";
import { todayIST } from "@/lib/time";
import { ui } from "@/lib/ui";
import { AdminButtons } from "./buttons";

export const dynamic = "force-dynamic";

function Column(props: { title: string; tone: string; people: { id: string; name: string; designation: string | null }[] }) {
  return (
    <section className={ui.card}>
      <h2 className={`${ui.h2} mb-2 flex items-center gap-2`}>
        {props.title}
        <span className={`rounded-full px-2 py-0.5 text-xs ${props.tone}`}>{props.people.length}</span>
      </h2>
      {props.people.length === 0 ? (
        <p className="text-sm text-slate-500">None</p>
      ) : (
        <ul className="space-y-1 text-sm">
          {props.people.map((p) => (
            <li key={p.id}>
              {p.name}
              {p.designation ? <span className="text-slate-400"> ({p.designation})</span> : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default async function StatusPage() {
  const user = await requireRole("ADMIN", "HOD");
  const date = todayIST();
  const [settings, day] = await Promise.all([getSettings(), loadDayStatus(date)]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className={ui.h1}>Status board – {date}</h1>
        <p className="text-sm text-slate-600">
          {day.submitted.length + day.onLeave.length} of {day.people.length} reported · reminder at{" "}
          {settings.reminderTime}, report at {settings.reportTime} IST
        </p>
      </div>
      {user.role === "ADMIN" && (
        <div className={ui.card}>
          <AdminButtons />
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-3">
        <Column title="Submitted" tone="bg-green-100 text-green-800" people={day.submitted} />
        <Column title="On leave" tone="bg-amber-100 text-amber-800" people={day.onLeave} />
        <Column title="Pending" tone="bg-red-100 text-red-800" people={day.pending} />
      </div>
    </div>
  );
}
