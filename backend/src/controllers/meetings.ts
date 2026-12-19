import type { RequestHandler } from "express";
import mongoose from "mongoose";
import { Meeting, Task } from "../models/index.js";
import { approval } from "../validators/index.js";
import { base, validateOwners } from "../utils/workspace.js";
// Return the original meeting if a concurrent approval or a network retry uses the same key.
export const approveMeeting: RequestHandler = async (req, res) => {
  const { tasks, ...data } = approval.parse(req.body);
  await validateOwners(req, tasks);
  const key = { workspaceId: req.workspaceId, approvalId: data.approvalId };
  const save = async () =>
    mongoose.connection.transaction(async (session) => {
      const old = await Meeting.findOne(key).session(session);
      if (old) return old;
      const meeting = await new Meeting({ ...data, ...base(req) }).save({
        session,
      });
      if (tasks.length)
        await Task.insertMany(
          tasks.map((t) => ({ ...t, ...base(req), meetingId: meeting._id })),
          { session },
        );
      return meeting;
    });
  try {
    res.json(await save());
  } catch (e) {
    if ((e as { code: number }).code !== 11000) throw e;
    res.json(await Meeting.findOne(key));
  }
};
