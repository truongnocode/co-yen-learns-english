/**
 * Số liệu cho khu của cô giáo, tính từ `exam_submissions` (bài học sinh gửi) và lời chấm của cô.
 * Hàm thuần ở trên, hàm đọc Firestore ở dưới. Không có số mẫu ở đây: chưa có dữ liệu thì trả về rỗng.
 */
import type { QueryDocumentSnapshot } from 'firebase/firestore';
import { loadSubmissionPage, loadTeacherReview, type SubmissionRecord } from './examSubmissions';
import { searchLeaderboardText } from './examLeaderboard';
import { EXAM_COLLECTIONS, isValidCollectionExamId, type ExamCollectionId, type ExamGrade } from './grade6Exam';

export const MAX_ROWS = 1000;
export const DAY = 86_400_000;

// ── Dòng rút gọn ────────────────────────────────────────────────────────────
// Một bài nộp đầy đủ nặng vài chục KB (kèm cả đoạn đọc). Giữ lại phần cần để thống kê;
// màn chấm bài đọc lại bản đầy đủ của đúng bài đang chấm.
export type Skill = 'nghe' | 'noi' | 'phatam' | 'nguphap' | 'doc' | 'viet';
export interface TeacherQuestion { id: string; number: string; skill: Skill | null; status: 'correct' | 'incorrect' | 'manual'; answer: string }
export interface TeacherRow {
  id: string; studentName: string; className: string; grade: number; examId: string; examTitle: string;
  mode: 'practice' | 'test'; draft: boolean; at: number; score: number; correct: number; total: number;
  answered: number; count: number;
  /** Có câu cô chấm mà học sinh đã viết gì đó. */
  writing: boolean;
  questions: TeacherQuestion[];
}
export interface TeacherBundle { rows: TeacherRow[]; complete: boolean; truncated: boolean; loadedAt: number }

export const SKILL_LABEL: Record<Skill, string> = { nghe: 'Nghe', noi: 'Nói', phatam: 'Phát âm', nguphap: 'Ngữ pháp, từ vựng', doc: 'Đọc', viet: 'Viết' };

/** Đoán kỹ năng từ tên phần trong đề (mỗi đề đặt tên một kiểu). Không chắc thì null. */
export function skillOf(section: string): Skill | null {
  const t = searchLeaderboardText(section);
  if (/\blisten|\bhear\b|\bnghe\b|recording/.test(t)) return 'nghe';
  if (/\bspeaking\b|phan noi/.test(t)) return 'noi';
  if (/pronounc|phonetic|stress|phat am|trong am/.test(t)) return 'phatam';
  if (/cloze|dien tu vao doan|doc bien bao|doc hieu/.test(t)) return 'doc';
  if (/rewrit|re-write|reorder|rearrang|arrang|\border\b|same meaning|closest in meaning|mean(s|ing)?\b.{0,20}\bsame|the same as|second sentence|no more than|as directed|combine|translate|paragraph writing|writing|\bwrite (a|an|about|the sentences?|complete|full|meaningful|correct sentences?)\b|make (a |an )?(complete|meaningful|correct|full|right|logical)|\bviet\b|using the (given |suggested )?words|based on the (words|cues)|words (given|provided)|given words/.test(t)) return 'viet';
  if (/\bread\b|reading|passage|\bsigns?\b|notice|announcement|advertisement|\btext\b|\bemail\b|true or false|\bdoc\b/.test(t)) return 'doc';
  if (/choose|circle|correct (form|tense)|\bverbs?\b|fill|odd one|underlined|mistake|correction|complete|grammar|vocabulary|language|match|word|preposition|supply|ngu phap|tu vung|answer|option/.test(t)) return 'nguphap';
  return null;
}

const millis = (value: unknown) => {
  const stamp = value as { toMillis?: () => number } | null | undefined;
  return stamp && typeof stamp.toMillis === 'function' ? stamp.toMillis() : 0;
};
const text = (value: unknown) => (typeof value === 'string' ? value : '');
const num = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : 0);

/** Bài gửi thử khi kiểm tra hệ thống, không phải học sinh. Cùng luật với bảng xếp hạng. */
export const isTestPupil = (name: string) => /^(kiem thu|codex)\b/.test(searchLeaderboardText(name));

