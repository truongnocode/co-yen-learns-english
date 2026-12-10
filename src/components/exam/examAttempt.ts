import { attemptKey, restoreAttempt, type ExamAttempt, type ExamMode, type Grade6Exam } from '@/lib/grade6Exam';
import { studentAttemptKey, studentIdentityKey, validIdentity, type StudentIdentity } from '@/lib/examSubmissions';

/** Lượt làm đang lưu trên máy: của đúng học sinh, hoặc bản cũ chưa ghi tên. */
export function readAttempt(exam: Grade6Exam, mode: ExamMode, identity?: StudentIdentity): ExamAttempt | null {
  const questions = exam.sections.flatMap(s => s.questions);
  try {
    if (!identity) return restoreAttempt(localStorage.getItem(attemptKey(exam.id, mode)), questions);
    const own = restoreAttempt(localStorage.getItem(studentAttemptKey(attemptKey(exam.id, mode), identity)), questions);
    if (own) return own;
    const legacy = readAttempt(exam, mode);
    return legacy?.identity && studentIdentityKey(legacy.identity) === studentIdentityKey(identity) ? legacy : null;
  } catch { return null; }
}

/** Trạng thái một đề trong danh sách: đã nộp / đang dở / chưa làm, theo học sinh đang nhớ trên máy. */
export function paperState(examId: string, identity: StudentIdentity): 'done' | 'doing' | null {
  let state: 'done' | 'doing' | null = null;
  try {
    for (const mode of ['test', 'practice'] as const) {
      const key = attemptKey(examId, mode);
      for (const raw of [validIdentity(identity) ? localStorage.getItem(studentAttemptKey(key, identity)) : null, localStorage.getItem(key)]) {
        if (!raw) continue;
        try {
          const value = JSON.parse(raw);
          if (value?.submitted === true) return 'done';
          if (value?.answers && Object.values(value.answers).some(a => typeof a === 'string' && a.trim())) state = 'doing';
        } catch { /* Bỏ qua mục hỏng. */ }
      }
    }
  } catch { /* Không đọc được bộ nhớ máy. */ }
  return state;
}
