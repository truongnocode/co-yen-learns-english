const KEY = "coyen:storage-reload";
const RETRY_AFTER_MS = 60_000;
const HANG_MS = 3_000;

/**
 * Safari 14.1 (iPadOS 14.6) can leave the first IndexedDB request after its start without an answer, for ever:
 * https://bugs.webkit.org/show_bug.cgi?id=226547. Firebase then never says who is signed in and sends nothing.
 * Only loading the page again helps, so do that once. Nothing stored is touched: the pupil's account stays where
 * it is. Call this before Firebase starts.
 */
export function reloadWhenStorageHangs() {
  if (!/Version\/14\.|OS 14_/.test(navigator.userAgent)) return;
  const requests: IDBOpenDBRequest[] = [];
  let restore: () => void;
  try {
    const factory = IDBFactory.prototype;
    const open = factory.open;
    indexedDB.deleteDatabase("coyen-wake"); // Never existed: this only wakes the storage process.
    factory.open = function (this: IDBFactory, ...args: Parameters<typeof open>) {
      const request = open.apply(this, args);
      requests.push(request);
      return request;
    };
    restore = () => { factory.open = open; };
  } catch {
    return; // No storage to wait for.
  }
  window.setTimeout(() => {
    restore();
    if (requests.every(request => request.readyState === "done")) return;
    try {
      if (Date.now() - Number(sessionStorage.getItem(KEY)) < RETRY_AFTER_MS) return;
      sessionStorage.setItem(KEY, String(Date.now()));
    } catch {
      return; // Without a note of it the page could reload for ever.
    }
    window.location.reload();
  }, HANG_MS);
}