export function toTeacherRow(record: SubmissionRecord): TeacherRow | null {
  const studentName = text(record.studentName).normalize('NFC').trim().replace(/\s+/g, ' ');
  if (!studentName || isTestPupil(studentName)) return null;
  return {
    id: record.id, studentName, className: text(record.className).trim().replace(/\s+/g, ' '), grade: num(record.grade),
    examId: text(record.examId), examTitle: text(record.examTitle), mode: record.mode === 'test' ? 'test' : 'practice',
    draft: record.state === 'in_progress', at: millis((record as { receivedAt?: unknown }).receivedAt) || num(record.finishedAt),
    score: num(record.score), correct: num(record.correct), total: num(record.total), answered: num(record.answered), count: record.questions.length,
    writing: num(record.manual) > 0 && record.questions.some(q => q.status === 'manual' && !!q.answer.trim()),
    questions: record.questions.map(q => ({ id: q.id, number: q.number, skill: skillOf(q.section), status: q.status, answer: q.answer.slice(0, 80) })),
  };
}

// ── Học sinh và lớp ─────────────────────────────────────────────────────────
const fold = (value: string) => searchLeaderboardText(value).replace(/[\u0300-\u036f]/g, '');
const slug = (value: string) => fold(value).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
/** «Lớp 9C1», «9c1», «9 C1 nhóm cô Yến» là cùng một lớp. «9/2» và «9.2» cũng vậy. */
function cleanClass(value: string) {
  const bare = value.normalize('NFC').trim().replace(/^(nhóm\s+)?lớp\s+/i, '').replace(/\s+nhóm\s+.*$/i, '').trim();
  return bare || value.trim();
}
export const classKey = (value: string) => fold(cleanClass(value)).replace(/[^a-z0-9]+/g, '') || 'chua-ghi';
/** Khóa học sinh = tên + lớp, không phân biệt hoa thường, dấu, khoảng trắng. Dùng được trong đường dẫn. */
export const pupilKey = (row: Pick<TeacherRow, 'studentName' | 'className'>) => `${slug(row.studentName) || 'khong-ten'}~${classKey(row.className)}`;
export function classLabel(className: string, grade: number) {
  const bare = cleanClass(className).replace(/[\u0300-\u036f]/g, '');
  if (!bare) return `Khối ${grade}`;
  if (/^\d/.test(bare)) return `Lớp ${bare.length <= 5 ? bare.toLocaleUpperCase('vi') : bare}${bare.startsWith(String(grade)) ? '' : ` · khối ${grade}`}`;
  return `${bare.charAt(0).toLocaleUpperCase('vi')}${bare.slice(1)} · khối ${grade}`;
}
const tally = <T,>(values: T[]) => {
  const counts = new Map<T, number>();
  values.forEach(value => counts.set(value, (counts.get(value) ?? 0) + 1));
  return [...counts].sort((a, b) => b[1] - a[1]);
};

export type Basis = 'all' | 'test';
export interface Pupil {
  key: string; name: string; className: string; grade: number; groupKey: string; groupLabel: string;
  /** Mới nhất trước. */
  rows: TeacherRow[];
  lastAt: number;
}
export interface PupilGroup { key: string; label: string; grade: number; pupils: Pupil[] }

/** Tên để gọi và để xếp thứ tự: chữ cuối. */
export const givenName = (name: string) => name.trim().split(/\s+/).pop() || name;
const byName = (a: Pupil, b: Pupil) => givenName(a.name).localeCompare(givenName(b.name), 'vi') || a.name.localeCompare(b.name, 'vi') || a.key.localeCompare(b.key);

/** Cùng một bạn gõ tên nhiều kiểu: ưu tiên bản có dấu và không viết hoa hết. */
function bestName(names: string[]) {
  const rank = (name: string) => (name.normalize('NFD').match(/[\u0300-\u036f]/g)?.length ?? 0) + (/[đĐ]/.test(name) ? 1 : 0) + (name !== name.toLocaleLowerCase('vi') && name !== name.toLocaleUpperCase('vi') ? 2 : 0);
  const best = tally(names).sort((a, b) => rank(b[0]) - rank(a[0]) || b[1] - a[1])[0][0];
  return best === best.toLocaleLowerCase('vi') || best === best.toLocaleUpperCase('vi')
    ? best.toLocaleLowerCase('vi').replace(/(^|\s)(\S)/g, (_m, space: string, letter: string) => space + letter.toLocaleUpperCase('vi'))
    : best;
}

