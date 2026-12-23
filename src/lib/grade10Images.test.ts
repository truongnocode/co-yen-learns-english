import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { examSignature } from './grade10Attempt';
import type { Grade10Test } from '@/data/types';

const source = readFileSync('public/data/grade10_tests.json', 'utf8');
const papers = Object.entries(JSON.parse(source) as Record<string, Grade10Test>);

it('every picture of the grade 10 papers exists in a format browsers can show', () => {
  const pictures = source.match(/(?:data\/images|images\/signs)\/[^"\\]+/g) ?? [];
  expect(pictures.length).toBeGreaterThan(500);
  expect(pictures.filter(src => !/\.(png|jpe?g|gif|webp|svg)$/i.test(src) || !existsSync('public/' + src))).toEqual([]);
});

it('no sign is only a text that stands in for a picture', () => {
  const standsIn = (sign: string) => !sign.trim() || /^\s*[[(].*[\])]\s*$|\bimage\s*$/i.test(sign);
  expect(papers.flatMap(([id, paper]) => (paper.partB.signs ?? []).filter(q => standsIn(q.sign) && !q.image).map(q => `${id}: ${q.sign}`))).toEqual([]);
});

it('no paper keeps questions where the page does not look for them', () => {
  const known = ['cloze', 'signs', 'reading1', 'reading2', 'arrange_paragraph', 'arrange_words', 'fill_in', 'writing'];
  expect(papers.flatMap(([id, paper]) => [...Object.keys(paper.partB), ...Object.keys(paper.partC ?? {})].filter(key => !known.includes(key)).map(key => `${id}: ${key}`))).toEqual([]);
});

it('every key points at one of the options', () => {
  const questions = (paper: Grade10Test) => [paper.partA.questions, paper.partB.cloze?.questions, paper.partB.signs, paper.partB.reading1?.questions, paper.partB.reading2?.questions].flatMap(list => list ?? []);
  expect(papers.flatMap(([id, paper]) => questions(paper).filter(q => !q.opts[q.ans]).map(q => `${id}: ${q.q}`))).toEqual([]);
});

it('earlier signatures belong to one paper and differ from its own', () => {
  const former = papers.flatMap(([, paper]) => paper.formerSignatures ?? []);
  expect(new Set(former).size).toBe(former.length);
  expect(papers.filter(([, paper]) => paper.formerSignatures?.includes(examSignature(paper)))).toEqual([]);
});
