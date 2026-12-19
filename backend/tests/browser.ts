// Cross-app smoke test. No .env, remote DB, real user data or model calls.
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { createServer } from "../../frontend/node_modules/vite/dist/node/index.js";
process.env.JWT_SECRET = randomUUID();
process.env.CLIENT_URL = "http://localhost:5187";
process.env.TEST_URL = process.env.CLIENT_URL;
process.env.VITE_API_URL = "http://127.0.0.1:5087/api";
delete process.env.GEMINI_API_KEY;
const { app } = await import("../src/app.js");
const db = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
const frontend = resolve("../frontend");
const vite = await createServer({
  root: frontend,
  server: { port: 5187, strictPort: true },
});
const server = app.listen(5087, "127.0.0.1");
try {
  await mongoose.connect(db.getUri("browser"));
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  await vite.listen();
  process.chdir(frontend);
  await import("../../frontend/tests/workflow.mjs");
} finally {
  server.close();
  await vite.close();
  await mongoose.disconnect();
  await db.stop();
}
