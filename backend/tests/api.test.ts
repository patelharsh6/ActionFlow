import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import { app } from "../src/app.js";
import { Task, User } from "../src/models/index.js";
import jwt from "jsonwebtoken";
let db: MongoMemoryReplSet;
const api = request(app);
process.env.JWT_SECRET = randomUUID();
delete process.env.GEMINI_API_KEY;
before(async () => {
  db = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(db.getUri("test"));
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
});
after(async () => {
  await mongoose.disconnect();
  await db?.stop();
});
const credentials = (name: string) => ({
  name,
  email: name + "@example.org",
  password: randomUUID(),
});
async function signup(data: ReturnType<typeof credentials>) {
  const r = await api.post("/api/auth/signup").send(data).expect(201);
  return "Bearer " + r.body.token;
}
test("unauthorized, expired and role injection rejected", async () => {
  await api.get("/api/tasks").expect(401);
  await api
    .get("/api/tasks")
    .set(
      "Authorization",
      "Bearer " + jwt.sign({}, process.env.JWT_SECRET!, { expiresIn: -10 }),
    )
    .expect(401);
  await api
    .post("/api/auth/signup")
    .send({ ...credentials("John"), role: "ADMIN" })
    .expect(400);
});
test("signup, join, analyze, approve once, member restrictions, persistence and isolation", async () => {
  const data = credentials("Harsh");
  const a = await signup(data);
  await api.post("/api/auth/signup").send(data).expect(409);
  await api.get("/api/tasks").set("Authorization", a).expect(403);
  await api
    .post("/api/workspaces")
    .set("Authorization", a)
    .send({ name: "Studio" })
    .expect(200);
  const me = (await api.get("/api/me").set("Authorization", a)).body;
  assert.equal(me.admin, true);
  const stored = await User.findById(me.user.id).select("+passwordHash");
  assert.ok(
    stored?.passwordHash.startsWith("$2") &&
      stored.passwordHash !== data.password,
  );
  assert.equal(JSON.stringify(me).includes("password"), false);
  const person = credentials("Priya");
  const m = await signup(person);
  await api
    .post("/api/workspaces/join")
    .set("Authorization", m)
    .send({ invitationCode: me.workspace.invitationCode, role: "ADMIN" })
    .expect(200);
  const member = (await api.get("/api/me").set("Authorization", m)).body;
  assert.equal(member.admin, false);
  assert.equal(member.workspace.invitationCode, undefined);
  const notes = {
    title: "Planning",
    meetingDate: "2026-12-23",
    originalNotes: "Priya will review API by tomorrow. Harsh will update docs.",
  };
  const report = (
    await api
      .post("/api/meetings/analyze")
      .set("Authorization", a)
      .send(notes)
      .expect(200)
  ).body;
  assert.equal(report.tasks[0].assignedTo, member.user.id);
  assert.equal(await Task.countDocuments(), 0);
  assert.equal(report.fallback, true);
  await api
    .post("/api/meetings/analyze")
    .set("Authorization", a)
    .send({ ...notes, originalNotes: "   " })
    .expect(400);
  await api
    .post("/api/meetings/analyze")
    .set("Authorization", a)
    .send({ ...notes, originalNotes: "a".repeat(30001) })
    .expect(400);
  const tasks = report.tasks.map(
    ({ ownerName, ambiguous, ...t }: Record<string, unknown>) => ({
      ...t,
      extractedOwnerName: ownerName,
      status: "TODO",
    }),
  );
  const payload = { ...notes, ...report, tasks, approvalId: randomUUID() };
  const save = () =>
    api.post("/api/meetings").set("Authorization", a).send(payload).expect(200);
  const [first, second] = await Promise.all([save(), save()]);
  assert.equal(first.body._id, second.body._id);
  assert.equal(await Task.countDocuments(), 2);
  const login = await api
    .post("/api/auth/login")
    .send({ email: person.email, password: person.password })
    .expect(200);
  const auth = "Bearer " + login.body.token;
  const list = (await api.get("/api/tasks").set("Authorization", auth)).body;
  assert.equal(list.length, 1);
  const path = "/api/tasks/" + list[0]._id;
  const other = (await Task.findOne({ assignedTo: me.user.id }))!;
  await api
    .patch("/api/tasks/" + other.id + "/status")
    .set("Authorization", m)
    .send({ status: "COMPLETED" })
    .expect(404);
  await api
    .get("/api/tasks/" + other.id)
    .set("Authorization", m)
    .expect(404);
  await api
    .post("/api/tasks/" + other.id + "/comments")
    .set("Authorization", m)
    .send({ text: "test" })
    .expect(404);
  await api
    .post("/api/meetings/analyze")
    .set("Authorization", m)
    .send(notes)
    .expect(403);
  await api.post("/api/invite").set("Authorization", m).expect(403);
  await api.get("/api/members").set("Authorization", m).expect(403);
  await api.put(path).set("Authorization", m).send(tasks[0]).expect(403);
  await api.delete(path).set("Authorization", m).expect(403);
  await api.get("/api/meetings").set("Authorization", m).expect(403);
  await api
    .patch(path + "/status")
    .set("Authorization", m)
    .send({ status: "TODO", title: "Changed" })
    .expect(400);
  await api
    .post(path + "/comments")
    .set("Authorization", m)
    .send({ text: "Done" })
    .expect(200);
  await api
    .patch(path + "/status")
    .set("Authorization", auth)
    .send({ status: "COMPLETED" })
    .expect(200);
  const refreshed = (await api.get(path).set("Authorization", a)).body;
  assert.equal(refreshed.status, "COMPLETED");
  assert.equal(refreshed.comments.length, 1);
  const stats = await api
    .get("/api/dashboard?today=2027-01-01")
    .set("Authorization", a);
  assert.deepEqual(stats.body, {
    total: 2,
    completed: 1,
    overdue: 0,
    active: 0,
  });
  const outsider = await signup(credentials("James"));
  await api
    .post("/api/workspaces")
    .set("Authorization", outsider)
    .send({ name: "Outside" })
    .expect(200);
  await api.get(path).set("Authorization", outsider).expect(404);
  await api.delete(path).set("Authorization", outsider).expect(404);
  await api
    .get("/api/meetings/" + first.body._id)
    .set("Authorization", outsider)
    .expect(404);
  await api
    .post("/api/tasks")
    .set("Authorization", outsider)
    .send(tasks[0])
    .expect(400);
});
test("demo cannot join or invite into real workspaces", async () => {
  const demo = await api.post("/api/auth/demo").expect(200);
  const auth = "Bearer " + demo.body.token;
  await api.post("/api/invite").set("Authorization", auth).expect(403);
  await api
    .post("/api/workspaces/join")
    .set("Authorization", auth)
    .send({ invitationCode: "test" })
    .expect(409);
  assert.equal(
    (await api.get("/api/tasks").set("Authorization", auth)).body.length,
    12,
  );
});
test("invalid login, stale invitations, invalid IDs and analysis rate limits", async () => {
  const data = credentials("Maya");
  const admin = await signup(data);
  await api
    .post("/api/auth/login")
    .send({ email: data.email, password: randomUUID() })
    .expect(401);
  await api
    .post("/api/workspaces")
    .set("Authorization", admin)
    .send({ name: "Mock" })
    .expect(200);
  const old = (await api.get("/api/me").set("Authorization", admin)).body
    .workspace.invitationCode;
  await api.post("/api/invite").set("Authorization", admin).expect(200);
  const newcomer = await signup(credentials("Max"));
  await api
    .post("/api/workspaces/join")
    .set("Authorization", newcomer)
    .send({ invitationCode: old })
    .expect(404);
  await api.get("/api/tasks/invalid").set("Authorization", admin).expect(400);
  let response;
  for (let i = 0; i <= 15; i++) {
    response = await api
      .post("/api/meetings/analyze")
      .set("Authorization", admin)
      .send({
        title: "QA",
        originalNotes: "We discussed next week.",
        meetingDate: "2026-12-10",
      });
    if (response.status === 429) break;
    assert.equal(response.status, 200);
  }
  assert.equal(response?.status, 429);
});
test("disconnected health uses 503", async () => {
  await mongoose.disconnect();
  try {
    await api.get("/api/health").expect(503, { ok: false });
    await api.get("/api/tasks").expect(503);
  } finally {
    await mongoose.connect(db.getUri("test"));
  }
});
