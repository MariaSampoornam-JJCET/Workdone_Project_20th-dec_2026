import { z } from "zod";

export const WORK_CATEGORIES = [
  "NOTES_PREP",
  "LOG_BOOK",
  "COURSE_FILE",
  "MEETING",
  "OTHER",
] as const;

export const CATEGORY_LABELS: Record<(typeof WORK_CATEGORIES)[number], string> = {
  NOTES_PREP: "Notes preparation",
  LOG_BOOK: "Log book",
  COURSE_FILE: "Course file",
  MEETING: "Meeting",
  OTHER: "Other",
};

export function entrySchema(hoursPerDay: number) {
  return z
    .object({
      onLeave: z.boolean(),
      periods: z
        .array(
          z.object({
            hour: z.number().int().min(1).max(hoursPerDay),
            classId: z.string().min(1),
            subjectId: z.string().min(1),
            activity: z.string().trim().min(1, "Covered activity is required").max(300),
            remarks: z.string().trim().max(200).optional(),
          }),
        )
        .max(hoursPerDay),
      others: z
        .array(
          z.object({
            category: z.enum(WORK_CATEGORIES),
            details: z.string().trim().max(300).optional(),
          }),
        )
        .max(WORK_CATEGORIES.length),
    })
    .superRefine((val, ctx) => {
      if (val.onLeave) return;
      const hours = val.periods.map((p) => p.hour);
      if (new Set(hours).size !== hours.length) {
        ctx.addIssue({ code: "custom", message: "Each hour can be used only once." });
      }
      const cats = val.others.map((o) => o.category);
      if (new Set(cats).size !== cats.length) {
        ctx.addIssue({ code: "custom", message: "Each other-work type can be added only once." });
      }
      if (val.periods.length === 0 && val.others.length === 0) {
        ctx.addIssue({
          code: "custom",
          message: "Add at least one class or other work, or mark yourself on leave.",
        });
      }
    });
}

export type EntryInput = z.infer<ReturnType<typeof entrySchema>>;
