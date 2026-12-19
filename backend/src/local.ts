import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { developmentKey } from "./config/development.js";
import "dotenv/config";
const dbPath = resolve(".data/db");
mkdirSync(dbPath, { recursive: true });
process.env.JWT_SECRET = developmentKey("key");
const db = await MongoMemoryReplSet.create({
  instanceOpts: [{ dbPath, port: 27187 }],
  replSet: { count: 1, storageEngine: "wiredTiger" },
});
process.env.MONGODB_URI = db.getUri("actionflow");
process.on("SIGINT", async () => {
  await db.stop({ doCleanup: false });
  process.exit();
});
await import("./index.js");
