import "dotenv/config";
import { developmentKey } from "./config/development.js";
if (
  process.env.NODE_ENV !== "production" &&
  (process.env.JWT_SECRET?.length ?? 0) < 32
) {
  process.env.JWT_SECRET = developmentKey("atlas-key");
  console.warn(
    "Using an ignored development signing key. Configure JWT_SECRET separately for production.",
  );
}
await import("./index.js");
