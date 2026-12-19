import "dotenv/config";
import { connectDatabase } from "./config/database.js";
import { app } from "./app.js";
await connectDatabase();
app.listen(Number(process.env.PORT || 5000), "0.0.0.0", () =>
  console.log("ActionFlow API ready"),
);
