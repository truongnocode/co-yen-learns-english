import { EXAM_COLLECTIONS, hasCollectionGrade, isValidCollectionExamId, type ExamCollectionId, type ExamGrade, type ExamMode } from './grade6Exam';

export interface ExamRef { collection: ExamCollectionId; grade: ExamGrade; number: number; id: string; to: string }

/** Từ mã đề («nb-g6-07») ra bộ đề, lớp, số đề và đường dẫn; null nếu không thuộc bộ đề nào. */
export function examRef(id: string): ExamRef | null {
  for (const config of Object.values(EXAM_COLLECTIONS)) {
    for (const grade of Object.keys(config.counts).map(Number)) {
      if (hasCollectionGrade(config.id, grade) && isValidCollectionExamId(config.id, grade, id)) {
        return { collection: config.id, grade, number: Number(id.slice(-2)), id, to: `/grade/${grade}/${config.segment}/${id}` };
      }
    }
  }
  return null;
}
export const examName = (ref: ExamRef) => `${EXAM_COLLECTIONS[ref.collection].noun === 'bài' ? 'Bài' : 'Đề'} ${String(ref.number).padStart(2, '0')}`;

export interface LocalAttempt { ref: ExamRef; mode: ExamMode; answered: number; submitted: boolean; at: number }

/** Các lượt làm đề đang lưu trên máy này (mọi học sinh dùng chung máy), mới nhất trước. */
export function localAttempts(storage: Pick<Storage, 'length' | 'key' | 'getItem'> = localStorage): LocalAttempt[] {
  const best = new Map<string, LocalAttempt>();
  try {
    for (let i = 0; i < storage.length; i++) {
      const match = /^coyen:grade\d+:v1:([a-z0-9-]+):(practice|test)(?::student:|$)/.exec(storage.key(i) ?? '');
      const ref = match && examRef(match[1]);
      if (!match || !ref) continue;
      try {
        const value = JSON.parse(storage.getItem(storage.key(i)!) || 'null');
        if (!value || typeof value.answers !== 'object' || !value.answers) continue;
        const answered = Object.values(value.answers).filter(a => typeof a === 'string' && a.trim()).length;
        const attempt: LocalAttempt = { ref, mode: match[2] as ExamMode, answered, submitted: value.submitted === true, at: Number(value.revision) || Number(value.startedAt) || 0 };
        const key = `${ref.id}:${attempt.mode}`;
        const old = best.get(key);
        if (!old || attempt.at > old.at) best.set(key, attempt);
      } catch { /* Bỏ qua mục hỏng. */ }
    }
  } catch { /* Không đọc được bộ nhớ máy. */ }
  return [...best.values()].sort((a, b) => b.at - a.at);
}
