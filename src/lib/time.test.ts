import { describe, expect, it } from "vitest";
import { isEditable, isWorkingDay, todayIST, weekdayOf } from "./time";

describe("time helpers (IST)", () => {
  it("uses the IST date, not UTC", () => {
    // 20:00 UTC on 19 Dec is already 01:30 on 20 Dec in IST
    expect(todayIST(new Date("2026-12-19T20:00:00Z"))).toBe("2026-12-20");
  });

  it("finds the weekday", () => {
    expect(weekdayOf("2026-12-20")).toBe(0); // Sunday
    expect(weekdayOf("2026-12-21")).toBe(1); // Monday
  });

  it("skips Sundays and holidays", () => {
    const days = [1, 2, 3, 4, 5, 6];
    expect(isWorkingDay("2026-12-20", days, [])).toBe(false);
    expect(isWorkingDay("2026-12-21", days, [])).toBe(true);
    expect(isWorkingDay("2026-12-21", days, ["2026-12-21"])).toBe(false);
  });

  it("locks editing at the cutoff", () => {
    const before = new Date("2026-12-21T09:59:00Z"); // 15:29 IST
    const after = new Date("2026-12-21T10:00:00Z"); // 15:30 IST
    expect(isEditable("2026-12-21", "15:30", before)).toBe(true);
    expect(isEditable("2026-12-21", "15:30", after)).toBe(false);
    expect(isEditable("2026-12-20", "15:30", before)).toBe(false);
  });
});
