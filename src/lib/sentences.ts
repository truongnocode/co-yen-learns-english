import type { SGKData } from '@/data/types';

/**
 * Câu tiếng Anh trọn vẹn lấy từ bài tập trong sách: điền đáp án đúng vào chỗ trống.
 * Bỏ câu hỏi nghĩa, hội thoại, câu nhiều chỗ trống để không ra câu cụt.
 */
export function sentencesOf(data: SGKData, min = 4, max = 9): string[] {
  const out = new Set<string>();
  Object.values(data.units).forEach(unit => unit.exercises.forEach(({ q, opts, ans }) => {
    const blanks = q.match(/_{2,}/g);
    const answer = opts[ans];
    if (blanks?.length !== 1 || !answer || /\b(all|both|none) (are|of)\b/i.test(answer)) return;
    const text = q.replace(/_{2,}/, answer).replace(/’/g, "'").replace(/\s+/g, ' ').replace(/\s+([.,!?])/g, '$1').trim();
    if (/[^\x20-\x7e]/.test(text) || /["()/:;=]|(^|\s)['-]|'(\s|$)|\.\.|\d\./.test(text)) return;
    if (!/^[A-Z][^.?!]*[.?!]$/.test(text)) return;
    const count = text.split(' ').length;
    if (count >= min && count <= max) out.add(text);
  }));
  return [...out];
}

/** Tách câu thành các từ để xếp; dấu cuối câu để riêng. */
export function splitSentence(text: string): { words: string[]; end: string } {
  return { words: text.replace(/[.?!]$/, '').split(' '), end: text.slice(-1) };
}