export function buildPupils(rows: TeacherRow[]): Pupil[] {
  const map = new Map<string, TeacherRow[]>();
  rows.forEach(row => { const key = pupilKey(row); const list = map.get(key); if (list) list.push(row); else map.set(key, [row]); });
  const labels = new Map<string, string[]>();
  const pupils = [...map].map(([key, list]): Pupil => {
    const sorted = [...list].sort((a, b) => b.at - a.at);
    const grade = tally(sorted.map(r => r.grade))[0][0];
    const className = tally(sorted.map(r => r.className))[0][0];
    const groupKey = `${grade}-${classKey(className)}`;
    labels.set(groupKey, [...(labels.get(groupKey) ?? []), className]);
    return { key, name: bestName(sorted.map(r => r.studentName)), className, grade, groupKey, groupLabel: '', rows: sorted, lastAt: sorted[0].at };
  });
  const label = new Map([...labels].map(([key, names]) => [key, classLabel(tally(names.map(cleanClass))[0][0], Number(key.split('-')[0]))]));
  pupils.forEach(pupil => { pupil.groupLabel = label.get(pupil.groupKey)!; });
  return pupils.sort(byName);
}
export function buildGroups(pupils: Pupil[]): PupilGroup[] {
  const map = new Map<string, PupilGroup>();
  pupils.forEach(pupil => {
    const group = map.get(pupil.groupKey);
    if (group) group.pupils.push(pupil); else map.set(pupil.groupKey, { key: pupil.groupKey, label: pupil.groupLabel, grade: pupil.grade, pupils: [pupil] });
  });
  return [...map.values()].sort((a, b) => a.grade - b.grade || a.label.localeCompare(b.label, 'vi', { numeric: true }));
}

// ── Điểm ────────────────────────────────────────────────────────────────────
/** Bài đã nộp và có điểm máy chấm. */
export const scoredRows = (rows: TeacherRow[], basis: Basis) => rows.filter(r => !r.draft && r.total > 0 && (basis === 'all' || r.mode === 'test'));
export const latestScore = (pupil: Pupil, basis: Basis) => scoredRows(pupil.rows, basis)[0];
export type Level = 'lv-a' | 'lv-b' | 'lv-c' | 'lv-d' | 'lv-0';
export const levelOf = (score: number | null | undefined): Level => (score === null || score === undefined ? 'lv-0' : score >= 8 ? 'lv-a' : score >= 6.5 ? 'lv-b' : score >= 5 ? 'lv-c' : 'lv-d');
export const average = (values: number[]) => (values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : null);

/** Có bài tự luận cần cô xem (chưa tính đến việc cô đã chấm hay chưa). */
export const needsTeacher = (row: TeacherRow, withPractice = false) => !row.draft && row.writing && (withPractice || row.mode === 'test');

export const startOfDay = (now: number) => { const d = new Date(now); d.setHours(0, 0, 0, 0); return d.getTime(); };
export function todayCounts(rows: TeacherRow[], now: number) {
  const today = startOfDay(now);
  const submitted = rows.filter(r => !r.draft);
  return { today: submitted.filter(r => r.at >= today).length, week: submitted.filter(r => r.at >= today - 6 * DAY).length };
}
/** Các bạn dưới 5 điểm ở bài gần nhất, chỉ xét bài trong `days` ngày qua. */
export const underFive = (pupils: Pupil[], basis: Basis, now: number, days = 14) => pupils
  .map(pupil => ({ pupil, row: latestScore(pupil, basis) }))
  .filter((item): item is { pupil: Pupil; row: TeacherRow } => !!item.row && item.row.score < 5 && item.row.at >= startOfDay(now) - (days - 1) * DAY)
  .sort((a, b) => b.row.at - a.row.at);
/** Các bạn từng nộp bài nhưng `days` ngày qua chưa thấy lượt nào (kể cả làm dở). */
export const quietPupils = (pupils: Pupil[], now: number, days = 7) => pupils.filter(p => p.lastAt < startOfDay(now) - (days - 1) * DAY);

