import { newId } from './uuid';
import { normalizeAnswer } from './answerMatch';

export const MIDTERM_EXAM_COUNTS = { 6: 18, 7: 18, 8: 17, 9: 16 } as const;
export type ExamGrade = keyof typeof MIDTERM_EXAM_COUNTS;
export const isExamGrade = (grade: number): grade is ExamGrade => grade in MIDTERM_EXAM_COUNTS;
export function isValidMidtermExamId(grade: ExamGrade, id: string) {
  return isValidCollectionExamId('midterm', grade, id);
}

// November 2026 = the teacher's end-of-term I (cuối kỳ I) papers, kept as their own collection.
export const NOV2026_EXAM_COUNTS: Partial<Record<ExamGrade, number>> = { 6: 14, 8: 15, 9: 14 };
// «CKI - Ninh Bình» = end-of-term I papers shared by Ninh Bình teachers (group 1, 2026-2027).
export const NINHBINH_EXAM_COUNTS: Partial<Record<ExamGrade, number>> = { 6: 31, 7: 30, 8: 20, 9: 35 };
export type ExamCollectionId = 'midterm' | 'nov2026' | 'ninhbinh';
export interface ExamCollection {
  id: ExamCollectionId;
  counts: Partial<Record<ExamGrade, number>>;
  /** Route segment after /grade/:grade/. */
  segment: string;
  /** Folder under public/data. */
  folder: (grade: ExamGrade) => string;
  idPrefix: (grade: ExamGrade) => string;
  /** Short label shown next to a paper title, e.g. "Đề 01 · Giữa kỳ I". */
  term: string;
  /** Distinguishes papers with the same title in results and rankings. */
  titlePrefix: string;
  badge: string;
  heading: string;
}
export const EXAM_COLLECTIONS: Record<ExamCollectionId, ExamCollection> = {
  midterm: { id: 'midterm', counts: MIDTERM_EXAM_COUNTS, segment: 'tests', folder: g => `grade${g}-midterm`, idPrefix: g => g === 6 ? 'vedec-2026-' : `vedec-g${g}-2026-`, term: 'Giữa kỳ I', titlePrefix: '', badge: 'GLOBAL SUCCESS · VEDEC 2026', heading: 'Cùng ôn thi giữa kỳ I' },
  nov2026: { id: 'nov2026', counts: NOV2026_EXAM_COUNTS, segment: 'de-thang-11-2026', folder: g => `grade${g}-ck1-2026`, idPrefix: g => `ck1-g${g}-2026-`, term: 'Cuối kỳ I', titlePrefix: 'Tháng 11/2026 · ', badge: 'ĐỀ THÁNG 11/2026 · CUỐI KỲ I', heading: 'Đề tháng 11/2026 · Ôn thi cuối kỳ I' },
  ninhbinh: { id: 'ninhbinh', counts: NINHBINH_EXAM_COUNTS, segment: 'cki-ninh-binh', folder: g => `grade${g}-cki-ninhbinh`, idPrefix: g => `nb-g${g}-`, term: 'CKI - Ninh Bình', titlePrefix: 'CKI Ninh Bình · ', badge: 'CKI - NINH BÌNH · NĂM HỌC 2026-2027', heading: 'CKI - Ninh Bình' },
};
export const hasCollectionGrade = (collection: ExamCollectionId, grade: number): grade is ExamGrade => !!EXAM_COLLECTIONS[collection].counts[grade as ExamGrade];
export function isValidCollectionExamId(collection: ExamCollectionId, grade: ExamGrade, id: string) {
  const config = EXAM_COLLECTIONS[collection];
  const prefix = config.idPrefix(grade);
  const number = id.slice(prefix.length);
  const count = config.counts[grade] ?? 0;
  return id.startsWith(prefix) && /^\d{2}$/.test(number) && Number(number) >= 1 && Number(number) <= count;
}

