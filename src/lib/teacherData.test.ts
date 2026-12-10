import { describe, expect, it, vi } from 'vitest';
import type { SubmissionRecord } from './examSubmissions';
import { buildGroups, buildPupils, checkReviews, classKey, classLabel, DAY, examInfo, examName, groupSets, hardQuestions, isTestPupil, levelOf, loadTeacherRows, needsTeacher, paperStats, pupilKey, quietPupils, scoreCsv, scoreTable, skillOf, skillStats, startOfDay, todayCounts, toTeacherRow, trendText, underFive, type TeacherRow } from './teacherData';

vi.mock('./firebase', () => ({ db: {} }));

const NOW = new Date(2026, 11, 10, 15, 0).getTime();
let serial = 0;
const row = (over: Partial<TeacherRow> = {}): TeacherRow => ({
  id: `r${++serial}`, studentName: 'Lê Thử Một', className: '6C1', grade: 6, examId: 'nb-g6-07', examTitle: 'CKI Ninh Bình · Đề 07',
  mode: 'test', draft: false, at: NOW - 3_600_000, score: 7, correct: 28, total: 40, answered: 40, count: 40, writing: false, questions: [], ...over,
});
const q = (id: string, status: 'correct' | 'incorrect' | 'manual', answer = 'A', skill: TeacherRow['questions'][number]['skill'] = 'nghe') => ({ id, number: id, skill, status, answer });
const record = (over: Record<string, unknown> = {}) => ({
  id: `s${++serial}`, version: 1, uid: 'u', studentName: ' Lê  Thử Một ', className: '6C1', grade: 6, examId: 'nb-g6-07', examTitle: 'x', mode: 'test', state: 'submitted',
  startedAt: 1, finishedAt: NOW, receivedAt: { toMillis: () => NOW + 5 }, correct: 1, total: 2, manual: 1, score: 5, answered: 3,
  questions: [{ id: 'q1', number: '1', section: 'PART A. LISTENING', prompt: 'p', context: 'rất dài', options: [], answer: 'A', expected: ['A'], status: 'correct' }, { id: 'q2', number: '2', section: 'Writing', prompt: 'p', context: '', options: [], answer: ' My friend ', expected: [], status: 'manual' }],
  ...over,
}) as unknown as SubmissionRecord;

describe('dòng rút gọn', () => {
  it('bỏ phần nặng, lấy giờ máy chủ, nhận ra bài có phần viết', () => {
    const slim = toTeacherRow(record())!;
    expect(slim).toMatchObject({ studentName: 'Lê Thử Một', at: NOW + 5, writing: true, draft: false, count: 2 });
    expect(JSON.stringify(slim)).not.toContain('rất dài');
    expect(slim.questions[0]).toEqual({ id: 'q1', number: '1', skill: 'nghe', status: 'correct', answer: 'A' });
  });
  it('bài viết để trống thì không cần cô chấm', () => {
    const questions = [{ id: 'q2', number: '2', section: 'Writing', prompt: 'p', context: '', options: [], answer: '   ', expected: [], status: 'manual' }];
    expect(needsTeacher(toTeacherRow(record({ questions }))!)).toBe(false);
    expect(needsTeacher(toTeacherRow(record())!)).toBe(true);
    expect(needsTeacher(toTeacherRow(record({ state: 'in_progress' }))!)).toBe(false);
    expect(needsTeacher(toTeacherRow(record({ mode: 'practice' }))!)).toBe(false);
    expect(needsTeacher(toTeacherRow(record({ mode: 'practice' }))!, true)).toBe(true);
  });
  it('bỏ bài gửi thử và chịu được dữ liệu hỏng', () => {
    expect(isTestPupil('KIỂM THỬ QUYỀN CODEX')).toBe(true);
    expect(isTestPupil('Codex')).toBe(true);
    expect(isTestPupil('Kiểm')).toBe(false);
    expect(toTeacherRow(record({ studentName: 'Kiểm thử' }))).toBeNull();
    expect(toTeacherRow(record({ studentName: 5 }))).toBeNull();
    expect(toTeacherRow(record({ score: 'x', className: null, receivedAt: null }))).toMatchObject({ score: 0, className: '', at: NOW });
  });
});

