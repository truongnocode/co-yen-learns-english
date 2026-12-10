import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import type { SGKData } from '@/data/types';
import { buildPhonetics, spellingsOf, stressOf } from './phonetics';
import { sentencesOf, splitSentence } from './sentences';

const book = (grade: number) => JSON.parse(readFileSync(`public/data/sgk_eng${grade}_data.json`, 'utf8')) as SGKData;
const words = (grade: number) => Object.values(book(grade).units).flatMap(u => u.vocabulary);
const seeded = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const marked = (w: { en: string; mark?: [number, number] }) => w.en.toLowerCase().slice(...w.mark!);

describe('ngữ âm', () => {
  it('đọc đúng trọng âm từ phiên âm', () => {
    expect(stressOf('/ˈteɪbl/')).toEqual({ syllables: 2, stress: 1 });
    expect(stressOf('/bəˈnɑːnə/')).toEqual({ syllables: 3, stress: 2 });
    expect(stressOf('/ˌendʒɪˈnɪə/')).toEqual({ syllables: 3, stress: 3 });
    expect(stressOf('/skuːl/')).toEqual({ syllables: 1, stress: 1 });
  });

  it('chỉ nhận chỗ chữ và âm khớp chắc chắn', () => {
    expect(spellingsOf('bread', '/bred/')).toContainEqual({ pattern: 'v:ea', sound: 'e', mark: [2, 4] });
    expect(spellingsOf('mother', '/ˈmʌðə/')).toContainEqual({ pattern: 'th', sound: 'ð', mark: [2, 4] });
    expect(spellingsOf('dance', '/dɑːns/').some(s => s.pattern.startsWith('v:'))).toBe(false);
  });

  it.each([3, 4, 5, 6, 7, 8, 9])('lớp %i: mỗi câu có đúng một đáp án', grade => {
    for (let seed = 1; seed <= 40; seed++) {
      const questions = buildPhonetics(words(grade), 10, seeded(seed * 7919));
      expect(questions.length).toBeGreaterThanOrEqual(8);
      for (const q of questions) {
        expect(new Set(q.words.map(w => w.en)).size).toBe(4);
        const values = q.kind === 'stress'
          ? q.words.map(w => stressOf(w.ipa)!.stress)
          : q.words.map(w => spellingsOf(w.en, w.ipa).find(s => s.mark[0] === w.mark![0] && s.mark[1] === w.mark![1])!.sound);
        if (q.kind === 'stress') expect(new Set(q.words.map(w => stressOf(w.ipa)!.syllables)).size).toBe(1);
        else expect(new Set(q.words.map(marked)).size).toBe(1);
        const same = values.filter((_, i) => i !== q.answer);
        expect(new Set(same).size).toBe(1);
        expect(values[q.answer]).not.toBe(same[0]);
      }
    }
  });
});

describe('câu hoàn chỉnh từ sách', () => {
  it.each([3, 4, 5, 6, 7, 8, 9])('lớp %i: đủ câu, không câu nào cụt', grade => {
    const list = sentencesOf(book(grade));
    expect(list.length).toBeGreaterThanOrEqual(20);
    for (const text of list) {
      expect(text).toMatch(/^[A-Z].*[.?!]$/);
      expect(text).not.toMatch(/_/);
      const { words: parts, end } = splitSentence(text);
      expect(parts.length).toBeGreaterThanOrEqual(4);
      expect(parts.join(' ') + end).toBe(text);
    }
  });
});
