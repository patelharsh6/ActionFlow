import { Schema, model } from "mongoose";
const ref = (ref: string, required = true) => ({
  type: Schema.Types.ObjectId,
  ref,
  required,
  index: true,
});
const name = { type: String, required: true, trim: true, maxlength: 160 };
const expiry = { type: Date, expires: 0 };
const options = { timestamps: true };
export const User = model(
  "User",
  new Schema(
    {
      name,
      email: { type: String, required: true, unique: true, lowercase: true },
      passwordHash: { type: String, required: true, select: false },
      expiresAt: expiry,
    },
    options,
  ),
);
export const Workspace = model(
  "Workspace",
  new Schema(
    {
      name,
      createdBy: ref("User"),
      invitationCode: { type: String, required: true, unique: true },
      expiresAt: expiry,
    },
    options,
  ),
);
export const Membership = model(
  "Membership",
  new Schema({
    workspaceId: ref("Workspace"),
    userId: { ...ref("User"), unique: true },
    role: { type: String, enum: ["ADMIN", "MEMBER"], required: true },
    joinedAt: { type: Date, default: Date.now },
    expiresAt: expiry,
  }),
);
const meeting = new Schema(
  {
    workspaceId: ref("Workspace"),
    createdBy: ref("User"),
    title: { ...name, maxlength: 300 },
    meetingDate: { type: String, required: true },
    originalNotes: { type: String, required: true },
    summary: String,
    keyDecisions: [String],
    approvalId: { type: String, required: true },
    expiresAt: expiry,
  },
  options,
);
meeting.index({ workspaceId: 1, approvalId: 1 }, { unique: true });
meeting.index({ workspaceId: 1, meetingDate: -1, createdAt: -1 });
export const Meeting = model("Meeting", meeting);
export const priorities = ["LOW", "MEDIUM", "HIGH"] as const;
export const statuses = ["TODO", "IN_PROGRESS", "COMPLETED"] as const;
const taskSchema = new Schema(
  {
    workspaceId: ref("Workspace"),
    meetingId: ref("Meeting", false),
    createdBy: ref("User"),
    assignedTo: ref("User", false),
    title: { ...name, maxlength: 300 },
    description: String,
    sourceText: String,
    extractedOwnerName: String,
    dueDate: String,
    priority: { type: String, enum: priorities, default: "MEDIUM" },
    status: { type: String, enum: statuses, default: "TODO" },
    comments: [
      {
        author: ref("User"),
        name: String,
        text: { type: String, required: true, maxlength: 2000 },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    expiresAt: expiry,
  },
  options,
);
taskSchema.index({ workspaceId: 1, createdAt: -1 });
taskSchema.index({ workspaceId: 1, assignedTo: 1, createdAt: -1 });
export const Task = model("Task", taskSchema);
