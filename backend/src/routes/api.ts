import {
  Router,
  type Request,
  type Response,
  type NextFunction,
} from "express";
import { rateLimit } from "express-rate-limit";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { z } from "zod";
import { User, Membership, Workspace, Task, Meeting } from "../models/index.js";
import {
  authenticate,
  admin,
  fail,
  token,
  code,
  members,
} from "../middleware/auth.js";
import { login, name, notes, task, id, status } from "../validators/index.js";
import { analyzeOnce } from "../services/extract.js";
import { demo } from "../services/demo.js";
import { base, scope, validateOwners } from "../utils/workspace.js";
import { approveMeeting } from "../controllers/meetings.js";
export const api = Router();
const limit = (limit: number) =>
  rateLimit({
    limit,
    windowMs: 900000,
    message: { message: "Too many requests. Try again in 15 minutes." },
  });
api.get("/health", (_: Request, res: Response) => {
  const ok = mongoose.connection.readyState === 1;
  res.status(ok ? 200 : 503).json({ ok });
});
api.use((_: Request, res: Response, next: NextFunction) =>
  mongoose.connection.readyState === 1
    ? next()
    : res
        .status(503)
        .json({ message: "Database unavailable. Please retry shortly." }),
);
api.post("/auth/demo", limit(6), async (_: Request, res: Response) =>
  res.json(await demo()),
);
api.post("/auth/signup", limit(15), async (req: Request, res: Response) => {
  const data = login.extend({ name }).parse(req.body);
  const user = await User.create({
    name: data.name,
    email: data.email,
    passwordHash: await bcrypt.hash(data.password, 12),
  });
  res.status(201).json({ token: token(user.id) });
});
api.post("/auth/login", limit(30), async (req: Request, res: Response) => {
  const data = login.parse(req.body);
  const user = await User.findOne({
    email: data.email,
    expiresAt: null,
  }).select("+passwordHash");
  if (!user || !(await bcrypt.compare(data.password, user.passwordHash)))
    fail(401, "Incorrect email or password");
  res.json({ token: token(user.id) });
});
api.use(authenticate);
api.get("/me", async (req: Request, res: Response) => {
  const workspace = req.workspaceId
    ? await Workspace.findById(req.workspaceId).select(
        req.admin ? "name invitationCode" : "name",
      )
    : null;
  res.json({ user: req.user, workspace, admin: !!req.admin });
});
api.post(
  ["/workspaces", "/workspaces/join"],
  limit(25),
  async (req: Request, res: Response) => {
    if (req.workspaceId || req.user.expiresAt)
      fail(409, "Already in a workspace");
    const join = req.path.endsWith("/join");
    await mongoose.connection.transaction(async (session) => {
      const workspace = join
        ? await Workspace.findOne({
            invitationCode: name.parse(req.body?.invitationCode).toLowerCase(),
            expiresAt: null,
          }).session(session)
        : await new Workspace({
            name: name.parse(req.body?.name),
            createdBy: req.user.id,
            invitationCode: code(),
          }).save({ session });
      if (!workspace) fail(404, "Invalid invitation code");
      await new Membership({
        userId: req.user.id,
        workspaceId: workspace._id,
        role: join ? "MEMBER" : "ADMIN",
      }).save({ session });
    });
    res.json({ ok: true });
  },
);
api.use((req: Request, res: Response, next: NextFunction) =>
  req.workspaceId ? next() : fail(403, "Join a workspace first"),
);
api.get("/members", admin, async (req: Request, res: Response) =>
  res.json(await members(req.workspaceId)),
);
api.post("/invite", admin, async (req: Request, res: Response) => {
  if (req.user.expiresAt) fail(403, "Invitations unavailable in demo");
  await Workspace.updateOne(
    { _id: req.workspaceId },
    { invitationCode: code() },
  );
  res.json({ ok: true });
});
api.post(
  "/meetings/analyze",
  admin,
  limit(15),
  async (req: Request, res: Response) =>
    res.json(
      await analyzeOnce(
        req.workspaceId,
        req.user.id,
        notes.parse(req.body),
        await members(req.workspaceId),
      ),
    ),
);
api.post("/meetings", admin, approveMeeting);
api.get("/meetings", admin, async (req: Request, res: Response) =>
  res.json(
    await Meeting.find({ workspaceId: req.workspaceId })
      .select("title meetingDate createdBy")
      .sort({ meetingDate: -1, createdAt: -1 }),
  ),
);
api.get("/meetings/:id", admin, async (req: Request, res: Response) =>
  res.json(
    (await Meeting.findOne({
      workspaceId: req.workspaceId,
      _id: id.parse(req.params.id),
    })) ?? fail(404, "Meeting not found"),
  ),
);
api.get("/tasks", async (req: Request, res: Response) =>
  res.json(await Task.find(scope(req)).sort({ createdAt: -1 }).lean()),
);
api.post("/tasks", admin, async (req: Request, res: Response) => {
  const data = task.parse(req.body);
  await validateOwners(req, [data]);
  res.status(201).json(await new Task({ ...data, ...base(req) }).save());
});
const key = (req: Request) => ({ ...scope(req), _id: id.parse(req.params.id) });
const missing = () => fail(404, "Task not found");
api.get("/tasks/:id", async (req: Request, res: Response) =>
  res.json((await Task.findOne(key(req))) ?? missing()),
);
api.put("/tasks/:id", admin, async (req: Request, res: Response) => {
  const data = task.parse(req.body);
  await validateOwners(req, [data]);
  res.json(
    (await Task.findOneAndUpdate(
      key(req),
      { $set: data },
      { returnDocument: "after" },
    )) ?? missing(),
  );
});
api.delete("/tasks/:id", admin, async (req: Request, res: Response) =>
  res.json((await Task.findOneAndDelete(key(req))) ?? missing()),
);
api.patch("/tasks/:id/status", async (req: Request, res: Response) => {
  const data = z.strictObject({ status }).parse(req.body);
  res.json(
    (await Task.findOneAndUpdate(
      key(req),
      { $set: data },
      { returnDocument: "after" },
    )) ?? missing(),
  );
});
api.post("/tasks/:id/comments", async (req: Request, res: Response) => {
  const text = z.string().trim().min(1).max(2000).parse(req.body?.text);
  res.json(
    (await Task.findOneAndUpdate(
      key(req),
      {
        $push: { comments: { text, author: req.user.id, name: req.user.name } },
      },
      { returnDocument: "after" },
    )) ?? missing(),
  );
});
api.get("/dashboard", async (req: Request, res: Response) => {
  const today = z.iso
    .date()
    .parse(req.query.today ?? new Date().toISOString().slice(0, 10));
  const rows = await Task.find(scope(req)).select("status dueDate").lean();
  res.json({
    total: rows.length,
    completed: rows.filter((t) => t.status === "COMPLETED").length,
    active: rows.filter((t) => t.status === "IN_PROGRESS").length,
    overdue: rows.filter(
      (t) => t.status !== "COMPLETED" && t.dueDate && t.dueDate < today,
    ).length,
  });
});
