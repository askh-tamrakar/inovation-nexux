import { z } from "zod";
import type { MediaRecord } from "./media.ts";
export * from "./media.ts";
export const project = z.strictObject({
  documentation: z
    .array(
      z.strictObject({
        heading: z.string().trim().min(1).max(120),
        body: z.string().trim().min(1).max(6000),
      }),
    )
    .max(12)
    .optional(),
  timeline: z
    .array(
      z.strictObject({
        date: z.iso.date(),
        title: z.string().trim().min(1).max(150),
        description: z.string().trim().max(1200),
      }),
    )
    .max(40)
    .transform((items) => items.sort((a, b) => a.date.localeCompare(b.date)))
    .optional(),
  team: z.string().trim().max(500).optional(),
  achievement: z.string().trim().max(1200).optional(),
  title: z.string().trim().min(1).max(150),
  summary: z.string().trim().min(1).max(2000),
  category: z.string().trim().min(1).max(80),
  year: z.number().int().min(2000).max(2100),
  technology: z.string().max(300),
  status: z.enum(["Active research", "Completed"]),
});
export type Project = z.infer<typeof project>;
export type ReviewNote = {
  version: number;
  author: string;
  message: string;
  decision: string;
};
export type Exhibit = Project &
  MediaRecord & {
    id: string;
    archived?: boolean;
  };
export const administrator = z.strictObject({
  email: z
    .email()
    .max(254)
    .transform((s) => s.toLowerCase()),
  role: z.enum(["SUPER_ADMIN", "FACULTY_ADMIN", "STUDENT_EDITOR", "REVIEWER"]),
  enabled: z.boolean(),
});
