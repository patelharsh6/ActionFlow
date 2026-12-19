import mongoose from "mongoose";
export async function connectDatabase() {
  if (!process.env.MONGODB_URI || (process.env.JWT_SECRET?.length ?? 0) < 32)
    throw Error("Set MONGODB_URI and a JWT_SECRET of at least 32 characters");
  try {
    await mongoose.connect(process.env.MONGODB_URI);
  } catch {
    console.error(
      "MongoDB connection failed. Check the Atlas URI, database user and network access.",
    );
    process.exit(1);
  }
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
}
