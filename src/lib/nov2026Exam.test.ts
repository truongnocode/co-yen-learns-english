import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { attemptKey, EXAM_COLLECTIONS, isAutoScored, isCorrectExamAnswer, isValidCollectionExamId, NOV2026_EXAM_COUNTS, type ExamGrade, type ExamSummary, type Grade6Exam } from './grade6Exam';

const grades = [6, 7, 8, 9] as ExamGrade[];
const load = (grade: ExamGrade) => {
  const root = resolve('public/data', EXAM_COLLECTIONS.nov2026.folder(grade));
  const manifest: ExamSummary[] = JSON.parse(readFileSync(resolve(root, 'index.json'), 'utf8'));
  const exams: (Grade6Exam & { reviewed?: boolean })[] = manifest.map(e => JSON.parse(readFileSync(resolve(root, e.id + '.json'), 'utf8')));
  return { manifest, exams };
};
const text = (html = '') => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const local = (src: string) => existsSync(resolve('public', src.replace(/^\//, '')));

describe('November 2026 end-of-term papers', () => {
  it.each(grades)('grade %i has every reviewed paper, answer, explanation and local media', grade => {
    const { manifest, exams } = load(grade);
    expect(exams.map(e => e.number)).toEqual(Array.from({ length: NOV2026_EXAM_COUNTS[grade]! }, (_, i) => i + 1));
    for (const [i, exam] of exams.entries()) {
      expect(isValidCollectionExamId('nov2026', grade, exam.id), exam.id).toBe(true);
      expect(exam.reviewed, exam.id).toBe(true);
      expect(exam.subtitle).toContain(`Tiếng Anh ${grade}`);
      expect(exam.subtitle).toContain('Đề tháng 11/2026');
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
        // The reference answer must score as correct with the app's own matcher.
        expect(isCorrectExamAnswer(q, q.answers[0]), where).toBe(true);
        if (q.options) for (const a of q.answers) expect(q.options, where).toContain(a);
      }
      for (const src of JSON.stringify(exam).match(/\/data\/[^"\\]+\.(?:png|jpe?g|gif|emf|wmf|mp3)/g) ?? []) expect(local(src), src).toBe(true);
      const listening = exam.sections.filter(s => s.part === 'LISTENING' && s.questions.length).map(s => s.id);
      for (const track of exam.audio) {
        expect(track.src).toContain(`/grade${grade}-ck1-2026/audio/`);
        expect(track.duration).toBeGreaterThan(10);
        expect(text(track.transcript).length, track.src).toBeGreaterThan(80);
        for (const id of track.sectionIds ?? []) expect(listening, track.src).toContain(id);
      }
      if (exam.audio.length) expect(listening.filter(id => !exam.audio.some(t => t.sectionIds?.includes(id))), exam.id).toEqual([]);
    }
  });
  it('keeps attempts separate from the midterm papers and rejects ids outside the collection', () => {
    expect(attemptKey('ck1-g9-2026-01', 'test')).toBe('coyen:grade9:v1:ck1-g9-2026-01:test');
    expect(attemptKey('ck1-g6-2026-01', 'practice')).not.toBe(attemptKey('vedec-2026-01', 'practice'));
    expect(isValidCollectionExamId('nov2026', 6, 'ck1-g6-2026-14')).toBe(true);
    expect(isValidCollectionExamId('nov2026', 6, 'ck1-g6-2026-15')).toBe(false);
    expect(isValidCollectionExamId('nov2026', 8, 'ck1-g6-2026-01')).toBe(false);
    expect(isValidCollectionExamId('midterm', 8, 'ck1-g8-2026-01')).toBe(false);
    expect(isValidCollectionExamId('nov2026', 7, 'ck1-g7-2026-13')).toBe(true);
    expect(isValidCollectionExamId('nov2026', 7, 'ck1-g7-2026-14')).toBe(false);
  });
});