describe('học sinh và lớp', () => {
  it('gộp các cách gõ khác nhau của cùng một bạn, cùng một lớp', () => {
    for (const value of ['9C1', '9c1 ', 'Lớp 9c1', '9 C1', 'nhóm lớp 9C1', '9c1 nhóm cô Yến', '̣̣9c1']) expect(classKey(value)).toBe('9c1');
    expect(classKey('9/2')).toBe(classKey('9.2'));
    expect(classKey('Nhóm cô Yến')).toBe(classKey('nhóm  cô yến'));
    expect(classKey('')).toBe('chua-ghi');
    expect(pupilKey({ studentName: ' LÊ thử  MỘT', className: 'Lớp 9C1' })).toBe(pupilKey({ studentName: 'Le Thu Mot', className: '9c1' }));
    expect(pupilKey({ studentName: 'Đỗ Đen', className: '9c1' })).toBe('do-den~9c1');
  });
  it('tên lớp hiện ra gọn', () => {
    expect(classLabel('9c1', 9)).toBe('Lớp 9C1');
    expect(classLabel('lớp 9/2', 9)).toBe('Lớp 9/2');
    expect(classLabel('nhóm cô Yến', 7)).toBe('Nhóm cô Yến · khối 7');
    expect(classLabel('8A', 9)).toBe('Lớp 8A · khối 9');
  });
  it('chọn bản tên có dấu, bài mới nhất đứng đầu, xếp theo tên gọi', () => {
    const pupils = buildPupils([row({ id: 'old', studentName: 'le thu mot', at: NOW - 5 * DAY }), row({ id: 'new' }), row({ studentName: 'Bùi Thử Anh' }), row({ studentName: 'trần thử ba', className: '7A', grade: 7 })]);
    expect(pupils.map(p => p.name)).toEqual(['Bùi Thử Anh', 'Trần Thử Ba', 'Lê Thử Một']);
    expect(pupils[2].rows.map(r => r.id)).toEqual(['new', 'old']);
    expect(buildGroups(pupils).map(g => [g.label, g.pupils.length])).toEqual([['Lớp 6C1', 2], ['Lớp 7A', 1]]);
  });
});

describe('số liệu hôm nay', () => {
  it('đếm bài nộp hôm nay và 7 ngày, không đếm bài làm dở', () => {
    const rows = [row(), row({ draft: true }), row({ at: startOfDay(NOW) - 1 }), row({ at: startOfDay(NOW) - 6 * DAY }), row({ at: startOfDay(NOW) - 6 * DAY - 1 })];
    expect(todayCounts(rows, NOW)).toEqual({ today: 1, week: 3 });
  });
  it('bạn dưới 5 điểm tính theo bài gần nhất, đúng 5 điểm thì không', () => {
    const pupils = buildPupils([row({ score: 9, at: NOW - 2 * DAY }), row({ score: 4.9 }), row({ studentName: 'Hai', score: 5 }), row({ studentName: 'Ba', score: 2, at: NOW - 20 * DAY }), row({ studentName: 'Tư', score: 3, mode: 'practice' })]);
    expect(underFive(pupils, 'test', NOW).map(x => x.pupil.name)).toEqual(['Lê Thử Một']);
    expect(underFive(pupils, 'all', NOW).map(x => x.pupil.name).sort()).toEqual(['Lê Thử Một', 'Tư']);
  });
  it('bạn vắng 7 ngày', () => {
    const pupils = buildPupils([row(), row({ studentName: 'Hai', at: NOW - 8 * DAY })]);
    expect(quietPupils(pupils, NOW).map(p => p.name)).toEqual(['Hai']);
  });
  it('câu hay sai: ít nhất 3 bạn, mỗi bạn tính lượt mới nhất', () => {
    const make = (name: string, status: 'correct' | 'incorrect', answer: string, at = NOW - 1000) => row({ studentName: name, at, questions: [q('q27', status, answer), q('viet', 'manual', 'bài')] });
    const rows = [make('A', 'incorrect', 'B'), make('A', 'correct', 'A', NOW - DAY), make('B', 'incorrect', 'B'), make('C', 'correct', 'A')];
    const hard = hardQuestions(rows, 'test', NOW);
    expect(hard).toHaveLength(1);
    expect(hard[0]).toMatchObject({ number: 'q27', correct: 1, total: 3, wrong: [['B', 2]] });
    expect(hardQuestions(rows.slice(0, 3), 'test', NOW)).toEqual([]);
    expect(hardQuestions(rows.map(r => ({ ...r, at: NOW - 15 * DAY })), 'test', NOW)).toEqual([]);
  });
});

