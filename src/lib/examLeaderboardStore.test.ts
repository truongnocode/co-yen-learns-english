import { beforeEach, describe, expect, it, vi } from 'vitest';
import { hideResult, loadExamLeaderboard, showResult } from './examLeaderboardStore';
const mock = vi.hoisted(() => ({ getDocs: vi.fn(), get: vi.fn(), set: vi.fn(), remove: vi.fn() }));
vi.mock('./firebase', () => ({ db: {} }));
vi.mock('firebase/firestore', () => ({
  doc: (_db: unknown, ...path: string[]) => path.join('/'), getDoc: vi.fn(), serverTimestamp: () => 'SERVER_TIME',
  runTransaction: (_db: unknown, action: (transaction: unknown) => unknown) => action({ get: mock.get, set: mock.set, delete: mock.remove }),
  collection: vi.fn(), getDocsFromServer: mock.getDocs, limit: vi.fn(), query: vi.fn(), startAfter: vi.fn(), where: vi.fn(),
}));
describe('public ranking pagination', () => {
  it('loads older pages before computing ranks and discards unexpected private fields', async () => {
    const data = { version: 1, studentName: 'An', className: '6A', grade: 6, examId: 'p1', examTitle: 'Đề 1', mode: 'test', score: 8, finishedAt: 1 };
    mock.getDocs.mockResolvedValueOnce({ size: 500, docs: Array.from({ length: 500 }, (_, i) => ({ id: String(i), data: () => data })) }).mockResolvedValueOnce({ size: 2, docs: [{ id: 'older', data: () => data }, { id: 'invalid', data: () => ({ ...data, questions: ['private'] }) }] });
    const rows = await loadExamLeaderboard(6);
    expect(rows).toHaveLength(501);
    expect(rows.at(-1)?.id).toBe('older');
    expect(mock.getDocs).toHaveBeenCalledTimes(2);
  });
});

describe('a result the teacher takes off the ranking', () => {
  beforeEach(() => { vi.clearAllMocks(); });
  it('is marked and removed together', async () => {
    mock.get.mockResolvedValue({ exists: () => false });
    await hideResult('a1', 'teacher@example.com');
    expect(mock.set.mock.calls).toEqual([['exam_leaderboard_hidden/a1', { hiddenAt: 'SERVER_TIME', hiddenBy: 'teacher@example.com' }]]);
    expect(mock.remove.mock.calls).toEqual([['exam_leaderboard/a1']]);
  });
  it('keeps its first mark when it is taken off again: the rules refuse to change one', async () => {
    mock.get.mockResolvedValue({ exists: () => true });
    await hideResult('a1', 'teacher@example.com');
    expect(mock.set).not.toHaveBeenCalled();
    expect(mock.remove.mock.calls).toEqual([['exam_leaderboard/a1']]);
  });
  it('comes back with its score when the mark goes', async () => {
    const entry = { version: 1 as const, studentName: 'An', className: '6A', grade: 6, examId: 'p1', examTitle: 'Đề 1', mode: 'test' as const, score: 8, finishedAt: 1 };
    await showResult('a1', entry);
    expect(mock.remove.mock.calls).toEqual([['exam_leaderboard_hidden/a1']]);
    expect(mock.set.mock.calls).toEqual([['exam_leaderboard/a1', entry]]);
  });
});
