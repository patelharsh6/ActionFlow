// Explicit connectivity check. No database writes and no workspace notes.
import "dotenv/config";
import { GoogleGenAI } from "@google/genai";
import mongoose from "mongoose";
import { analyze } from "../src/services/extract.js";
const uri = process.env.MONGODB_URI;
if (uri?.startsWith("mongodb+srv://") && uri.includes(".mongodb.net/")) {
  try {
    await mongoose.connect(uri, {
      autoIndex: false,
      autoCreate: false,
      serverSelectionTimeoutMS: 8000,
    });
    console.log(
      "Atlas ping:",
      (await mongoose.connection.db!.admin().ping()).ok,
    );
  } catch (e) {
    console.log("Atlas unavailable:", (e as Error).name);
  } finally {
    await mongoose.disconnect();
  }
} else console.log("Atlas check skipped: expected an Atlas SRV connection URI");
if (process.env.GEMINI_API_KEY) {
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  try {
    await ai.models.get({
      model,
      config: {
        httpOptions: { timeout: 10000, retryOptions: { attempts: 1 } },
      },
    });
    const result = await analyze(
      {
        title: "Test",
        meetingDate: "2026-12-23",
        originalNotes:
          "During today’s sprint planning meeting, we agreed to launch the beta version next week.\nHarsh will complete the authentication API by tomorrow.\nPriya will finalize the dashboard design by Friday.\nRahul needs to investigate the payment failure issue urgently.\nSomeone needs to update the API documentation.\nWe decided to use MongoDB for the database.\nPriya will share the final design with the development team next Monday.\nThe team discussed possible improvements to customer onboarding.",
      },
      [],
    );
    console.log({
      fallback: result.fallback,
      taskCount: result.tasks.length,
      relativeDate: result.tasks.some((t) => t.dueDate === "2026-12-24"),
      decisionCount: result.keyDecisions.length,
      ownerless: result.tasks.filter((t) => !t.ownerName).length,
      undated: result.tasks.filter((t) => !t.dueDate).length,
      high: result.tasks.filter((t) => t.priority === "HIGH").length,
    });
  } catch (e) {
    console.log(
      "Gemini model check failed:",
      (e as { status?: number }).status ?? "network or SDK error",
    );
  }
}
