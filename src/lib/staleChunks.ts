const KEY = "coyen:chunk-reload";
const RETRY_AFTER_MS = 60_000;

/**
 * Sau mỗi lần đăng bản mới, tên các gói JS đổi và gói cũ biến mất. Tab đang mở từ trước sẽ
 * không tải được trang tiếp theo, nên tải lại một lần để lấy bản mới. Mất mạng hoặc vừa tải
 * lại xong thì thôi: ErrorBoundary hiện nút «Tải lại», tránh lặp vô hạn.
 */
export function reloadOnStaleChunk() {
  window.addEventListener("vite:preloadError", event => {
    if (!navigator.onLine) return;
    try {
      if (Date.now() - Number(sessionStorage.getItem(KEY)) < RETRY_AFTER_MS) return;
      sessionStorage.setItem(KEY, String(Date.now()));
    } catch {
      return; // Không ghi nhớ được thì không tự tải lại, kẻo lặp mãi.
    }
    event.preventDefault();
    window.location.reload();
  });
}
