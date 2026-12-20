import { db } from "@/lib/db";
import { toDbDate } from "@/lib/settings";
import { splitStatus } from "@/lib/split-status";

export { splitStatus };

export type Person = { id: string; name: string; email: string; designation: string | null };
/** Active faculty/TAs (role FACULTY) are the people expected to report. */
export async function loadExpectedPeople(): Promise<Person[]> {
  return db.user.findMany({
    where: { active: true, role: "FACULTY" },
    select: { id: true, name: true, email: true, designation: true },
    orderBy: { name: "asc" },
  });
}

export async function loadDayStatus(date: string) {
  const [people, entries] = await Promise.all([
    loadExpectedPeople(),
    db.dailyEntry.findMany({
      where: { date: toDbDate(date) },
      select: { userId: true, status: true },
    }),
  ]);
  return { people, ...splitStatus(people, entries) };
}