export interface HardQuestion { key: string; grade: number; examId: string; examTitle: string; questionId: string; number: string; skill: Skill | null; correct: number; total: number; sampleId: string; wrong: [string, number][] }
/** Câu nhiều bạn sai nhất: mỗi bạn tính lượt mới nhất của từng đề, cần ít nhất `min` bạn. */
export function hardQuestions(rows: TeacherRow[], basis: Basis, now: number, { days = 14, min = 3, below = 0.6 } = {}): HardQuestion[] {
  const since = startOfDay(now) - (days - 1) * DAY;
  const latest = new Map<string, TeacherRow>();
  scoredRows(rows, basis).filter(r => r.at >= since).forEach(row => {
    const key = `${pupilKey(row)}|${row.grade}|${row.examId}`;
    const seen = latest.get(key);
    if (!seen || seen.at < row.at) latest.set(key, row);
  });
  const map = new Map<string, HardQuestion & { answers: string[] }>();
  latest.forEach(row => row.questions.forEach(q => {
    if (q.status === 'manual') return;
    const key = `${row.grade}|${row.examId}|${q.id}`;
    let item = map.get(key);
    if (!item) { item = { key, grade: row.grade, examId: row.examId, examTitle: row.examTitle, questionId: q.id, number: q.number, skill: q.skill, correct: 0, total: 0, sampleId: row.id, wrong: [], answers: [] }; map.set(key, item); }
    item.total += 1;
    if (q.status === 'correct') item.correct += 1; else item.answers.push(q.answer.trim());
  }));
  return [...map.values()].filter(q => q.total >= min && q.correct / q.total < below)
    .sort((a, b) => a.correct / a.total - b.correct / b.total || b.total - a.total || a.key.localeCompare(b.key))
    .map(({ answers, ...q }) => ({ ...q, wrong: tally(answers).slice(0, 3) }));
}

export interface SkillStat { skill: Skill; correct: number; total: number; percent: number }
export function skillStats(rows: TeacherRow[], basis: Basis, min = 5): SkillStat[] {
  const map = new Map<Skill, SkillStat>();
  scoredRows(rows, basis).forEach(row => row.questions.forEach(q => {
    if (!q.skill || q.status === 'manual') return;
    const stat = map.get(q.skill) ?? { skill: q.skill, correct: 0, total: 0, percent: 0 };
    stat.total += 1; if (q.status === 'correct') stat.correct += 1;
    map.set(q.skill, stat);
  }));
  return (Object.keys(SKILL_LABEL) as Skill[]).map(skill => map.get(skill)).filter((s): s is SkillStat => !!s && s.total >= min)
    .map(s => ({ ...s, percent: Math.round(s.correct / s.total * 100) }));
}

// ── Đề ──────────────────────────────────────────────────────────────────────
export type ExamSetId = ExamCollectionId | 'grade10' | 'khac';
export interface ExamInfo { set: ExamSetId; setLabel: string; name: string; short: string; order: number; path: string | null }
/** Tập đề của cô, tập đang ôn trước. */
export const COLLECTION_ORDER: ExamCollectionId[] = ['ninhbinh', 'nbprimary', 'nov2026', 'midterm'];
const SET_LABEL: Record<ExamSetId, string> = { ninhbinh: 'CKI Ninh Bình', nbprimary: 'CKI Ninh Bình', nov2026: 'Đề tháng 11', midterm: 'Giữa kỳ I', grade10: 'Thi vào 10', khac: 'Đề khác' };
export const setLabel = (id: ExamSetId) => SET_LABEL[id];
const capital = (value: string) => value.charAt(0).toLocaleUpperCase('vi') + value.slice(1);

export function examInfo(grade: number, examId: string, title = ''): ExamInfo {
  for (const id of COLLECTION_ORDER) {
    const config = EXAM_COLLECTIONS[id];
    if (!config.counts[grade as ExamGrade] || !isValidCollectionExamId(id, grade as ExamGrade, examId)) continue;
    const order = Number(examId.slice(-2));
    const two = String(order).padStart(2, '0');
    return { set: id, setLabel: SET_LABEL[id], name: `${capital(config.noun)} ${two}`, short: `${capital(config.noun).charAt(0)}${two}`, order, path: `/grade/${grade}/${config.segment}/${examId}` };
  }
  const digits = examId.match(/\d+/)?.[0] ?? '';
  return { set: grade === 10 ? 'grade10' : 'khac', setLabel: SET_LABEL[grade === 10 ? 'grade10' : 'khac'], name: title || examId, short: digits ? `Đ${digits}` : 'Đề', order: Number(digits) || 0, path: null };
}
/** «Đề 07 · CKI Ninh Bình» */
export const examName = (row: Pick<TeacherRow, 'grade' | 'examId' | 'examTitle'>) => {
  const info = examInfo(row.grade, row.examId, row.examTitle);
  return info.path ? `${info.name} · ${info.setLabel}` : info.name;
};

