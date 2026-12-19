import jwt, { type SignOptions } from "jsonwebtoken";
import type { RequestHandler } from "express";
import { Membership, User, Workspace } from "../models/index.js";
import { randomBytes } from "node:crypto";
export function fail(status: number, message: string): never {
  throw Object.assign(Error(message), { status });
}
export const code = () => randomBytes(12).toString("hex");
export function token(id: string, demo = false) {
  return jwt.sign({}, process.env.JWT_SECRET!, {
    subject: id,
    expiresIn: demo
      ? "2h"
      : ((process.env.JWT_EXPIRES_IN || "1d") as SignOptions["expiresIn"]),
  });
}
export const authenticate: RequestHandler = async (req, res, next) => {
  let sub;
  try {
    sub = jwt.verify(
      req.headers.authorization?.match(/^Bearer (.+)$/)?.[1] || "",
      process.env.JWT_SECRET!,
      { algorithms: ["HS256"] },
    ).sub;
  } catch {
    fail(401, "Session expired. Please sign in again.");
  }
  if (typeof sub !== "string" || !/^[a-f0-9]{24}$/.test(sub))
    fail(401, "Invalid session");
  const user = await User.findById(sub);
  if (!user || (user.expiresAt && user.expiresAt <= new Date()))
    fail(401, "Session expired");
  req.user = {
    id: user.id,
    name: user.name,
    email: user.email,
    expiresAt: user.expiresAt,
  };
  const membership = await Membership.findOne({ userId: user._id });
  if (membership) {
    req.workspaceId = String(membership.workspaceId);
    req.admin = membership.role === "ADMIN";
    if (!(await Workspace.exists({ _id: req.workspaceId })))
      fail(403, "Workspace no longer available");
  }
  next();
};
export const admin: RequestHandler = (req, res, next) =>
  req.admin ? next() : fail(403, "Admin access required");
export async function members(workspaceId: string) {
  const rows = await Membership.find({ workspaceId }).populate<{
    userId: { _id: unknown; name: string; email: string };
  }>("userId", "name email");
  return rows
    .filter((m) => m.userId)
    .map((m) => ({
      id: String(m.userId._id),
      name: m.userId.name,
      email: m.userId.email,
      role: m.role,
    }));
}
