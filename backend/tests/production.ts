// Smoke test the built Render entry point, using temporary local MongoDB only.
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { once } from "node:events";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
assert.equal(pkg.scripts.start, "node dist/index.js");
const origin = "https://actionflow.example.org";
const port = "5097";
const url = "http://127.0.0.1:" + port + "/api/";
function launch(uri: string, secret = randomUUID().toString()) {
  const child = spawn(process.execPath, ["dist/index.js"], {
    windowsHide: true,
    env: {
      ...process.env,
      PORT: port,
      NODE_ENV: "production",
      CLIENT_URL: origin,
      JWT_SECRET: secret,
      MONGODB_URI: uri,
      GEMINI_API_KEY: "",
    },
  });
  let output = "";
  child.stdout.on("data", (s) => (output += s));
  child.stderr.on("data", (s) => (output += s));
  return { child, logs: () => output };
}
const invalid = "mongodb://127.0.0.1:1/unreachable";
for (const weak of [true, false]) {
  const { child, logs } = launch(invalid, weak ? "short" : undefined);
  const [exit] = await once(child, "exit");
  assert.equal(exit, 1);
  assert.ok(logs().includes(weak ? "JWT_SECRET" : "MongoDB connection failed"));
  assert.ok(!logs().includes(invalid));
}
console.log(
  "Rejected weak signing key and unreachable database without leaking URI",
);
const db = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
// Run the development entry against the same isolated replica set, without Atlas access.
const dev = spawn(process.execPath, ["--import", "tsx", "src/dev.ts"], {
  windowsHide: true,
  env: {
    ...process.env,
    PORT: port,
    NODE_ENV: "development",
    JWT_SECRET: "short",
    MONGODB_URI: db.getUri("dev_check"),
    GEMINI_API_KEY: "",
  },
});
let output = "";
dev.stdout.on("data", (s) => (output += s));
try {
  for (
    let i = 0;
    i < 150 && !output.includes("API ready") && dev.exitCode === null;
    i++
  )
    await wait(100);
  assert.ok(output.includes("API ready"));
  assert.equal((await fetch(url + "health")).status, 200);
  console.log(
    "Development entry started with a generated key on isolated MongoDB",
  );
} finally {
  if (dev.exitCode === null) {
    dev.kill();
    await once(dev, "exit");
  }
  if (!output.includes("API ready")) await db.stop();
}
const { child, logs } = launch(db.getUri("production_check"));
try {
  for (
    let i = 0;
    i < 150 && !logs().includes("API ready") && child.exitCode === null;
    i++
  )
    await wait(100);
  assert.ok(logs().includes("API ready"));
  const health = await fetch(url + "health", { headers: { origin } });
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { ok: true });
  assert.equal(health.headers.get("access-control-allow-origin"), origin);
  assert.ok(health.headers.has("x-content-type-options"));
  const denied = await fetch(url + "health", {
    headers: { origin: "https://other.example.org" },
  });
  assert.notEqual(
    denied.headers.get("access-control-allow-origin"),
    "https://other.example.org",
  );
  const preflight = await fetch(url + "tasks", {
    method: "OPTIONS",
    headers: {
      origin,
      "Access-Control-Request-Method": "PATCH",
      "Access-Control-Request-Headers": "authorization,content-type",
    },
  });
  assert.equal(preflight.status, 204);
  assert.match(
    preflight.headers.get("access-control-allow-methods") || "",
    /PATCH/,
  );
  assert.equal((await fetch(url + "tasks")).status, 401);
  const { rewrites } = JSON.parse(
    readFileSync("../frontend/vercel.json", "utf8"),
  );
  for (const path of ["/board", "/meetings/abc", "/signup"]) {
    const rewrite = rewrites.find((r: { source: string }) =>
      new RegExp("^" + r.source + "$").test(path),
    );
    assert.equal(rewrite.destination, "/index.html");
    assert.match(
      readFileSync("../frontend/dist" + rewrite.destination, "utf8"),
      /id="root"/,
    );
  }
  console.log(
    "Compiled startup, health, Helmet, CORS, preflight, protected API and static SPA rewrite checks passed",
  );
} finally {
  if (child.exitCode === null) {
    child.kill();
    await once(child, "exit");
  }
  await db.stop();
}
