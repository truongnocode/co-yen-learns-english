// Nền chung nạp TRƯỚC, rồi tới kiểu riêng của từng trang để ghi đè được. Mã trang tải theo
// nhu cầu, nên phải khai báo hết CSS ở đây: thứ tự luôn cố định, dù em mở trang nào trước.
import "./index.css";
import "./noel/noel.css";
import "./noel/shell.css";
import "./pages/learn.css";
import "./pages/grade10.css";
import "./pages/grade6-tests.css";
import "./pages/admin/admin.css";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { reloadOnStaleChunk } from "./lib/staleChunks";
import { detectWebp } from "./noel/pics";

const isBlockedFirebaseDevHost =
  window.location.port === "5173" &&
  ["127.0.0.1", "::1", "[::1]"].includes(window.location.hostname);

if (isBlockedFirebaseDevHost) {
  const url = new URL(window.location.href);
  url.hostname = "localhost";
  window.location.replace(url.toString());
} else {
  reloadOnStaleChunk();
  detectWebp();
  createRoot(document.getElementById("root")!).render(<ErrorBoundary><App /></ErrorBoundary>);
}
