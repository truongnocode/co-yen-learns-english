import { collection, getDocsFromServer, query, where } from 'firebase/firestore';
import { db } from './firebase';
import { isDraftSubmission, loadTeacherReview, type ExamSubmission, type TeacherReview } from './examSubmissions';

// Tách khỏi examHistory.ts: trang chủ chỉ cần phần đọc trên máy, không phải tải Zod và mã nộp bài.
export type MySubmission = ExamSubmission & { id: string };
/** Bài đã nộp của chính em (theo tài khoản trên máy này), mới nhất trước. */
export async function loadMySubmissions(uid: string): Promise<MySubmission[]> {
  // FromServer: mất mạng thì báo lỗi, còn getDocs trả về danh sách rỗng.
  const snapshot = await getDocsFromServer(query(collection(db, 'exam_submissions'), where('uid', '==', uid)));
  return snapshot.docs.map(d => ({ ...(d.data() as ExamSubmission), id: d.id })).filter(s => !isDraftSubmission(s)).sort((a, b) => b.finishedAt - a.finishedAt);
}
/** Lời cô viết cho vài bài gần nhất. Lỗi từng bài thì bỏ qua bài đó. */
export async function loadMyReviews(ids: string[]): Promise<Record<string, TeacherReview>> {
  const rows = await Promise.all(ids.map(async id => [id, await loadTeacherReview(id).catch(() => null)] as const));
  return Object.fromEntries(rows.filter((row): row is [string, TeacherReview] => !!row[1]));
}
