import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from './firebase';

/** Lời cô dặn một khối lớp, hiện trên «Đường đi» của học sinh. Cô để trống = không dặn gì. */
export interface TeacherNote { text: string; updatedAt: number }
export const NOTE_MAX = 200;
const FRESH = 14 * 24 * 60 * 60 * 1000;

const millis = (value: unknown) => typeof value === 'number' ? value : (value as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
export async function loadTeacherNote(grade: number): Promise<TeacherNote | null> {
  const snapshot = await getDoc(doc(db, 'teacher_notes', String(grade)));
  if (!snapshot.exists()) return null;
  // A note still waiting to be sent has no server time yet: count it as written now.
  const { text, updatedAt } = snapshot.data({ serverTimestamps: 'estimate' });
  return typeof text === 'string' ? { text: text.slice(0, NOTE_MAX), updatedAt: millis(updatedAt) } : null;
}
export async function saveTeacherNote(grade: number, text: string) {
  await setDoc(doc(db, 'teacher_notes', String(grade)), { text: text.trim().slice(0, NOTE_MAX), updatedAt: serverTimestamp() });
}
/** Lời dặn quá 14 ngày coi như đã cũ, không hiện cho học sinh nữa. */
export const freshNote = (note: TeacherNote | null | undefined, now = Date.now()) => note?.text && now - note.updatedAt < FRESH ? note.text : '';
