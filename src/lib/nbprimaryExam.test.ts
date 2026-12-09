import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { attemptKey, EXAM_COLLECTIONS, isAutoScored, isCorrectExamAnswer, isValidCollectionExamId, NBPRIMARY_EXAM_COUNTS, type ExamGrade, type ExamSummary, type Grade6Exam } from './grade6Exam';

const grades = ([3, 4, 5] as ExamGrade[]).filter(g => NBPRIMARY_EXAM_COUNTS[g]);
const load = (grade: ExamGrade) => {
  const root = resolve('public/data', EXAM_COLLECTIONS.nbprimary.folder(grade));
  const manifest: ExamSummary[] = JSON.parse(readFileSync(resolve(root, 'index.json'), 'utf8'));
  const exams: (Grade6Exam & { reviewed?: boolean })[] = manifest.map(e => JSON.parse(readFileSync(resolve(root, e.id + '.json'), 'utf8')));
  return { manifest, exams };
};
const text = (html = '') => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const local = (src: string) => existsSync(resolve('public', src.replace(/^\//, '')));

describe('CKI - Ninh Bình · Cấp 1 lessons', () => {
  it('covers grades 3 to 5', () => expect(grades).toEqual([3, 4, 5]));
  it.each(grades)('grade %i has every reviewed lesson, answer, explanation and local picture', grade => {
    const { manifest, exams } = load(grade);
    expect(exams.map(e => e.number)).toEqual(Array.from({ length: NBPRIMARY_EXAM_COUNTS[grade]! }, (_, i) => i + 1));
    for (const [i, exam] of exams.entries()) {
      expect(isValidCollectionExamId('nbprimary', grade, exam.id), exam.id).toBe(true);
      expect(exam.reviewed, exam.id).toBe(true);
      expect(exam.title).toBe(`Bài ${String(exam.number).padStart(2, '0')}`);
      expect(exam.audio).toEqual([]);
      const qs = exam.sections.flatMap(s => s.questions);
      expect(manifest[i].questionCount).toBe(qs.length);
      expect(qs.length, exam.id).toBeGreaterThanOrEqual(10);
      expect(new Set(qs.map(q => q.id)).size).toBe(qs.length);
      for (const q of qs) {
        const where = `${exam.id}/${q.id}`;
        expect(text(q.explanation).length, where).toBeGreaterThanOrEqual(40);
        expect(q.explanation, where).not.toMatch(/<(?:script|img|iframe|style|a)\b/i);
        if (q.unscored) expect(q.note, where).toBeTruthy();
        if (!isAutoScored(q)) continue;
        for (const a of q.answers) expect(isCorrectExamAnswer(q, a), where).toBe(true);
        if (q.options) for (const a of q.answers) expect(q.options, where).toContain(a);
      }
      for (const src of JSON.stringify(exam).match(/\/data\/[^"\\]+\.(?:png|jpe?g|gif)/g) ?? []) expect(local(src), src).toBe(true);
    }
  });
  it('shares the CKI - Ninh Bình route but keeps attempts per grade', () => {
    expect(EXAM_COLLECTIONS.nbprimary.segment).toBe(EXAM_COLLECTIONS.ninhbinh.segment);
    expect(attemptKey('nb-g3-01', 'practice')).toBe('coyen:grade3:v1:nb-g3-01:practice');
    expect(attemptKey('nb-g4-11', 'test')).toBe('coyen:grade4:v1:nb-g4-11:test');
    expect(isValidCollectionExamId('nbprimary', 4, 'nb-g4-11')).toBe(true);
    expect(isValidCollectionExamId('nbprimary', 4, 'nb-g4-12')).toBe(false);
    expect(isValidCollectionExamId('nbprimary', 3, 'nb-g4-01')).toBe(false);
    expect(isValidCollectionExamId('ninhbinh', 3, 'nb-g3-01')).toBe(false);
  });
});
