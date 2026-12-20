import { describe, expect, it } from "vitest";
import { splitStatus } from "./split-status";
import { entrySchema } from "./validation";
import { checkLoginRate, clearLoginRate, rateKey } from "./rate-limit";
import { inWindow } from "./time";

describe("splitStatus", () => {
  const people = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];
  it("separates submitted, on leave and pending", () => {
    const r = splitStatus(people, [
      { userId: "a", status: "SUBMITTED" },
      { userId: "b", status: "ON_LEAVE" },
    ]);
    expect(r.submitted.map((p) => p.id)).toEqual(["a"]);
    expect(r.onLeave.map((p) => p.id)).toEqual(["b"]);
    expect(r.pending.map((p) => p.id)).toEqual(["c", "d"]);
  });
  it("ignores entries from people who are not expected", () => {
    const r = splitStatus(people, [{ userId: "zzz", status: "SUBMITTED" }]);
    expect(r.pending).toHaveLength(4);
  });
});

describe("entrySchema", () => {
  const schema = entrySchema(8);
  const period = { hour: 1, classId: "c1", subjectId: "s1", activity: "Unit 1 intro" };

  it("accepts a normal entry", () => {
    expect(schema.safeParse({ onLeave: false, periods: [period], others: [] }).success).toBe(true);
  });
  it("accepts leave with nothing else", () => {
    expect(schema.safeParse({ onLeave: true, periods: [], others: [] }).success).toBe(true);
  });
  it("rejects duplicate hours", () => {
    const r = schema.safeParse({ onLeave: false, periods: [period, { ...period, activity: "x" }], others: [] });
    expect(r.success).toBe(false);
  });
  it("rejects hours outside 1..N", () => {
    expect(schema.safeParse({ onLeave: false, periods: [{ ...period, hour: 9 }], others: [] }).success).toBe(false);
    expect(schema.safeParse({ onLeave: false, periods: [{ ...period, hour: 0 }], others: [] }).success).toBe(false);
  });
  it("rejects an empty entry that is not leave", () => {
    expect(schema.safeParse({ onLeave: false, periods: [], others: [] }).success).toBe(false);
  });
  it("rejects a blank activity", () => {
    expect(schema.safeParse({ onLeave: false, periods: [{ ...period, activity: "  " }], others: [] }).success).toBe(false);
  });
});

describe("login rate limit", () => {
  it("blocks after 5 attempts and clears on success", () => {
    const key = "rate@test";
    clearLoginRate(key);
    const results = Array.from({ length: 7 }, () => checkLoginRate(key));
    expect(results).toEqual([true, true, true, true, true, false, false]);
    clearLoginRate(key);
    expect(checkLoginRate(key)).toBe(true);
  });

  it("does not let one IP lock the same account out for another IP", () => {
    const attacker = rateKey("admin@test", "1.1.1.1");
    const owner = rateKey("admin@test", "2.2.2.2");
    clearLoginRate(attacker);
    clearLoginRate(owner);
    for (let i = 0; i < 10; i++) checkLoginRate(attacker);
    expect(checkLoginRate(attacker)).toBe(false);
    expect(checkLoginRate(owner)).toBe(true);
  });

  it("allows attempts again once the 15 minute window has passed", () => {
    const key = rateKey("window@test", "3.3.3.3");
    clearLoginRate(key);
    const t0 = 1_000_000;
    for (let i = 0; i < 6; i++) checkLoginRate(key, t0);
    expect(checkLoginRate(key, t0)).toBe(false);
    expect(checkLoginRate(key, t0 + 16 * 60 * 1000)).toBe(true);
  });
});

describe("inWindow", () => {
  it("is true from the scheduled minute until the grace period ends", () => {
    // 14:30 IST = 09:00 UTC
    expect(inWindow("14:30", 60, new Date("2026-12-21T09:00:00Z"))).toBe(true);
    expect(inWindow("14:30", 60, new Date("2026-12-21T09:59:00Z"))).toBe(true);
    expect(inWindow("14:30", 60, new Date("2026-12-21T08:59:00Z"))).toBe(false);
    expect(inWindow("14:30", 60, new Date("2026-12-21T10:01:00Z"))).toBe(false);
  });
});