export interface ScoreCell { score: number | null; draft: boolean; practice: boolean; resultId: string; at: number }
export interface ScoreColumn { key: string; info: ExamInfo; average: number | null; count: number }
export interface ScoreLine { pupil: Pupil; cells: (ScoreCell | null)[]; average: number | null }
export interface ScoreTable { columns: ScoreColumn[]; lines: ScoreLine[] }
/** Các tập đề mà nhóm này có lượt làm, tập có bài mới nhất đứng trước. */
export function groupSets(pupils: Pupil[]): { id: ExamSetId; label: string }[] {
  const seen = new Map<ExamSetId, number>();
  pupils.forEach(p => p.rows.forEach(r => { const { set } = examInfo(r.grade, r.examId); seen.set(set, Math.max(seen.get(set) ?? 0, r.at)); }));
  return [...seen].sort((a, b) => b[1] - a[1]).map(([id]) => ({ id, label: SET_LABEL[id] }));
}
/** Bảng học sinh × đề; mỗi ô là điểm cao nhất. Đề chưa bạn nào làm thì không có cột. */
export function scoreTable(pupils: Pupil[], set: ExamSetId, basis: Basis): ScoreTable {
  const columns = new Map<string, ExamInfo>();
  const cells = pupils.map(pupil => {
    const own = new Map<string, ScoreCell>();
    pupil.rows.forEach(row => {
      const info = examInfo(row.grade, row.examId, row.examTitle);
      if (info.set !== set) return;
      const scored = !row.draft && row.total > 0 && (basis === 'all' || row.mode === 'test');
      const draft = row.draft && (basis === 'all' || row.mode === 'test');
      if (!scored && !draft) return;
      const key = `${row.grade}|${row.examId}`;
      columns.set(key, info);
      const seen = own.get(key);
      const cell: ScoreCell = { score: scored ? row.score : null, draft: !scored, practice: row.mode === 'practice', resultId: row.id, at: row.at };
      if (!seen || scored && (seen.score === null || row.score > seen.score)) own.set(key, cell);
    });
    return own;
  });
  const keys = [...columns].sort((a, b) => Number(a[0].split('|')[0]) - Number(b[0].split('|')[0]) || a[1].order - b[1].order || a[0].localeCompare(b[0]));
  const mean = (list: (ScoreCell | null | undefined)[]) => average(list.filter(c => !!c && c.score !== null).map(c => c!.score!));
  return {
    columns: keys.map(([key, info]) => ({ key, info, average: mean(cells.map(own => own.get(key))), count: cells.filter(own => own.get(key)?.score !== null && own.has(key)).length })),
    lines: pupils.map((pupil, i) => {
      const row = keys.map(([key]) => cells[i].get(key) ?? null);
      return { pupil, cells: row, average: mean(row) };
    }),
  };
}

export interface PaperStat { pupils: number; average: number; histogram: number[] }
/** Với mỗi đề: số bạn đã nộp, điểm trung bình và số bạn theo mức điểm 1…10 (lấy điểm cao nhất của mỗi bạn). */
export function paperStats(rows: TeacherRow[], basis: Basis): Map<string, PaperStat> {
  const best = new Map<string, Map<string, number>>();
  scoredRows(rows, basis).forEach(row => {
    const key = `${row.grade}|${row.examId}`;
    let paper = best.get(key); if (!paper) { paper = new Map(); best.set(key, paper); }
    const pupil = pupilKey(row);
    paper.set(pupil, Math.max(paper.get(pupil) ?? 0, row.score));
  });
  return new Map([...best].map(([key, scores]) => {
    const histogram = Array<number>(10).fill(0);
    scores.forEach(score => { histogram[Math.min(10, Math.max(1, Math.ceil(score))) - 1] += 1; });
    return [key, { pupils: scores.size, average: average([...scores.values()])!, histogram }];
  }));
}

/** Câu nhận xét ngắn về đà điểm (cũ → mới). */
export function trendText(scores: number[]): string {
  if (scores.length < 3) return '';
  let down = 0; let up = 0;
  for (let i = scores.length - 1; i > 0 && scores[i] < scores[i - 1]; i--) down += 1;
  for (let i = scores.length - 1; i > 0 && scores[i] > scores[i - 1]; i--) up += 1;
  return down >= 2 ? `giảm ${down} bài liền` : up >= 2 ? `tăng ${up} bài liền` : '';
}

