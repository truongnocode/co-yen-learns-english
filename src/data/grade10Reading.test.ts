import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

interface Item { title: string; passage?: string; questions: { q?: string; opts: string[]; ans: number; explain?: string }[] }
const data = JSON.parse(readFileSync('public/data/grade10_reading.json', 'utf8')) as { cloze: Item[]; comprehension: Item[] };

describe('phần đọc ôn vào 10', () => {
  it.each(data.cloze.map(c => [c.title, c] as const))('điền từ · %s: đủ bài đọc, mỗi câu một chỗ trống', (_, item) => {
    const blanks = [...(item.passage ?? '').matchAll(/\((\d+)\) _{6}/g)].map(m => Number(m[1]));
    expect(blanks).toEqual(item.questions.map((_q, i) => i + 1));
    item.questions.forEach((q, i) => expect(q.q).toContain(`(${i + 1}) ______`));
  });

  it.each(data.comprehension.map(c => [c.title, c] as const))('đọc hiểu · %s: đủ bài đọc, đoạn được hỏi có thật', (_, item) => {
    const paragraphs = (item.passage ?? '').split('\n\n');
    expect(paragraphs.length).toBeGreaterThan(1);
    item.questions.forEach(({ q }) => {
      const asked = q?.match(/word "([^"]+)"(?: in paragraph (\d+))?/);
      if (asked) expect((asked[2] ? paragraphs[Number(asked[2]) - 1] : item.passage)!).toContain(asked[1]);
    });
  });

  it('mỗi câu có đáp án và lời giải', () => {
    [...data.cloze, ...data.comprehension].flatMap(x => x.questions).forEach(q => {
      expect(q.opts).toHaveLength(4);
      expect(new Set(q.opts).size).toBe(4);
      expect(q.opts[q.ans]).toBeTruthy();
      expect(q.explain).toBeTruthy();
    });
  });
});