describe('kỹ năng', () => {
  it('đoán theo tên phần trong đề', () => {
    const cases: [string, ReturnType<typeof skillOf>][] = [
      ['PART A. LISTENING (2.5 points)', 'nghe'], ['II. You will hear five short conversations twice.', 'nghe'], ['II. Read the following passage and circle the letter A, B, C or D', 'doc'],
      ['III. Rewrite the sentences so that it has the same meaning as the first one.', 'viet'], ['Part C: Viết', 'viet'], ['I. Choose the best answer A, B, C or D to complete the sentences', 'nguphap'],
      ['I. Choose the word whose underlined part is pronounced differently', 'phatam'], ['Part B: Đọc hiểu · A robot', 'doc'], ['Part A: Ngữ pháp & Từ vựng', 'nguphap'], ['PART E – SPEAKING', 'noi'], ['Phần 2', null], ['', null],
    ];
    cases.forEach(([section, skill]) => expect([section, skillOf(section)]).toEqual([section, skill]));
  });
  it('tỉ lệ đúng, bỏ kỹ năng có quá ít câu', () => {
    const rows = [row({ questions: [...Array.from({ length: 6 }, (_, i) => q(`n${i}`, i < 2 ? 'correct' : 'incorrect')), q('v', 'correct', 'x', 'viet'), q('?', 'correct', 'x', null)] })];
    expect(skillStats(rows, 'test')).toEqual([{ skill: 'nghe', correct: 2, total: 6, percent: 33 }]);
  });
});

describe('đề và bảng điểm', () => {
  it('nhận ra tập đề, đường dẫn và tên ngắn', () => {
    expect(examInfo(6, 'nb-g6-07')).toMatchObject({ set: 'ninhbinh', name: 'Đề 07', short: 'Đ07', path: '/grade/6/cki-ninh-binh/nb-g6-07' });
    expect(examInfo(4, 'nb-g4-03')).toMatchObject({ set: 'nbprimary', name: 'Bài 03', short: 'B03', path: '/grade/4/cki-ninh-binh/nb-g4-03' });
    expect(examInfo(6, 'vedec-2026-01')).toMatchObject({ set: 'midterm', path: '/grade/6/tests/vedec-2026-01' });
    expect(examInfo(10, 'test12', 'Practice Test 12')).toMatchObject({ set: 'grade10', name: 'Practice Test 12', short: 'Đ12', path: null });
    expect(examInfo(6, 'nb-g6-99')).toMatchObject({ set: 'khac', path: null });
    expect(examName(row())).toBe('Đề 07 · CKI Ninh Bình');
  });
  it('mỗi ô là điểm cao nhất; làm dở chỉ hiện khi chưa nộp', () => {
    const pupils = buildPupils([row({ score: 4 }), row({ id: 'best', score: 8 }), row({ draft: true, score: 1 }), row({ examId: 'nb-g6-02', draft: true }), row({ examId: 'nb-g6-01', mode: 'practice', score: 10 }), row({ studentName: 'Hai', score: 6 }), row({ examId: 'vedec-2026-01', score: 9, at: NOW - 9 * DAY })]);
    const table = scoreTable(pupils, 'ninhbinh', 'test');
    expect(table.columns.map(c => [c.info.short, c.average, c.count])).toEqual([['Đ02', null, 0], ['Đ07', 7, 2]]);
    const mot = table.lines.find(l => l.pupil.name === 'Lê Thử Một')!;
    expect(mot.cells).toMatchObject([{ draft: true, score: null }, { score: 8, resultId: 'best' }]);
    expect(mot.average).toBe(8);
    expect(scoreTable(pupils, 'ninhbinh', 'all').columns.map(c => c.info.short)).toEqual(['Đ01', 'Đ02', 'Đ07']);
    expect(groupSets(pupils).map(s => s.id)).toEqual(['ninhbinh', 'midterm']);
  });
  it('tệp Excel: có BOM, đúng dấu phẩy, không chạy công thức trong tên', () => {
    const table = scoreTable(buildPupils([row({ studentName: '=HYPERLINK("x")', score: 8.5 })]), 'ninhbinh', 'test');
    const csv = scoreCsv(table, ',');
    expect(csv.startsWith('﻿Học sinh;Lớp;Đề 07;Trung bình\r\n')).toBe(true);
    expect(csv).toContain('"\'=HYPERLINK(""x"")";6C1;8,5;8,5');
    expect(scoreCsv(table, '.')).toContain(',6C1,8.5,8.5');
  });
  it('phân bố điểm theo đề', () => {
    const stat = paperStats([row({ score: 10 }), row({ score: 3 }), row({ studentName: 'Hai', score: 0 }), row({ studentName: 'Ba', score: 7.5 })], 'test').get('6|nb-g6-07')!;
    expect(stat).toMatchObject({ pupils: 3, histogram: [1, 0, 0, 0, 0, 0, 0, 1, 0, 1] });
    expect(stat.average).toBeCloseTo(17.5 / 3);
  });
  it('mức điểm và đà điểm', () => {
    expect([8, 7.9, 6.5, 6.4, 5, 4.9, 0, null].map(levelOf)).toEqual(['lv-a', 'lv-b', 'lv-b', 'lv-c', 'lv-c', 'lv-d', 'lv-d', 'lv-0']);
    expect(trendText([7, 6, 5])).toBe('giảm 2 bài liền');
    expect(trendText([5, 6, 7, 8])).toBe('tăng 3 bài liền');
    expect(trendText([5, 6])).toBe('');
  });
});

