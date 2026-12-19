import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzeOnce,
  analyze,
  deadline,
  fallback,
  match,
} from "../src/services/extract.js";
const input = {
  title: "Planning",
  meetingDate: "2026-12-23",
  originalNotes:
    "Priya will review the API tomorrow. Someone needs to update the docs. We decided to launch. We discussed design.",
};
const members = [
  { id: "1", name: "Priya Shah" },
  { id: "2", name: "Harsh" },
];
test("fallback separates decisions, ignores chatter, leaves missing fields null", () => {
  const r = fallback(input);
  assert.equal(r.tasks.length, 2);
  assert.equal(r.keyDecisions.length, 1);
  assert.equal(r.tasks[1].ownerName, null);
  assert.equal(r.tasks[1].dueDate, null);
});
test("case insensitive exact and unique first-name matches", () => {
  assert.equal(match("HARSH", members).assignedTo, "2");
  assert.equal(match("priya", members).assignedTo, "1");
  assert.equal(match("unknown", members).assignedTo, null);
});
test("ambiguous names need review", () => {
  assert.deepEqual(
    match("Priya", [...members, { id: "3", name: "Priya Patel" }]),
    { assignedTo: null, ambiguous: true },
  );
});
test("relative dates use the meeting day, including year rollover", () => {
  for (const [text, expected] of Object.entries({
    tomorrow: "2026-12-24",
    Friday: "2026-12-25",
    "next Monday": "2026-12-28",
    "next week": "2026-12-28",
    "Monday or Friday": null,
    soon: null,
  }))
    assert.equal(deadline(text, input.meetingDate), expected);
  assert.equal(deadline("tomorrow", "2026-12-31"), "2027-01-01");
});
test("mock Gemini valid output matched and deduplicated", async () => {
  const report = fallback(input);
  report.tasks.push(report.tasks[0]);
  const r = await analyze(input, members, async () => JSON.stringify(report));
  assert.equal(r.fallback, false);
  assert.equal(r.tasks.length, 2);
  assert.equal(r.tasks[0].assignedTo, "1");
});
test("mock malformed and invalid responses cause only one retry then fallback", async () => {
  let count = 0;
  const r = await analyze(input, members, async () =>
    ++count === 1 ? "invalid" : "{}",
  );
  assert.equal(count, 2);
  assert.equal(r.fallback, true);
});
test("mock unsupported owner and invented due date are dropped", async () => {
  const report = fallback(input);
  report.tasks[1].ownerName = "Priya";
  report.tasks[1].dueDate = "2026-01-30";
  const r = await analyze(input, members, async () => JSON.stringify(report));
  assert.equal(r.tasks[1].assignedTo, null);
  assert.equal(r.tasks[1].dueDate, null);
});
test("mock quota error falls back immediately", async () => {
  let count = 0;
  const r = await analyze(input, members, async () => {
    count++;
    throw Object.assign(Error(), { status: 429 });
  });
  assert.equal(count, 1);
  assert.equal(r.fallback, true);
});
test("mock fabricated quote is rejected on both attempts", async () => {
  const report = fallback(input);
  report.tasks[0].sourceText = "Priya will delete records.";
  let calls = 0;
  const r = await analyze(input, members, async () => {
    calls++;
    return JSON.stringify(report);
  });
  assert.equal(calls, 2);
  assert.equal(r.fallback, true);
  assert.ok(r.tasks.every((t) => input.originalNotes.includes(t.sourceText)));
});
test("mock recipient, made-up deadline, invented action and cancelled work are rejected", async () => {
  const lines = [
    "Priya will share the plan with Harsh by January 8, 2027.",
    "Priya will not publish the draft.",
  ];
  const data = { ...input, originalNotes: lines.join(" ") };
  const row = {
    ...fallback(input).tasks[0],
    sourceText: lines[0],
    title: "Share plan",
    ownerName: "Harsh",
    dueDate: "2026-12-01",
  };
  const r = await analyze(data, members, async () =>
    JSON.stringify({
      summary: "",
      keyDecisions: [],
      tasks: [
        row,
        { ...row, title: "Delete the account" },
        { ...row, title: "Publish draft", sourceText: lines[1] },
      ],
    }),
  );
  assert.equal(r.fallback, false);
  assert.equal(r.tasks.length, 1);
  assert.equal(r.tasks[0].assignedTo, null);
  assert.equal(r.tasks[0].dueDate, "2027-01-08");
});
test("mock transient timeout recovers on second call", async () => {
  let calls = 0;
  const r = await analyze(input, members, async () => {
    if (!calls++) throw Object.assign(Error(), { status: 408 });
    return JSON.stringify(fallback(input));
  });
  assert.equal(calls, 2);
  assert.equal(r.fallback, false);
});
test("overlapping analyses are shared only within the same user and workspace", async () => {
  let calls = 0;
  const request = async () => {
    calls++;
    return JSON.stringify(fallback(input));
  };
  const run = (workspace = "A", user = "1") =>
    analyzeOnce(workspace, user, input, members, request);
  await Promise.all([run(), run(), run("B"), run("A", "2")]);
  assert.equal(calls, 3);
  await run();
  assert.equal(calls, 4);
});
