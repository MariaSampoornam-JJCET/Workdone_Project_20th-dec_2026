import { describe, expect, it } from "vitest";
import {
  academicWorkSummary,
  admissionSummary,
  composeColumns,
  formatReportDate,
  hoursText,
  researchSummary,
  type DayInput,
} from "./report-columns";
import { entrySchema, STAGES_BY_TYPE } from "./validation";

const empty: DayInput = { periods: [], others: [], fees: [], admissions: [], research: [] };
const cls = { classLabel: "II IT A", subjectLabel: "OOP", isLab: false, endHour: null };

describe("composeColumns", () => {
  it("fills Academic, Fees, Admission and Research from one day", () => {
    const c = composeColumns(
      {
        periods: [{ ...cls, hour: 2, activity: "Model lab" }],
        others: [
          { category: "RECORD_CORRECTION", details: "" },
          { category: "MARK_ENTRY", details: "Model exam" },
        ],
        fees: [{ classLabel: "II IT A", studentsContacted: 12, remarks: "parents informed" }],
        admissions: [{ activity: "COUNSELLING", count: 4, remarks: "" }],
        research: [{ type: "JOURNAL", title: "IoT security", stage: "DRAFT_READY", notes: "Wrote section 3" }],
      },
      false,
    );
    expect(c.academic).toEqual(["Hour 2 (II IT A – OOP): Model lab", "Record correction", "Mark entry: Model exam"]);
    expect(c.fees).toEqual(["II IT A – 12 students contacted – parents informed"]);
    expect(c.admission).toEqual(["Counselling (4)"]);
    expect(c.research).toEqual(["Journal: IoT security – Draft ready. Wrote section 3"]);
  });

  it("combines a multi-hour lab into one line", () => {
    const c = composeColumns(
      { ...empty, periods: [{ ...cls, hour: 5, endHour: 7, isLab: true, activity: "Exp 4 and 5 completed" }] },
      false,
    );
    expect(c.academic).toEqual(["Hours 5–7 · Lab (II IT A – OOP): Exp 4 and 5 completed"]);
  });

  it("uses the default fees line when no detail is given", () => {
    expect(composeColumns({ ...empty, fees: [{ classLabel: null, studentsContacted: null, remarks: "" }] }, false).fees).toEqual([
      "Follow up is being done",
    ]);
  });

  it("shows leave in the Academic column and nothing else", () => {
    const c = composeColumns({ ...empty, admissions: [{ activity: "CAMPAIGN", count: null, remarks: "" }] }, true);
    expect(c).toEqual({ academic: ["On leave"], fees: [], admission: [], research: [] });
  });
});

describe("hoursText", () => {
  it("shows a range only for blocks", () => {
    expect(hoursText(3, null)).toBe("Hour 3");
    expect(hoursText(3, 3)).toBe("Hour 3");
    expect(hoursText(3, 5)).toBe("Hours 3–5");
  });
});

describe("summaries", () => {
  it("lists each kind of academic work once, in a fixed order", () => {
    expect(
      academicWorkSummary([
        { hasPeriods: true, hasLab: true, categories: ["MARK_ENTRY"] },
        { hasPeriods: false, categories: ["COACHING", "MARK_ENTRY"] },
      ]),
    ).toBe("Classes handled, Lab sessions, Coaching, Mark entry");
    expect(academicWorkSummary([])).toBe("None reported");
  });
  it("lists admission and research types, or null", () => {
    expect(admissionSummary(["SCHOOL_VISIT", "COUNSELLING", "SCHOOL_VISIT"])).toBe("Counselling, School visit");
    expect(admissionSummary([])).toBeNull();
    expect(researchSummary(["PATENT", "ATAL_FDP"])).toBe("ATAL FDP, Patent");
    expect(researchSummary([])).toBeNull();
  });
  it("formats the date like the department's report", () => {
    expect(formatReportDate("2024-11-25")).toBe("25.11.2024");
  });
});

describe("entry validation for the new sections", () => {
  const schema = entrySchema(8);
  const base = { onLeave: false, others: [], fees: [], admissions: [], research: [] };
  const period = (hour: number, endHour?: number) => ({
    hour, endHour, isLab: true, classId: "c", subjectId: "s", activity: "Lab work",
  });

  it("accepts a 3-hour lab and rejects overlapping hours", () => {
    expect(schema.safeParse({ ...base, periods: [period(1, 3), period(4)] }).success).toBe(true);
    const bad = schema.safeParse({ ...base, periods: [period(1, 3), period(3)] });
    expect(bad.success).toBe(false);
  });
  it("rejects a block longer than 4 hours or ending before it starts", () => {
    expect(schema.safeParse({ ...base, periods: [period(1, 5)] }).success).toBe(false);
    expect(schema.safeParse({ ...base, periods: [period(4, 2)] }).success).toBe(false);
  });
  it("rejects a progress stage that does not fit the research type", () => {
    const item = (stage: string) => ({ ...base, periods: [], research: [{ type: "ATAL_FDP", title: "FDP on AI", stage }] });
    expect(schema.safeParse(item("ATTENDING")).success).toBe(true);
    expect(schema.safeParse(item("GRANTED")).success).toBe(false);
    expect(STAGES_BY_TYPE.PATENT).toContain("FILED");
  });
  it("accepts an entry that has only fees, admission or research, and rejects an empty one", () => {
    expect(schema.safeParse({ ...base, periods: [], admissions: [{ activity: "COUNSELLING" }] }).success).toBe(true);
    expect(schema.safeParse({ ...base, periods: [] }).success).toBe(false);
  });
  it("needs at least one detail on a fees row", () => {
    expect(schema.safeParse({ ...base, periods: [], fees: [{}] }).success).toBe(false);
    expect(schema.safeParse({ ...base, periods: [], fees: [{ studentsContacted: 0 }] }).success).toBe(true);
  });
});
