import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import legacy from "@vitejs/plugin-legacy";
import path from "path";

// Old iPads (Safari 13 – 15.3) must still run the app. plugin-legacy sets build.target
// from `modernTargets` (Safari 13 ⇒ syntax down to ~ES2019) and adds a polyfill chunk for
// the newer APIs the code and its packages use (structuredClone, Object.hasOwn, .at(), …).
// `targets` is the SystemJS bundle for browsers without ES modules.
const OLD_SAFARI = ["safari >= 13", "ios >= 13"];

// https://vitejs.dev/config/
export default defineConfig({
  server: {
    host: "::",
    port: 5173,
    hmr: {
      overlay: false,
    },
  },
  build: {
    cssTarget: ["chrome61", "safari13"],
  },
  plugins: [
    react(),
    legacy({
      targets: OLD_SAFARI,
      modernTargets: [...OLD_SAFARI, "chrome >= 64", "edge >= 79", "firefox >= 67", "chromeAndroid >= 64"],
      modernPolyfills: true,
    }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
