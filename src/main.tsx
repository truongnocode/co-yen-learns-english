// Nền chung nạp TRƯỚC App để kiểu riêng của từng trang ghi đè được.
import "./index.css";
import "./noel/noel.css";
import "./noel/shell.css";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { detectWebp } from "./noel/pics";

const isBlockedFirebaseDevHost =
  window.location.port === "5173" &&
  ["127.0.0.1", "::1", "[::1]"].includes(window.location.hostname);

if (isBlockedFirebaseDevHost) {
  const url = new URL(window.location.href);
  url.hostname = "localhost";
  window.location.replace(url.toString());
} else {
  detectWebp();
  createRoot(document.getElementById("root")!).render(<ErrorBoundary><App /></ErrorBoundary>);
}
