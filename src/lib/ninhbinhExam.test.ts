import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { attemptKey, EXAM_COLLECTIONS, isAutoScored, isCorrectExamAnswer, isValidCollectionExamId, NINHBINH_EXAM_COUNTS, type ExamGrade, type ExamSummary, type Grade6Exam } from './grade6Exam';

const grades = ([6, 7, 8, 9] as ExamGrade[]).filter(g => NINHBINH_EXAM_COUNTS[g]);
const load = (grade: ExamGrade) => {
  const root = resolve('public/data', EXAM_COLLECTIONS.ninhbinh.folder(grade));
  const manifest: ExamSummary[] = JSON.parse(readFileSync(resolve(root, 'index.json'), 'utf8'));
  const exams: (Grade6Exam & { reviewed?: boolean })[] = manifest.map(e => JSON.parse(readFileSync(resolve(root, e.id + '.json'), 'utf8')));
  return { manifest, exams };
};
const text = (html = '') => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const local = (src: string) => existsSync(resolve('public', src.replace(/^\//, '')));

describe('CKI - Ninh Bình papers', () => {
  it('covers grades 6 to 9', () => expect(grades).toEqual([6, 7, 8, 9]));
  it.each(grades)('grade %i has every reviewed paper, answer, explanation and local media', grade => {
    const { manifest, exams } = load(grade);
    expect(exams.map(e => e.number)).toEqual(Array.from({ length: NINHBINH_EXAM_COUNTS[grade]! }, (_, i) => i + 1));
    for (const [i, exam] of exams.entries()) {
      expect(isValidCollectionExamId('ninhbinh', grade, exam.id), exam.id).toBe(true);
      expect(exam.reviewed, exam.id).toBe(true);
      expect(exam.subtitle).toContain(`Tiếng Anh ${grade}`);
      expect(exam.subtitle).toContain('CKI - Ninh Bình');
      const qs = exam.sections.flatMap(s => s.questions);
      expect(manifest[i].questionCount).toBe(qs.length);
      expect(manifest[i].audioCount).toBe(exam.audio.length);
      expect(qs.length, exam.id).toBeGreaterThanOrEqual(20);
      expect(new Set(qs.map(q => q.id)).size).toBe(qs.length);
      for (const q of qs) {
        const where = `${exam.id}/${q.id}`;
        expect(text(q.explanation).length, where).toBeGreaterThanOrEqual(40);
        expect(q.explanation, where).not.toMatch(/<(?:script|img|iframe|style|a)\b/i);
        if (q.unscored) expect(q.note, where).toBeTruthy();
        if (!isAutoScored(q)) continue;
        expect(isCorrectExamAnswer(q, q.answers[0]), where).toBe(true);
        if (q.options) for (const a of q.answers) expect(q.options, where).toContain(a);
      }
      for (const src of JSON.stringify(exam).match(/\/data\/[^"\\]+\.(?:png|jpe?g|gif|emf|wmf|mp3)/g) ?? []) expect(local(src), src).toBe(true);
      const listening = exam.sections.filter(s => s.part === 'LISTENING' && s.questions.some(q => !q.unscored)).map(s => s.id);
      for (const track of exam.audio) {
        expect(track.src).toContain(`/grade${grade}-cki-ninhbinh/audio/`);
        expect(track.duration).toBeGreaterThan(10);
        expect(text(track.transcript).length, track.src).toBeGreaterThan(80);
        for (const id of track.sectionIds ?? []) expect(listening, track.src).toContain(id);
      }
      if (exam.audio.length) expect(listening.filter(id => !exam.audio.some(t => t.sectionIds?.includes(id))), exam.id).toEqual([]);
    }
  });
  it('keeps attempts separate from other collections and rejects ids outside the collection', () => {
    expect(attemptKey('nb-g7-01', 'test')).toBe('coyen:grade7:v1:nb-g7-01:test');
    expect(attemptKey('nb-g6-01', 'practice')).not.toBe(attemptKey('ck1-g6-2026-01', 'practice'));
    expect(isValidCollectionExamId('ninhbinh', 6, 'nb-g6-01')).toBe(true);
    expect(isValidCollectionExamId('ninhbinh', 6, `nb-g6-${String(NINHBINH_EXAM_COUNTS[6]! + 1).padStart(2, '0')}`)).toBe(false);
    expect(isValidCollectionExamId('ninhbinh', 8, 'nb-g6-01')).toBe(false);
    expect(isValidCollectionExamId('nov2026', 6, 'nb-g6-01')).toBe(false);
  });
});
