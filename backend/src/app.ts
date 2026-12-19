import express, { type ErrorRequestHandler } from "express";
import cors from "cors";
import helmet from "helmet";
import { ZodError } from "zod";
import { api } from "./routes/api.js";
export const app = express();
if (process.env.RENDER) app.set("trust proxy", 1);
app
  .use(
    helmet(),
    cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" }),
    express.json({ limit: "2mb" }),
  )
  .use("/api", api);
const errors: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof ZodError)
    return res.status(400).json({
      message: error.issues[0].path.join(".") + " " + error.issues[0].message,
    });
  if (error.code === 11000)
    return res
      .status(409)
      .json({ message: "Email or membership already registered" });
  const status = error.status || 500;
  res.status(status).json({
    message:
      status >= 500
        ? "Request failed. Please try again."
        : error.type
          ? "Invalid or oversized request"
          : error.message,
  });
};
app.use(errors);
