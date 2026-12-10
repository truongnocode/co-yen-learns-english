import { compactExamInstruction } from '@/lib/compactExamContent';
import { isAutoScored, isCorrectExamAnswer, type ExamAttempt, type ExamMode, type ExamQuestion, type ExamSection, type Grade6Exam } from '@/lib/grade6Exam';

/** Một câu trong lượt làm «mỗi màn một câu». */
export interface FlowItem {
  question: ExamQuestion;
  section: ExamSection;
  /** Thứ tự trong cả đề, từ 1 (số in trong đề có thể lặp lại giữa các mục). */
  no: number;
  part: number;
}
export interface FlowPart { key: string; label: string; items: FlowItem[] }

const PART_LABEL: Record<string, string> = { LISTENING: 'Nghe', READING: 'Đọc', WRITING: 'Viết', SPEAKING: 'Nói' };
export const partLabel = (part: string) => PART_LABEL[part] ?? 'Ngôn ngữ';

export function buildFlow(exam: Grade6Exam): { items: FlowItem[]; parts: FlowPart[] } {
  const items: FlowItem[] = [];
  const parts: FlowPart[] = [];
  for (const section of exam.sections) {
    if (!section.questions.length) continue;
    const label = partLabel(section.part);
    let part = parts.findIndex(p => p.label === label);
    if (part < 0) { parts.push({ key: section.part, label, items: [] }); part = parts.length - 1; }
    for (const question of section.questions) {
      const item = { question, section, no: items.length + 1, part };
      items.push(item); parts[part].items.push(item);
    }
  }
  return { items, parts };
}

const roman = /^\s*[IVX]+\s*[.:)]/;
/**
 * Mục chỉ có tiêu đề + bài đọc, câu hỏi nằm ở các mục con kế tiếp («II. Read the passage…» rồi «A.», «B.»):
 * trả về mục cha cần hiện kèm cho mục con.
 */
export function parentIntro(exam: Grade6Exam, section: ExamSection): ExamSection | null {
  let parent: ExamSection | null = null;
  for (const current of exam.sections) {
    if (!current.questions.length) parent = current.introHtml ? current : null;
    else if (parent && (current.part !== parent.part || (roman.test(parent.title) && roman.test(current.title)))) parent = null;
    if (current.id === section.id) return current.questions.length ? parent : null;
  }
  return null;
}

/** File nghe của một mục: theo sectionIds, hoặc theo thứ tự các mục nghe. */
export function trackFor(exam: Grade6Exam, section: ExamSection) {
  const listening = exam.sections.filter(s => s.part === 'LISTENING' && s.questions.length);
  const index = listening.findIndex(s => s.id === section.id);
  return exam.audio.find(a => a.sectionIds?.includes(section.id)) ?? (index >= 0 && !exam.audio.some(a => a.sectionIds) ? exam.audio[exam.audio.length === 1 ? 0 : index] : undefined);
}
/** Lời bài nghe chỉ mở khi mọi câu dùng bài nghe đó đã xong. */
export const transcriptOpen = (exam: Grade6Exam, section: ExamSection, track: Grade6Exam['audio'][number], attempt: ExamAttempt, mode: ExamMode) =>
  !!track.transcript && (track.sectionIds ?? [section.id]).every(id => exam.sections.find(s => s.id === id)?.questions.every(q => attempt.submitted || (mode === 'practice' && (attempt.checked.includes(q.id) || !isAutoScored(q)))));

export type ItemState = 'right' | 'wrong' | 'wait';
export const itemState = (question: ExamQuestion, attempt: ExamAttempt): ItemState => !isAutoScored(question) ? 'wait' : isCorrectExamAnswer(question, attempt.answers[question.id] ?? '') ? 'right' : 'wrong';

/** Bỏ nhãn «A.» ở đầu phương án vì chữ A đã nằm trong quả châu. Chỉ đụng chữ, giữ nguyên gạch chân, in đậm. */
export function stripChoiceLabel(html: string, label: string) {
  const root = document.createElement('div');
  root.innerHTML = html;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  const prefix = nodes.map(n => n.data).join('').match(new RegExp(`^\\s*${label}\\s*[.)]\\s*`));
  if (!prefix) return html;
  let left = prefix[0].length;
  for (const node of nodes) {
    if (!left) break;
    const cut = Math.min(left, node.length);
    node.data = node.data.slice(cut); left -= cut;
  }
  return root.innerHTML;
}
/** Độ dài phần chữ của HTML đề. */
export function textLength(html: string) {
  const root = document.createElement('div');
  root.innerHTML = html;
  return (root.textContent ?? '').replace(/\s+/g, ' ').trim().length;
}

export interface SectionIntro {
  /** Câu lệnh của mục, hiện nhỏ phía trên câu hỏi. */
  lead: string;
  /** Bài đọc / bảng / tranh dài: đứng cạnh câu hỏi trên màn rộng. */
  passages: { title?: string; html: string }[];
  /** Gợi ý ngắn, hiện ngay dưới câu lệnh. */
  notes: string[];
  /** Hướng dẫn chung của phần nghe, gấp lại. */
  guide?: string;
}
/** Ví dụ mẫu có hình («Example: … → book»): chỉ cần hiện nhỏ, không chiếm chỗ như bài đọc. */
export const isExample = (html: string) => textLength(html) < 120 && /^\s*(example|ví dụ)/i.test(html.replace(/<[^>]*>/g, ' '));
const pictured = (html: string) => /<img|<table/.test(html);
const isPassage = (html: string) => !isExample(html) && (pictured(html) || textLength(html) > 200);

export function sectionIntro(exam: Grade6Exam, section: ExamSection, withParent = true): SectionIntro {
  const parent = withParent ? parentIntro(exam, section) : null;
  const title = compactExamInstruction(section.title);
  const intro: SectionIntro = { lead: title, passages: [], notes: [] };
  if (title.length > 320) { intro.lead = ''; intro.passages.push({ html: '', title }); }
  if (parent) {
    if (parent.part === 'LISTENING' && !pictured(parent.introHtml)) intro.guide = parent.introHtml;
    else if (isPassage(parent.introHtml)) intro.passages.push({ title: compactExamInstruction(parent.title), html: parent.introHtml });
    else intro.notes.push(parent.introHtml);
  }
  if (section.introHtml) { if (isPassage(section.introHtml)) intro.passages.push({ html: section.introHtml }); else intro.notes.push(section.introHtml); }
  return intro;
}