// ── Tải bảng điểm về Excel ──────────────────────────────────────────────────
const csvCell = (value: string, separator: string) => {
  // Tên do học sinh tự gõ: không để Excel hiểu thành công thức.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return safe.includes(separator) || /["\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
/** CSV có BOM. Máy dùng dấu phẩy thập phân (tiếng Việt) thì cột ngăn bằng «;» để Excel mở đúng cột. */
export function scoreCsv(table: ScoreTable, decimal: ',' | '.' = ','): string {
  const separator = decimal === ',' ? ';' : ',';
  const n = (value: number | null) => (value === null ? '' : String(Math.round(value * 10) / 10).replace('.', decimal));
  const lines = [
    ['Học sinh', 'Lớp', ...table.columns.map(c => c.info.name), 'Trung bình'],
    ...table.lines.map(line => [line.pupil.name, line.pupil.className, ...line.cells.map(c => (c?.draft ? 'làm dở' : n(c?.score ?? null))), n(line.average)]),
    ['Trung bình cả nhóm', '', ...table.columns.map(c => n(c.average)), ''],
  ];
  return '\ufeff' + lines.map(line => line.map(cell => csvCell(cell, separator)).join(separator)).join('\r\n');
}

// ── Đọc Firestore ───────────────────────────────────────────────────────────
type PageLoader = (cursor?: QueryDocumentSnapshot) => Promise<{ rows: SubmissionRecord[]; cursor: QueryDocumentSnapshot; hasMore: boolean }>;
const newestFirst = (lists: TeacherRow[][]) => {
  const map = new Map<string, TeacherRow>();
  lists.forEach(list => list.forEach(row => { if (!map.has(row.id)) map.set(row.id, row); }));
  return [...map.values()].sort((a, b) => b.at - a.at).slice(0, MAX_ROWS);
};
/**
 * Tải bài nộp mới nhất trước, từng trang một. Đã có bản tải đủ từ lần trước thì chỉ tải phần mới:
 * `receivedAt` đổi mỗi lần bài được cập nhật, nên gặp lại một bài cũ chưa đổi nghĩa là phía sau không còn gì mới.
 */
export async function loadTeacherRows(previous: TeacherBundle | null | undefined, onPart: (bundle: TeacherBundle) => void, loadPage: PageLoader = loadSubmissionPage): Promise<TeacherBundle> {
  const known = previous?.complete ? new Map(previous.rows.map(r => [r.id, r.at])) : null;
  const fresh: TeacherRow[] = [];
  let cursor: QueryDocumentSnapshot | undefined; let hasMore = true; let caughtUp = false; let read = 0;
  while (hasMore && !caughtUp && read < MAX_ROWS) {
    const page = await loadPage(cursor);
    page.rows.forEach(record => {
      const row = toTeacherRow(record);
      if (!row) return;
      if (known?.get(row.id) === row.at) caughtUp = true;
      fresh.push(row);
    });
    read += page.rows.length; cursor = page.cursor; hasMore = page.hasMore;
    if (hasMore && !caughtUp && read < MAX_ROWS) onPart({ rows: newestFirst([fresh, previous?.rows ?? []]), complete: false, truncated: false, loadedAt: Date.now() });
  }
  const rows = newestFirst(caughtUp ? [fresh, previous!.rows] : [fresh]);
  return { rows, complete: true, truncated: caughtUp ? previous!.truncated || rows.length >= MAX_ROWS : hasMore, loadedAt: Date.now() };
}

/** Hỏi từng bài xem cô đã chấm chưa, tối đa `parallel` bài một lúc. Lỗi thì dừng, không thử dồn. */
export async function checkReviews(ids: string[], onResult: (id: string, reviewed: boolean) => void, { parallel = 4, load = loadTeacherReview as (id: string) => Promise<unknown>, stopped = () => false } = {}): Promise<void> {
  let next = 0; let failure: unknown = null;
  const worker = async () => {
    while (next < ids.length && !failure && !stopped()) {
      const id = ids[next++];
      try { const review = await load(id); if (!stopped()) onResult(id, !!review); } catch (error) { failure = error ?? new Error('review'); }
    }
  };
  await Promise.all(Array.from({ length: Math.min(parallel, ids.length) }, worker));
  if (failure) throw failure;
}
