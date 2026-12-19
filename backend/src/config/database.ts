import mongoose from "mongoose";
export async function connectDatabase() {
  if (!process.env.MONGODB_URI || (process.env.JWT_SECRET?.length ?? 0) < 32)
    throw Error("Set MONGODB_URI and a JWT_SECRET of at least 32 characters");
  if (process.env.NODE_ENV === "production") {
    const origin = process.env.CLIENT_URL;
    if (
      !origin ||
      !origin.startsWith("https://") ||
      URL.parse(origin)?.origin !== origin
    )
      throw Error("Set CLIENT_URL to the exact HTTPS frontend origin");
  }
  try {
    await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 8000,
    });
  } catch {
    console.error(
      "MongoDB connection failed. Check the Atlas URI, database user and network access.",
    );
    process.exit(1);
  }
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
}
