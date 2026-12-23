import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// *.test.ts = logic and content checks, in plain Node (fast). *.test.tsx = components, in jsdom.
// A logic test that needs localStorage or the DOM starts with `// @vitest-environment jsdom`.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
  // Tests never read .env.local, so they cannot reach the real Firebase project and need no secrets in CI.
  envDir: path.resolve(__dirname, "./src/test"),
  test: {
    globals: true,
    env: {
      VITE_FIREBASE_API_KEY: "test",
      VITE_FIREBASE_AUTH_DOMAIN: "test.invalid",
      VITE_FIREBASE_PROJECT_ID: "test",
      VITE_FIREBASE_STORAGE_BUCKET: "test",
      VITE_FIREBASE_MESSAGING_SENDER_ID: "0",
      VITE_FIREBASE_APP_ID: "test",
    },
    projects: [
      {
        extends: true,
        test: { name: "logic", environment: "node", include: ["src/**/*.test.ts", "scripts/**/*.test.ts"] },
      },
      {
        extends: true,
        test: { name: "ui", environment: "jsdom", setupFiles: ["./src/test/setup.ts"], include: ["src/**/*.test.tsx"] },
      },
    ],
  },
});