export interface ExamQuestion {
  id: string;
  number: string;
  html: string;
  kind: 'choice' | 'tf' | 'text' | 'manual';
  options?: string[];
  answers: string[];
  referenceHtml?: string;
  note?: string;
  unscored?: boolean;
  /** Vietnamese explanation (trusted static HTML from the reviewed data), shown once revealed. */
  explanation?: string;
}
export interface ExamSection {
  id: string;
  title: string;
  part: string;
  introHtml: string;
  audioStart?: number;
  questions: ExamQuestion[];
}
export interface Grade6Exam {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  sections: ExamSection[];
  /** Listening transcript is revealed only after the matching questions are answered. */
  audio: { title: string; src: string; duration: number; sectionIds?: string[]; sourceName: string; transcript?: string }[];
  /** Short summary of the teacher's "nội dung kiểm tra" sheet. */
  scopeHtml?: string;
}
export interface ExamSummary {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  questionCount: number;
  audioCount: number;
}
export type ExamMode = 'practice' | 'test';
export interface ExamAttempt {
  submissionId?: string;
  finishedAt?: number;
  identity?: { studentName: string; className: string };
  revision?: number;
  answers: Record<string, string>;
  checked: string[];
  submitted: boolean;
  startedAt: number;
}
export const newAttempt = (): ExamAttempt => ({ submissionId: newId(), revision: Date.now(), answers: {}, checked: [], submitted: false, startedAt: Date.now() });
export const attemptKey = (id: string, mode: ExamMode) => `coyen:grade${id.match(/^(?:vedec|ck1|nb)-g([6-9])-/)?.[1] ?? 6}:v1:${id}:${mode}`;

// Short answers accept case, punctuation, apostrophe and contraction variants.
// They deliberately do not use fuzzy matching, which could accept wrong grammar.
export function normalizeExamAnswer(value: string) {
  return normalizeAnswer(value)
    .replace(/\b(aren't|isn't|don't|doesn't|can't|won't)\b/g, m => ({ "aren't": 'are not', "isn't": 'is not', "don't": 'do not', "doesn't": 'does not', "can't": 'cannot', "won't": 'will not' })[m]!)
    .replace(/\s*([,;])\s*/g, '$1 ')
    .replace(/\s*\/\s*/g, '/')
    .replace(/\s+'s\b/g, "'s")
    .trim();
}
export const isAutoScored = (q: ExamQuestion) => q.kind !== 'manual' && !q.unscored && q.answers.length > 0;
export const isCorrectExamAnswer = (q: ExamQuestion, value: string) =>
  !!value.trim() && q.answers.some(a => normalizeExamAnswer(a) === normalizeExamAnswer(value));

export function examResult(questions: ExamQuestion[], answers: Record<string, string>) {
  const scored = questions.filter(isAutoScored);
  const correct = scored.filter(q => isCorrectExamAnswer(q, answers[q.id] ?? '')).length;
  return { correct, total: scored.length, score: scored.length ? Math.round(correct / scored.length * 100) / 10 : 0, manual: questions.filter(q => !isAutoScored(q)).length };
}

export function restoreAttempt(raw: string | null, questions: ExamQuestion[]): ExamAttempt | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    if (!value || typeof value.answers !== 'object' || !value.answers || !Array.isArray(value.checked) || typeof value.submitted !== 'boolean' || !Number.isFinite(value.startedAt)) return null;
    const ids = new Set(questions.map(q => q.id));
    const answers: Record<string, string> = {};
    for (const [id, answer] of Object.entries(value.answers)) {
      const q = questions.find(q => q.id === id);
      if (q && typeof answer === 'string' && answer.length <= 10000 && (!q.options || q.options.includes(answer))) answers[id] = answer;
    }
    return { answers, checked: value.checked.filter((id: unknown): id is string => typeof id === 'string' && ids.has(id) && !!answers[id]?.trim()), submitted: value.submitted, startedAt: value.startedAt,
      submissionId: typeof value.submissionId === 'string' && /^[a-zA-Z0-9-]{10,80}$/.test(value.submissionId) ? value.submissionId : newId(),
      finishedAt: Number.isFinite(value.finishedAt) ? value.finishedAt : undefined,
      revision: Number.isSafeInteger(value.revision) && value.revision > 0 ? value.revision : Date.now(),
      identity: typeof value.identity?.studentName === 'string' && typeof value.identity?.className === 'string' ? { studentName: value.identity.studentName.slice(0, 100), className: value.identity.className.slice(0, 60) } : undefined,
    };
  } catch { return null; }
}
