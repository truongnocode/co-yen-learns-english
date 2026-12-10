import type { OrnColor } from '@/noel/ui';
import type { EmojiPic } from '@/noel/pics';
import { EXAM_COLLECTIONS, hasCollectionGrade, type ExamCollectionId } from './grade6Exam';
import { examName, type LocalAttempt } from './examHistory';

export interface TrailStop { key: string; state: 'done' | 'now' | 'todo'; color: OrnColor; pic?: EmojiPic; title: string; note: string; to: string }
export interface TrailInput {
  grade: number;
  units: { id: string; title: string }[];
  /** Unit của lớp này đã làm xong bài tập. */
  doneUnits: Set<string>;
  dueWords: number;
  attempts: LocalAttempt[];
}

/** Bộ đề nên làm trước của mỗi lớp. */
const ORDER: ExamCollectionId[] = ['nbprimary', 'ninhbinh', 'nov2026', 'midterm'];
export const gradeCollections = (grade: number) => ORDER.filter(id => hasCollectionGrade(id, grade));

/** Đề kế tiếp chưa nộp trong bộ đề chính của lớp. */
export function nextExams(grade: number, attempts: LocalAttempt[], count: number) {
  const id = gradeCollections(grade)[0];
  if (!id) return [];
  const config = EXAM_COLLECTIONS[id];
  const g = grade as keyof typeof config.counts;
  const submitted = new Set(attempts.filter(a => a.submitted).map(a => a.ref.id));
  const out: { number: number; to: string; name: string }[] = [];
  for (let n = 1; n <= (config.counts[g] ?? 0) && out.length < count; n++) {
    const examId = config.idPrefix(g) + String(n).padStart(2, '0');
    if (!submitted.has(examId)) out.push({ number: n, to: `/grade/${grade}/${config.segment}/${examId}`, name: `${config.noun === 'bài' ? 'Bài' : 'Đề'} ${String(n).padStart(2, '0')}` });
  }
  return out;
}

/** Dựng các chặng trên «Đường đi» từ dữ liệu thật của em: đã xong → đang làm → việc tiếp theo. */
export function buildTrail({ grade, units, doneUnits, dueWords, attempts }: TrailInput): TrailStop[] {
  const mine = attempts.filter(a => a.ref.grade === grade);
  const done: TrailStop[] = [];
  const lastDoneUnit = [...units].reverse().find(u => doneUnits.has(u.id));
  if (lastDoneUnit) done.push({ key: 'done-unit', state: 'done', color: 'gold', title: `Unit ${lastDoneUnit.id}`, note: 'em đã học xong', to: `/grade/${grade}?unit=${lastDoneUnit.id}` });
  const lastSubmitted = mine.find(a => a.submitted);
  if (lastSubmitted) done.push({ key: 'done-exam', state: 'done', color: 'gold', title: examName(lastSubmitted.ref), note: 'em đã nộp bài', to: `${lastSubmitted.ref.to}?mode=${lastSubmitted.mode}` });

  const todo: TrailStop[] = [];
  const draft = mine.find(a => !a.submitted && a.answered > 0);
  if (draft) todo.push({ key: 'draft', state: 'todo', color: 'red', pic: 'pencil', title: `Làm tiếp ${examName(draft.ref)}`, note: `đã làm ${draft.answered} câu`, to: `${draft.ref.to}?mode=${draft.mode}` });
  const unit = units.find(u => !doneUnits.has(u.id)) ?? units[units.length - 1];
  if (dueWords > 0) todo.push({ key: 'srs', state: 'todo', color: 'pine', pic: 'star', title: `Ôn ${Math.min(dueWords, 20)} từ sắp quên`, note: 'khoảng 4 phút', to: '/practice/srs-review' });
  if (unit) todo.push({ key: 'vocab', state: 'todo', color: 'ice', pic: 'books', title: `Unit ${unit.id} · Từ vựng`, note: unit.title, to: `/grade/${grade}/vocab/${unit.id}` });
  const exams = nextExams(grade, draft ? [...mine, { ...draft, submitted: true }] : mine, 2);
  if (grade === 10) {
    todo.push({ key: 'g10-tests', state: 'todo', color: 'red', pic: 'pencil', title: 'Đề thi thử vào 10', note: 'có chấm điểm', to: '/grade/10/tests' });
    todo.push({ key: 'g10-vocab', state: 'todo', color: 'ice', pic: 'books', title: 'Từ vựng', note: 'theo chủ đề', to: '/grade/10/vocab' });
    todo.push({ key: 'g10-grammar', state: 'todo', color: 'violet', pic: 'open-book', title: 'Ngữ pháp', note: 'chuyên đề ôn vào 10', to: '/grade/10/grammar' });
    todo.push({ key: 'g10-reading', state: 'todo', color: 'gold', pic: 'gradcap', title: 'Đọc hiểu', note: 'các dạng bài', to: '/grade/10/exercises' });
    todo.push({ key: 'g10-writing', state: 'todo', color: 'pine', pic: 'rocket', title: 'Viết', note: 'sắp xếp câu, viết lại câu', to: '/grade/10/writing' });
  }
  if (exams[0]) todo.push({ key: 'exam-1', state: 'todo', color: 'red', pic: 'pencil', title: exams[0].name, note: EXAM_COLLECTIONS[gradeCollections(grade)[0]].heading, to: exams[0].to });
  if (unit) {
    todo.push({ key: 'grammar', state: 'todo', color: 'violet', pic: 'open-book', title: `Unit ${unit.id} · Ngữ pháp`, note: unit.title, to: `/grade/${grade}/grammar/${unit.id}` });
    todo.push({ key: 'exercises', state: 'todo', color: 'pine', pic: 'gradcap', title: `Unit ${unit.id} · Bài tập`, note: unit.title, to: `/grade/${grade}/exercises/${unit.id}` });
  }
  todo.push({ key: 'game', state: 'todo', color: 'gold', pic: 'joystick', title: 'Trò chơi nối từ', note: 'khoảng 3 phút', to: `/practice/word-match/${grade}` });
  if (exams[1]) todo.push({ key: 'exam-2', state: 'todo', color: 'pink', pic: 'pencil', title: exams[1].name, note: EXAM_COLLECTIONS[gradeCollections(grade)[0]].heading, to: exams[1].to });
  if (todo[0]) todo[0].state = 'now';
  return [...done, ...todo].slice(0, 8);
}
/** Số đêm còn lại tới 25/12 (chỉ tính trong tháng 12); hết thì trả null. */
export function nightsToChristmas(now = new Date()): number | null {
  if (now.getMonth() !== 11 || now.getDate() >= 25) return null;
  return 25 - now.getDate();
}
