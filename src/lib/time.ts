// All business-time logic lives here. Everything is Asia/Kolkata (IST).
const TZ = "Asia/Kolkata";

/** Current IST calendar date as YYYY-MM-DD. */
export function todayIST(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Current IST time as minutes since midnight. */
export function minutesNowIST(now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? 0) % 24;
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return h * 60 + m;
}

/** Weekday for a YYYY-MM-DD date: 0 = Sunday ... 6 = Saturday. */
export function weekdayOf(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

/** "HH:mm" to minutes since midnight. */
export function parseHHmm(value: string): number {
  const [h, m] = value.split(":").map(Number);
  return h * 60 + m;
}

export function isWorkingDay(
  date: string,
  workingDays: number[],
  holidays: string[],
): boolean {
  return workingDays.includes(weekdayOf(date)) && !holidays.includes(date);
}

/** True when now is within [scheduled, scheduled + graceMinutes] IST. Lets a
 *  cron endpoint ignore a scheduler that fires at the wrong hour. */
export function inWindow(
  scheduled: string,
  graceMinutes: number,
  now: Date = new Date(),
): boolean {
  const start = parseHHmm(scheduled);
  const current = minutesNowIST(now);
  return current >= start && current <= start + graceMinutes;
}

/** Faculty may edit only today's entry, and only before the cutoff. */
export function isEditable(
  entryDate: string,
  cutoff: string,
  now: Date = new Date(),
): boolean {
  return entryDate === todayIST(now) && minutesNowIST(now) < parseHHmm(cutoff);
}
