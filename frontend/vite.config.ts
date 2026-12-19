import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
if (process.env.VERCEL_ENV === "production") {
  const endpoint = process.env.VITE_API_URL;
  if (!endpoint || !/^https:\/\/[^/]+\/api\/?$/.test(endpoint))
    throw Error(
      "VITE_API_URL must point to the HTTPS Render API ending in /api",
    );
}
export default defineConfig({ plugins: [react(), tailwind()] });
