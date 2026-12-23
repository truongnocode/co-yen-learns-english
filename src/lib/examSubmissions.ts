import { collection, doc, getDoc, getDocsFromServer, limit, onSnapshot, orderBy, query, runTransaction, serverTimestamp, setDoc, startAfter, type QueryDocumentSnapshot } from 'firebase/firestore';
import { db } from './firebase';
import { z } from 'zod';
import { publicExamResult } from './examLeaderboard';
import { newId } from './uuid';

export interface StudentIdentity { studentName: string; className: string }
export interface SubmittedQuestion {
  id: string; number: string; section: string; prompt: string; context: string;
  options: string[]; answer: string; expected: string[];
  status: 'correct' | 'incorrect' | 'manual';
}
export interface ExamSubmission extends StudentIdentity {
  version: 1; uid: string; grade: number; examId: string; examTitle: string;
  mode: 'practice' | 'test'; startedAt: number; finishedAt: number;
  correct: number; total: number; manual: number; score: number;
  questions: SubmittedQuestion[];
  state?: 'in_progress' | 'submitted';
  revision?: number;
  answered?: number;
}
export interface TeacherReview { comment: string; writingScore: number | null; reviewedBy: string; updatedAt?: unknown }
export type SubmissionRecord = ExamSubmission & { id: string };
const questionSchema = z.object({ id: z.string(), number: z.string(), section: z.string(), prompt: z.string(), context: z.string(), options: z.array(z.string()), answer: z.string(), expected: z.array(z.string()), status: z.enum(['correct', 'incorrect', 'manual']) });
function readRecord(id: string, data: Record<string, unknown>): SubmissionRecord {
  // A student can craft a payload outside the UI. Never render arbitrary HTML or
  // assume nested fields are well formed just because the envelope passed rules.
  const questions = (Array.isArray(data.questions) ? data.questions : []).map((value, i) => {
    const parsed = questionSchema.safeParse(value);
    return parsed.success ? parsed.data : { id: `invalid-${i}`, number: String(i + 1), section: '', prompt: 'Dữ liệu câu hỏi không hợp lệ. Cần kiểm tra lại bài nộp này.', context: '', options: [], answer: '', expected: [], status: 'manual' as const };
  });
  return { ...data, id, questions } as SubmissionRecord;
}
const prefix = 'coyen:pending-submission:';
const progressPrefix = 'coyen:pending-progress:';
const progressFlight = new Map<string, Promise<void>>();
const receiptPrefix = 'coyen:submission-sent:';
const receiptKey = (uid: string, id: string) => `${receiptPrefix}${uid}:${id}`;
const secondIdKey = (id: string) => `coyen:submission-second-id:${id}`;
const anonymousKey = (uid: string) => `coyen:anonymous-account:${uid}`;
const inFlight = new Map<string, { promise: Promise<void>; student: StudentIdentity }>();
/** The server answered and the Firestore rules said no. A lost connection has another code. */
export const isRefusal = (error: unknown) => (error as { code?: string } | null)?.code === 'permission-denied';
export const newSubmissionId = () => newId();
export const validIdentity = (identity: StudentIdentity) => identity.studentName.trim().length >= 2 && identity.studentName.trim().length <= 100 && identity.className.trim().length >= 1 && identity.className.trim().length <= 60;
export const studentIdentityKey = (identity: StudentIdentity) => encodeURIComponent(JSON.stringify([identity.studentName, identity.className].map(s => s.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi'))));
export const studentAttemptKey = (base: string, identity: StudentIdentity) => `${base}:student:${studentIdentityKey(identity)}`;
export const nextExamRevision = (previous = 0) => Math.max(Date.now(), previous + 1);
export const isDraftSubmission = (value: Pick<ExamSubmission, 'state'>) => value.state === 'in_progress';
export function readStudentIdentity(): StudentIdentity {
  try { const p = JSON.parse(localStorage.getItem('coyen:exam-student') || '{}'); return { studentName: typeof p.studentName === 'string' ? p.studentName.slice(0, 100) : '', className: typeof p.className === 'string' ? p.className.slice(0, 60) : '' }; } catch { return { studentName: '', className: '' }; }
}
export function rememberStudentIdentity(identity: StudentIdentity) { try { localStorage.setItem('coyen:exam-student', JSON.stringify(identity)); } catch { /* Sending still works without local storage. */ } }
/** A receipt from an earlier account of this device counts too: the teacher has the paper, it must not be sent again. */
export function hasSubmissionReceipt(uid: string, id: string) { try { return !!localStorage.getItem(receiptKey(uid, id)) || Object.keys(localStorage).some(key => key.startsWith(receiptPrefix) && key.endsWith(`:${id}`)); } catch { return false; } }
/** The name and class the teacher has. They differ from the form when an earlier try got through first. Older receipts have no name. */
export function sentIdentity(id: string): StudentIdentity | null {
  try {
    const key = Object.keys(localStorage).find(name => name.startsWith(receiptPrefix) && name.endsWith(`:${id}`));
    const { studentName, className } = JSON.parse(localStorage.getItem(key!)!);
    return typeof studentName === 'string' && typeof className === 'string' ? { studentName, className } : null;
  } catch { return null; }
}
export function submissionSummary(questions: SubmittedQuestion[]) {
  const total = questions.filter(q => q.status !== 'manual').length;
  const correct = questions.filter(q => q.status === 'correct').length;
  return { correct, total, manual: questions.length - total, score: total ? Math.round(correct / total * 100) / 10 : 0 };
}
export function plainExamText(html: string) {
  const element = document.createElement('div');
  element.innerHTML = html.replace(/<\/(?:p|div|li|tr|h[1-6])>|<br\s*\/?>/gi, '\n$&');
  const text = (element.textContent || '').replace(/[ \t]+/g, ' ').replace(/\n\s*\n/g, '\n').trim();
  const images = [...element.querySelectorAll('img')].map(img => img.getAttribute('src')).filter(Boolean);
  return text + (images.length ? '\n[Hình trong đề: ' + images.join(', ') + ']' : '');
}
const secondIdOf = (id: string) => { try { return localStorage.getItem(secondIdKey(id)); } catch { return null; } };
class OtherAccountError extends Error {
  constructor() { super('Máy đang ở phiên đăng nhập khác. Nhờ cô đăng xuất rồi bấm Gửi lại.'); }
}
// A stable document ID + transaction makes retries append-only and idempotent.
// The browser's score is a practice score, not a supervised examination grade.
// Resolves with the name and class the teacher has.
function writeFinal(id: string, submission: ExamSubmission, triedIds: string[] = []): Promise<StudentIdentity> {
  return runTransaction(db, async transaction => {
    // Everyone may read the ranking, and it only holds papers the server has as finished. So this
    // finds a paper that did arrive under an account this device no longer has.
    for (const tried of triedIds) {
      const arrived = await transaction.get(doc(db, 'exam_leaderboard', tried));
      if (arrived.exists()) return arrived.data() as StudentIdentity;
    }
    const ref = doc(db, 'exam_submissions', id);
    const existing = await transaction.get(ref);
    if (existing.exists()) {
      // Only a teacher's account gets here: for anyone else the rules refuse to read another account's paper.
      if (existing.data().uid !== submission.uid) throw new OtherAccountError();
      // It was ranked in the transaction that finished it. If it is not ranked now, the teacher took it off: the
      // rules would refuse it, and that would send the paper out again under a second id.
      if (!isDraftSubmission(existing.data())) return existing.data() as StudentIdentity;
      if ((existing.data().revision ?? 0) >= (submission.revision ?? 0)) throw new Error('Có tiến trình mới hơn. Hãy tải lại bài trước khi nộp.');
    }
    // Another tab was refused in the meantime and took the second id.
    if (secondIdOf(id)) throw new Error('second id');
    transaction.set(ref, { ...submission, receivedAt: serverTimestamp() });
    const publicResult = publicExamResult(submission);
    if (publicResult) transaction.set(doc(db, 'exam_leaderboard', id), publicResult);
    return submission;
  });
}
/**
 * The rules refuse the final paper for good when its draft belongs to an account this device no longer has, or
 * has another name, class or paper title. The paper then goes out once more under a second id. That id is derived
 * from the first and stored before it is used: every later try goes straight to it, so there is never a third
 * paper, and the first id is never used again. A lost connection does not lead here.
 */
async function deliver(id: string, submission: ExamSubmission): Promise<StudentIdentity> {
  let secondId = secondIdOf(id);
  if (!secondId) {
    try { return await writeFinal(id, submission); } catch (error) { if (!isRefusal(error) && !secondIdOf(id)) throw error; }
    if (hasSubmissionReceipt(submission.uid, id)) return sentIdentity(id) ?? submission;
    secondId = `${id}-2`;
    try { localStorage.setItem(secondIdKey(id), secondId); } catch { /* The first id is refused again, which leads to the same second id. */ }
  }
  return writeFinal(secondId, submission, [id, secondId]);
}
function queueSubmission(id: string, submission: ExamSubmission) {
  try { localStorage.setItem(prefix + id, JSON.stringify({ id, submission })); } catch { /* Report network failure below; keep the rendered answers. */ }
}
function queuedSubmission(id: string): ExamSubmission | null {
  try { return JSON.parse(localStorage.getItem(prefix + id) || 'null')?.submission ?? null; } catch { return null; }
}
/** A paper finished while the device has no account. The next anonymous account sends it, also after a reload. */
export function keepExamSubmission(id: string, value: Omit<ExamSubmission, 'uid'>) {
  if (!hasSubmissionReceipt('', id) && !queuedSubmission(id)) queueSubmission(id, { ...value, uid: '' });
}
/** `id` stays the id of the attempt for the queue, the receipt and the event, also when the paper goes out under a second id. */
export function sendExamSubmission(id: string, value: ExamSubmission, anonymous = true): Promise<void> {
  // The teacher may look at a result on the pupil's device. The paper then stays the pupil's.
  const held = queuedSubmission(id);
  if (!anonymous && held && held.uid !== value.uid) return Promise.reject(new OtherAccountError());
  // The clock of the device can be set back during the test. The rules refuse a paper that ends before it starts.
  const submission = { ...value, finishedAt: Math.max(value.startedAt, value.finishedAt) };
  const running = inFlight.get(id);
  if (running?.student.studentName === submission.studentName && running.student.className === submission.className) return running.promise;
  queueSubmission(id, submission);
  // The pupil corrected the name while the paper was on its way: it goes out with the new name, unless the old one arrives.
  if (running) return running.promise.catch(() => sendExamSubmission(id, value, anonymous));
  const promise = deliver(id, submission).then(({ studentName, className }) => {
    try { localStorage.setItem(receiptKey(submission.uid, id), JSON.stringify({ studentName, className })); localStorage.removeItem(prefix + id); } catch { /* Remote receipt is authoritative. */ }
    try { localStorage.removeItem(progressPrefix + id); } catch { /* Final remote record is immutable. */ }
    window.dispatchEvent(new CustomEvent('exam-submission-sent', { detail: id }));
  }).catch(error => {
    if (error instanceof OtherAccountError) queueSubmission(id, { ...submission, uid: '' }); // For the next anonymous account.
    throw error;
  }).finally(() => { inFlight.delete(id); });
  inFlight.set(id, { promise, student: submission });
  return promise;
}
// Drafts the server refused. It would refuse every later one of the same attempt too, so they are not sent
// again until the page is reloaded. The final paper does not depend on them.
const refusedProgress = new Set<string>();
const progressRefusal = () => Object.assign(new Error('Máy chủ không nhận tiến trình của bài này.'), { code: 'permission-denied' });
export function queueExamProgress(id: string, submission: ExamSubmission) {
  if (refusedProgress.has(`${submission.uid}:${id}`)) return;
  try {
    const previous = JSON.parse(localStorage.getItem(progressPrefix + id) || 'null');
    if (!previous || previous.submission.revision <= (submission.revision ?? 0)) localStorage.setItem(progressPrefix + id, JSON.stringify({ id, submission }));
  } catch { /* The active player retains the snapshot when storage is unavailable. */ }
}
export function sendExamProgress(id: string, submission: ExamSubmission): Promise<void> {
  if (refusedProgress.has(`${submission.uid}:${id}`)) return Promise.reject(progressRefusal());
  queueExamProgress(id, submission);
  const flightKey = `${submission.uid}:${id}:${submission.revision}`;
  if (progressFlight.has(flightKey)) return progressFlight.get(flightKey)!;
  const promise = runTransaction(db, async transaction => {
    const ref = doc(db, 'exam_submissions', id);
    const previous = await transaction.get(ref);
    if (previous.exists()) {
      const data = previous.data();
      if (data.uid !== submission.uid) throw progressRefusal();
      if (!isDraftSubmission(data) || data.revision > (submission.revision ?? 0)) return true;
      if (data.revision === submission.revision) return false;
    }
    transaction.set(ref, { ...submission, receivedAt: serverTimestamp() });
    return false;
  }).then(outdated => {
    try {
      const pending = JSON.parse(localStorage.getItem(progressPrefix + id) || 'null');
      if (pending?.submission.revision === submission.revision) localStorage.removeItem(progressPrefix + id);
    } catch { /* Keep the latest local attempt. */ }
    window.dispatchEvent(new CustomEvent('exam-progress-saved', { detail: { id, revision: submission.revision, outdated: !!outdated } }));
  }).catch(error => {
    if (isRefusal(error)) {
      refusedProgress.add(`${submission.uid}:${id}`);
      try { if (JSON.parse(localStorage.getItem(progressPrefix + id) || 'null')?.submission.uid === submission.uid) localStorage.removeItem(progressPrefix + id); } catch { /* The player keeps the answers. */ }
    }
    throw error;
  }).finally(() => progressFlight.delete(flightKey));
  progressFlight.set(flightKey, promise);
  return promise;
}
/**
 * Sends what is still waiting on this device. An anonymous account that was replaced can never sign in again, so
 * the next anonymous account sends its finished papers. A Google account never does. Which accounts were anonymous
 * is noted here from this release on: a paper of an unknown account waits until the pupil opens it again.
 * A paper without any owner was finished while the device had no account.
 */
export async function resendPendingSubmissions(uid: string, anonymous = false) {
  if (anonymous) try { localStorage.setItem(anonymousKey(uid), '1'); } catch { /* Papers of this account wait for this account. */ }
  const pending: { id: string; submission: ExamSubmission }[] = [];
  try {
    const canSend = (owner?: string) => owner === uid || anonymous && (owner === '' || !!owner && !!localStorage.getItem(anonymousKey(owner)));
    for (const key of Object.keys(localStorage)) if (key.startsWith(prefix)) {
      try { const item = JSON.parse(localStorage.getItem(key)!); if (canSend(item.submission?.uid) && item.id === key.slice(prefix.length)) pending.push(item); } catch { /* Ignore malformed local entries. */ }
    }
  } catch { return; }
  await Promise.allSettled(pending.map(item => sendExamSubmission(item.id, { ...item.submission, uid }, anonymous)));
  const drafts: { id: string; submission: ExamSubmission }[] = [];
  try { for (const key of Object.keys(localStorage)) if (key.startsWith(progressPrefix)) {
    try { const item = JSON.parse(localStorage.getItem(key)!); if (item.submission?.uid === uid && item.id === key.slice(progressPrefix.length)) drafts.push(item); } catch { /* Malformed entry. */ }
  } } catch { return; }
  await Promise.allSettled(drafts.map(item => sendExamProgress(item.id, item.submission)));
}
export async function loadSubmissionPage(cursor?: QueryDocumentSnapshot) {
  const ref = collection(db, 'exam_submissions');
  // Offline, getDocs answers with an empty list: the teacher would read that nobody handed in anything.
  const snapshot = await getDocsFromServer(query(ref, orderBy('receivedAt', 'desc'), ...(cursor ? [startAfter(cursor)] : []), limit(100)));
  return { rows: snapshot.docs.map(d => readRecord(d.id, d.data())), cursor: snapshot.docs[snapshot.docs.length - 1], hasMore: snapshot.size === 100 };
}
export async function loadSubmission(id: string) {
  const snapshot = await getDoc(doc(db, 'exam_submissions', id));
  return snapshot.exists() ? readRecord(snapshot.id, snapshot.data()) : null;
}
export function watchSubmission(id: string, receive: (value: SubmissionRecord | null) => void, error: () => void) {
  return onSnapshot(doc(db, 'exam_submissions', id), snapshot => receive(snapshot.exists() ? readRecord(snapshot.id, snapshot.data()) : null), error);
}
export async function loadTeacherReview(id: string) {
  const snapshot = await getDoc(doc(db, 'exam_submissions', id, 'reviews', 'teacher'));
  return snapshot.exists() ? snapshot.data() as TeacherReview : null;
}
export function saveTeacherReview(id: string, review: TeacherReview) {
  return setDoc(doc(db, 'exam_submissions', id, 'reviews', 'teacher'), { ...review, updatedAt: serverTimestamp() });
}