describe('đọc dữ liệu', () => {
  const pages = (counts: number[], prefix = 'p') => {
    let n = 0;
    const list = counts.map(count => Array.from({ length: count }, () => { n += 1; return record({ id: `${prefix}${n}`, receivedAt: { toMillis: () => NOW - n } }); }));
    // Giờ của từng bài phải cố định, không theo biến n về sau.
    list.flat().forEach((r, i) => { (r as unknown as { receivedAt: unknown }).receivedAt = { toMillis: () => NOW - i }; });
    let call = 0;
    return vi.fn(async () => { const rows = list[call]; call += 1; return { rows, cursor: {} as never, hasMore: call < list.length }; });
  };
  it('tải hết các trang, báo từng phần', async () => {
    const parts: number[] = [];
    const load = pages([100, 100, 30]);
    const bundle = await loadTeacherRows(null, part => parts.push(part.rows.length), load);
    expect(parts).toEqual([100, 200]);
    expect(bundle).toMatchObject({ complete: true, truncated: false });
    expect(bundle.rows).toHaveLength(230);
    expect(load).toHaveBeenCalledTimes(3);
  });
  it('dừng ở 1.000 bài và nói rõ là chưa hết', async () => {
    const load = pages(Array(12).fill(100));
    const bundle = await loadTeacherRows(null, () => undefined, load);
    expect(load).toHaveBeenCalledTimes(10);
    expect(bundle.truncated).toBe(true);
    expect(bundle.rows).toHaveLength(1000);
  });
  it('lần sau chỉ tải phần mới', async () => {
    const before = await loadTeacherRows(null, () => undefined, pages([100, 100, 100]));
    const fresh = record({ id: 'moi', receivedAt: { toMillis: () => NOW + 99 } });
    const changed = record({ id: 'p150', score: 9, receivedAt: { toMillis: () => NOW + 98 } });
    const first = { rows: [fresh, changed, ...(await pages([98])()).rows], cursor: {} as never, hasMore: true };
    const load = vi.fn(async () => first);
    const after = await loadTeacherRows(before, () => undefined, load);
    expect(load).toHaveBeenCalledTimes(1);
    expect(after.rows).toHaveLength(301);
    expect(after.rows.slice(0, 2).map(r => r.id)).toEqual(['moi', 'p150']);
    expect(after.rows.find(r => r.id === 'p150')!.score).toBe(9);
  });
  it('bản trước tải dở thì tải lại cho đủ', async () => {
    const load = pages([100, 50]);
    const bundle = await loadTeacherRows({ rows: [toTeacherRow(record({ id: 'p1', receivedAt: { toMillis: () => NOW } }))!], complete: false, truncated: false, loadedAt: 1 }, () => undefined, load);
    expect(load).toHaveBeenCalledTimes(2);
    expect(bundle.rows).toHaveLength(150);
  });
  it('hỏi lời chấm tối đa 4 bài một lúc, lỗi thì dừng', async () => {
    let now = 0; let peak = 0; const found: string[] = [];
    const load = async (id: string) => { now += 1; peak = Math.max(peak, now); await new Promise(r => setTimeout(r, 1)); now -= 1; return id === 'b' ? { comment: '' } : null; };
    await checkReviews(['a', 'b', 'c', 'd', 'e', 'f', 'g'], (id, done) => found.push(`${id}${done ? '+' : '-'}`), { load });
    expect(peak).toBe(4);
    expect(found.sort()).toEqual(['a-', 'b+', 'c-', 'd-', 'e-', 'f-', 'g-']);
    const broken = vi.fn(async () => { throw new Error('quota'); });
    await expect(checkReviews(Array.from({ length: 50 }, (_, i) => `x${i}`), () => undefined, { load: broken })).rejects.toThrow('quota');
    expect(broken.mock.calls.length).toBeLessThanOrEqual(4);
  });
});
