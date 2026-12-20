import { db } from "@/lib/db";

export type AppSettings = {
  reminderTime: string;
  reportTime: string;
  cutoffTime: string;
  hoursPerDay: number;
  workingDays: number[];
  departmentName: string;
  departmentShort: string;
  feesNote: string;
  hodEmail: string;
  principalEmail: string;
  adminEmail: string;
  ccList: string[];
};

export const DEFAULT_SETTINGS: AppSettings = {
  reminderTime: "14:30",
  reportTime: "15:30",
  cutoffTime: "15:30",
  hoursPerDay: 8,
  workingDays: [1, 2, 3, 4, 5, 6],
  departmentName: "Department of Information Technology",
  departmentShort: "IT",
  feesNote: "HOD and Class Coordinators are following up the fee's payment.",
  hodEmail: "",
  principalEmail: "",
  adminEmail: "",
  ccList: [],
};

export async function getSettings(): Promise<AppSettings> {
  const rows = await db.setting.findMany();
  const merged: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const r of rows) merged[r.key] = r.value;
  return merged as AppSettings;
}

export async function saveSettings(values: Partial<AppSettings>) {
  await db.$transaction(
    Object.entries(values).map(([key, value]) =>
      db.setting.upsert({
        where: { key },
        update: { value: value as never },
        create: { key, value: value as never },
      }),
    ),
  );
}

export async function getHolidayDates(): Promise<string[]> {
  const rows = await db.holiday.findMany({ select: { date: true } });
  return rows.map((r) => toDateString(r.date));
}

/** YYYY-MM-DD string to the Date Prisma expects for @db.Date columns. */
export function toDbDate(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

/** @db.Date value back to a YYYY-MM-DD string. */
export function toDateString(date: Date): string {
  return date.toISOString().slice(0, 10);
}
