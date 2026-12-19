import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { randomBytes } from "node:crypto";
import "dotenv/config";
const dbPath = resolve(".data/db");
mkdirSync(dbPath, { recursive: true });
if (!existsSync(".data/key"))
  writeFileSync(".data/key", randomBytes(48).toString("hex"));
process.env.JWT_SECRET = readFileSync(".data/key", "utf8");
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
