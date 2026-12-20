import { z } from "zod";

/** Longest lab / block session a faculty member can enter as one row. */
export const MAX_BLOCK_HOURS = 4;

// ---- Other academic works (checkbox list) ---------------------------------

export const WORK_CATEGORIES = [
  "ATTENDANCE_MONITORING",
  "COACHING",
  "RECORD_CORRECTION",
  "PAPER_CORRECTION",
  "MARK_ENTRY",
  "INVIGILATION",
  "NOTES_PREP",
  "LOG_BOOK",
  "COURSE_FILE",
  "MEETING",
  "OTHER",
] as const;

export type WorkCategory = (typeof WORK_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<WorkCategory, string> = {
  ATTENDANCE_MONITORING: "Attendance monitoring",
  COACHING: "Coaching",
  RECORD_CORRECTION: "Record correction",
  PAPER_CORRECTION: "Paper correction",
  MARK_ENTRY: "Mark entry",
  INVIGILATION: "Invigilation duty",
  NOTES_PREP: "Notes preparation",
  LOG_BOOK: "Log book updation",
  COURSE_FILE: "Course file",
  MEETING: "Meeting",
  OTHER: "Other",
};

// ---- Admission work -------------------------------------------------------

export const ADMISSION_ACTIVITIES = [
  "ENQUIRY_CALLS",
  "COUNSELLING",
  "DOCUMENT_VERIFICATION",
  "SCHOOL_VISIT",
  "CAMPAIGN",
  "APPLICATION_PROCESSING",
  "OTHER",
] as const;

export type AdmissionActivity = (typeof ADMISSION_ACTIVITIES)[number];

export const ADMISSION_LABELS: Record<AdmissionActivity, string> = {
  ENQUIRY_CALLS: "Enquiry calls",
  COUNSELLING: "Counselling",
  DOCUMENT_VERIFICATION: "Document verification",
  SCHOOL_VISIT: "School visit",
  CAMPAIGN: "Campaign / awareness",
  APPLICATION_PROCESSING: "Application processing",
  OTHER: "Other",
};

// ---- Research work --------------------------------------------------------

export const RESEARCH_TYPES = ["ATAL_FDP", "JOURNAL", "CONFERENCE", "PATENT", "BOOK", "OTHER"] as const;
export type ResearchType = (typeof RESEARCH_TYPES)[number];

export const RESEARCH_TYPE_LABELS: Record<ResearchType, string> = {
  ATAL_FDP: "ATAL FDP",
  JOURNAL: "Journal",
  CONFERENCE: "Conference",
  PATENT: "Patent",
  BOOK: "Book / chapter",
  OTHER: "Other research",
};

export const RESEARCH_STAGES = [
  "PLANNING",
  "IN_PROGRESS",
  "DRAFT_READY",
  "SUBMITTED",
  "UNDER_REVIEW",
  "REVISION",
  "ACCEPTED",
  "PUBLISHED",
  "REGISTERED",
  "ATTENDING",
  "COMPLETED",
  "FILED",
  "GRANTED",
] as const;
export type ResearchStage = (typeof RESEARCH_STAGES)[number];

export const RESEARCH_STAGE_LABELS: Record<ResearchStage, string> = {
  PLANNING: "Planning",
  IN_PROGRESS: "In progress",
  DRAFT_READY: "Draft ready",
  SUBMITTED: "Submitted",
  UNDER_REVIEW: "Under review",
  REVISION: "Revision",
  ACCEPTED: "Accepted",
  PUBLISHED: "Published",
  REGISTERED: "Registered",
  ATTENDING: "Attending",
  COMPLETED: "Completed",
  FILED: "Filed",
  GRANTED: "Granted",
};

const PAPER_STAGES: ResearchStage[] = [
  "PLANNING",
  "IN_PROGRESS",
  "DRAFT_READY",
  "SUBMITTED",
  "UNDER_REVIEW",
  "REVISION",
  "ACCEPTED",
  "PUBLISHED",
];

/** Progress stages that make sense for each kind of research work. */
export const STAGES_BY_TYPE: Record<ResearchType, ResearchStage[]> = {
  ATAL_FDP: ["REGISTERED", "ATTENDING", "COMPLETED"],
  JOURNAL: PAPER_STAGES,
  CONFERENCE: PAPER_STAGES,
  BOOK: PAPER_STAGES,
  PATENT: ["PLANNING", "IN_PROGRESS", "DRAFT_READY", "FILED", "PUBLISHED", "GRANTED"],
  OTHER: ["PLANNING", "IN_PROGRESS", "COMPLETED"],
};

// ---- The whole day's entry -----------------------------------------------

const optionalText = (max: number) => z.string().trim().max(max).optional();
const optionalCount = z.number().int().min(0).max(5000).optional();

export function entrySchema(hoursPerDay: number) {
  const hour = z.number().int().min(1).max(hoursPerDay);
  return z
    .object({
      onLeave: z.boolean(),
      periods: z
        .array(
          z.object({
            hour,
            /** Last hour of a block such as a 3-hour lab. Omit for a single hour. */
            endHour: hour.optional(),
            isLab: z.boolean().default(false),
            classId: z.string().min(1),
            subjectId: z.string().min(1),
            activity: z.string().trim().min(1, "Covered activity is required").max(500),
            remarks: optionalText(200),
          }),
        )
        .max(hoursPerDay),
      others: z
        .array(z.object({ category: z.enum(WORK_CATEGORIES), details: optionalText(300) }))
        .max(WORK_CATEGORIES.length),
      fees: z
        .array(
          z.object({
            classId: z.string().min(1).optional(),
            studentsContacted: optionalCount,
            remarks: optionalText(300),
          }),
        )
        .max(10)
        .default([]),
      admissions: z
        .array(
          z.object({
            activity: z.enum(ADMISSION_ACTIVITIES),
            count: optionalCount,
            remarks: optionalText(300),
          }),
        )
        .max(10)
        .default([]),
      research: z
        .array(
          z.object({
            type: z.enum(RESEARCH_TYPES),
            title: z.string().trim().min(2, "Give the research item a title").max(200),
            stage: z.enum(RESEARCH_STAGES),
            notes: optionalText(300),
          }),
        )
        .max(10)
        .default([]),
    })
    .superRefine((val, ctx) => {
      if (val.onLeave) return;
      const issue = (message: string) => ctx.addIssue({ code: "custom", message });

      const taken = new Set<number>();
      for (const p of val.periods) {
        const end = p.endHour ?? p.hour;
        if (end < p.hour) return issue("The last hour of a block cannot be before its first hour.");
        if (end - p.hour + 1 > MAX_BLOCK_HOURS) {
          return issue(`A lab or block can cover at most ${MAX_BLOCK_HOURS} hours.`);
        }
        for (let h = p.hour; h <= end; h++) {
          if (taken.has(h)) return issue("Hours overlap: each hour can be used only once.");
          taken.add(h);
        }
      }

      const cats = val.others.map((o) => o.category);
      if (new Set(cats).size !== cats.length) {
        issue("Each other-work type can be added only once.");
      }
      for (const f of val.fees) {
        if (!f.classId && f.studentsContacted === undefined && !f.remarks) {
          return issue("Fill at least one detail for each fees follow-up row, or remove the row.");
        }
      }
      for (const r of val.research) {
        if (!STAGES_BY_TYPE[r.type].includes(r.stage)) {
          return issue(`"${RESEARCH_STAGE_LABELS[r.stage]}" is not a valid progress for ${RESEARCH_TYPE_LABELS[r.type]}.`);
        }
      }
      const nothing =
        val.periods.length +
          val.others.length +
          val.fees.length +
          val.admissions.length +
          val.research.length ===
        0;
      if (nothing) {
        issue("Add at least one class or work item, or mark yourself on leave.");
      }
    });
}

export type EntryInput = z.input<ReturnType<typeof entrySchema>>;
export type ParsedEntry = z.output<ReturnType<typeof entrySchema>>;
