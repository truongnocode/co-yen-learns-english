import { describe, expect, it } from 'vitest';
import { buildTrail, gradeCollections, nextExams, nightsToChristmas } from './trail';
import { examRef, localAttempts, type LocalAttempt } from './examHistory';

const units = [{ id: '1', title: 'My new school' }, { id: '2', title: 'My house' }];
const attempt = (id: string, over: Partial<LocalAttempt> = {}): LocalAttempt => ({ ref: examRef(id)!, mode: 'test', answered: 5, submitted: false, at: 10, ...over });
const base = { grade: 6, units, doneUnits: new Set<string>(), dueWords: 0, attempts: [] as LocalAttempt[] };

describe('exam references', () => {
  it('maps paper ids to their route and rejects unknown ones', () => {
    expect(examRef('nb-g6-07')).toMatchObject({ collection: 'ninhbinh', grade: 6, number: 7, to: '/grade/6/cki-ninh-binh/nb-g6-07' });
    expect(examRef('nb-g3-02')).toMatchObject({ collection: 'nbprimary', grade: 3 });
    expect(examRef('vedec-2026-01')).toMatchObject({ collection: 'midterm', grade: 6 });
    expect(examRef('nb-g6-99')).toBeNull();
  });
  it('reads attempts saved on this device, newest copy per paper and mode', () => {
    const data: Record<string, string> = {
      'coyen:grade6:v1:nb-g6-01:test': JSON.stringify({ answers: { a: 'x' }, submitted: false, startedAt: 1, revision: 2 }),
      'coyen:grade6:v1:nb-g6-01:test:student:abc': JSON.stringify({ answers: { a: 'x', b: ' ' }, submitted: true, startedAt: 1, revision: 9 }),
      'coyen:grade6:v1:nb-g6-02:practice': '{broken', other: '1',
    };
    const keys = Object.keys(data);
    const rows = localAttempts({ length: keys.length, key: i => keys[i], getItem: k => data[k] });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ answered: 1, submitted: true, at: 9 });
  });
});
describe('trail', () => {
  it('gives a new pupil the first unit as the current stop', () => {
    const stops = buildTrail(base);
    expect(stops[0]).toMatchObject({ state: 'now', key: 'vocab', to: '/grade/6/vocab/1' });
    expect(stops.filter(s => s.state === 'now')).toHaveLength(1);
    expect(stops.some(s => s.state === 'done')).toBe(false);
  });
  it('puts an unfinished paper first and moves on to the next unit and paper', () => {
    const stops = buildTrail({ ...base, doneUnits: new Set(['1']), dueWords: 30, attempts: [attempt('nb-g6-02'), attempt('nb-g6-01', { submitted: true })] });
    expect(stops.find(s => s.state === 'now')).toMatchObject({ title: 'Làm tiếp Đề 02', to: '/grade/6/cki-ninh-binh/nb-g6-02?mode=test' });
    expect(stops.filter(s => s.state === 'done').map(s => s.title)).toEqual(['Unit 1', 'Đề 01']);
    expect(stops.find(s => s.key === 'srs')?.title).toBe('Ôn 20 từ sắp quên');
    expect(stops.find(s => s.key === 'vocab')?.to).toBe('/grade/6/vocab/2');
    expect(stops.find(s => s.key === 'exam-1')?.title).toBe('Đề 03');
  });
  it('ignores papers of other grades and works for grade 10 and primary', () => {
    expect(buildTrail({ ...base, attempts: [attempt('nb-g7-01')] }).some(s => s.key === 'draft')).toBe(false);
    expect(buildTrail({ ...base, grade: 10, units: [] })[0].to).toBe('/grade/10/tests');
    expect(nextExams(3, [], 1)[0]).toMatchObject({ name: 'Bài 01', to: '/grade/3/cki-ninh-binh/nb-g3-01' });
    expect(gradeCollections(6)).toEqual(['ninhbinh', 'nov2026', 'midterm']);
  });
  it('counts nights until Christmas only before 25 December', () => {
    expect(nightsToChristmas(new Date(2026, 11, 10))).toBe(15);
    expect(nightsToChristmas(new Date(2026, 11, 25))).toBeNull();
    expect(nightsToChristmas(new Date(2026, 10, 10))).toBeNull();
  });
});
