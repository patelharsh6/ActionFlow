import type { Request } from "express";
import type { z } from "zod";
import { Membership } from "../models/index.js";
import type { task } from "../validators/index.js";
import { fail } from "../middleware/auth.js";
export const base = (r: Request) => ({
  createdBy: r.user.id,
  expiresAt: r.user.expiresAt,
  workspaceId: r.workspaceId,
});
export const scope = (r: Request) => ({
  workspaceId: r.workspaceId,
  ...(r.admin ? {} : { assignedTo: r.user.id }),
});
export async function validateOwners(
  r: Request,
  tasks: z.infer<typeof task>[],
) {
  const ids = [...new Set(tasks.map((t) => t.assignedTo).filter(Boolean))];
  if (
    ids.length &&
    (await Membership.countDocuments({
      workspaceId: r.workspaceId,
      userId: { $in: ids },
    })) !== ids.length
  )
    fail(400, "Select a workspace member");
}
