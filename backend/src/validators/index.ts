import { z } from "zod";
import { priorities, statuses } from "../models/index.js";
export const id = z.string().regex(/^[a-f0-9]{24}$/);
export const name = z.string().trim().min(1).max(160);
export const login = z.strictObject({
  email: z
    .email()
    .max(254)
    .transform((x) => x.toLowerCase()),
  password: z
    .string()
    .min(8)
    .refine((x) => Buffer.byteLength(x) <= 72, "Maximum 72 bytes"),
});
const title = z.string().trim().min(1).max(300);
export const notes = z.object({
  title,
  meetingDate: z.iso.date(),
  originalNotes: z.string().trim().min(1).max(30000),
});
export const status = z.enum(statuses);
const fields = {
  title,
  description: z.string().max(3000),
  dueDate: z.iso.date().nullable(),
  priority: z.enum(priorities),
  sourceText: z.string().max(3000),
};
const report = {
  summary: z.string().max(5000),
  keyDecisions: z.array(z.string().max(1000)).max(50),
};
export const extraction = z.object({
  ...report,
  tasks: z
    .array(
      z.object({
        ...fields,
        sourceText: fields.sourceText.trim().min(1),
        ownerName: name.nullable(),
      }),
    )
    .max(80),
});
export const task = z.strictObject({
  ...fields,
  assignedTo: id.nullable(),
  extractedOwnerName: name.nullable(),
  status,
});
export const approval = notes.extend({
  ...report,
  approvalId: z.uuid(),
  tasks: z.array(task).max(80),
});
