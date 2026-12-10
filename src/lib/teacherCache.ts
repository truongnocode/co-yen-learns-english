/**
 * Giữ bản rút gọn của bài nộp ngay trên máy cô (IndexedDB), để lần mở sau chỉ tải phần mới.
 * Một lượt tải đủ 1.000 bài nặng vài chục MB. Xóa khi cô đăng xuất. Máy không cho lưu thì bỏ qua.
 */
import type { TeacherBundle } from './teacherData';

const VERSION = 1;
const DB = 'coyen-teacher';
const REVIEWED = 'coyen:teacher-reviewed';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    // Safari 14 có lúc mở IndexedDB mà không bao giờ trả lời.
    const timer = window.setTimeout(() => reject(new Error('timeout')), 1500);
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => { request.result.createObjectStore('kv'); };
    request.onsuccess = () => { window.clearTimeout(timer); resolve(request.result); };
    request.onerror = () => { window.clearTimeout(timer); reject(request.error); };
  });
}
async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = work(db.transaction('kv', mode).objectStore('kv'));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally { db.close(); }
}
export async function readTeacherCache(uid: string): Promise<TeacherBundle | null> {
  try {
    const value = await run('readonly', store => store.get(uid)) as { version: number; bundle: TeacherBundle } | undefined;
    return value?.version === VERSION && Array.isArray(value.bundle?.rows) ? value.bundle : null;
  } catch { return null; }
}
export async function writeTeacherCache(uid: string, bundle: TeacherBundle): Promise<void> {
  try { await run('readwrite', store => store.put({ version: VERSION, bundle }, uid)); } catch { /* Lần sau tải lại từ đầu. */ }
}
export async function clearTeacherCache(): Promise<void> {
  try { localStorage.removeItem(REVIEWED); } catch { /* không có gì để xóa */ }
  try { await run('readwrite', store => store.clear()); } catch { /* không có gì để xóa */ }
}

/** Lời chấm không bao giờ bị xóa (luật Firestore), nên bài đã chấm thì khỏi hỏi lại. */
export function readReviewed(): string[] {
  try { const value: unknown = JSON.parse(localStorage.getItem(REVIEWED) || '[]'); return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []; } catch { return []; }
}
export function rememberReviewed(id: string) {
  try { localStorage.setItem(REVIEWED, JSON.stringify([id, ...readReviewed().filter(x => x !== id)].slice(0, 3000))); } catch { /* sẽ hỏi lại */ }
}
