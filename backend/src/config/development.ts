import { randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

// Development entry points only. Local and Atlas sessions must never share a signing key.
export function developmentKey(
  name: "key" | "atlas-key",
  directory = resolve(".data"),
) {
  if (process.env.NODE_ENV === "production")
    throw Error("Development keys are disabled in production");
  mkdirSync(directory, { recursive: true });
  const path = resolve(directory, name);
  try {
    writeFileSync(path, randomBytes(48).toString("hex"), {
      flag: "wx",
      mode: 0o600,
    });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
  }
  return readFileSync(path, "utf8").trim();
}
