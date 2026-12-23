import { afterEach, expect, it, vi } from 'vitest';
import { getProgress, saveQuizResult } from './progress';

const mock = vi.hoisted(() => ({ getDoc: vi.fn(), setDoc: vi.fn(), updateDoc: vi.fn() }));
vi.mock('./firebase', () => ({ db: {} }));
vi.mock('firebase/firestore', () => ({
  doc: (_db: unknown, ...path: string[]) => path.join('/'), arrayUnion: (value: unknown) => ({ add: value }), increment: (n: number) => ({ plus: n }), ...mock,
}));
afterEach(() => { vi.resetAllMocks(); });

const missing = { exists: () => false };
/** A Firestore write while offline: it neither succeeds nor fails. */
const waiting = () => new Promise<void>(() => {});
const state = (work: Promise<unknown>) => Promise.race([work.then(() => 'done', () => 'failed'), new Promise(resolve => { setTimeout(() => resolve('waiting'), 20); })]);

it('opens the progress of a new pupil while its first save waits for the connection', async () => {
  mock.getDoc.mockResolvedValue(missing);
  mock.setDoc.mockReturnValue(waiting());
  const work = getProgress('s1');
  expect(await state(work)).toBe('done');
  expect(await work).toMatchObject({ quizzesDone: 0, quizHistory: [] });
  expect(mock.setDoc).toHaveBeenCalledWith('progress/s1', expect.objectContaining({ quizzesDone: 0 }));
});

it('opens the progress of a new pupil when its first save is refused', async () => {
  mock.getDoc.mockResolvedValue(missing);
  mock.setDoc.mockRejectedValue(Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' }));
  expect(await state(getProgress('s1'))).toBe('done');
});

it('queues a quiz result when the progress cannot be read offline', async () => {
  mock.getDoc.mockRejectedValue(Object.assign(new Error('Failed to get document because the client is offline.'), { code: 'unavailable' }));
  mock.updateDoc.mockResolvedValue(undefined);
  expect(await state(saveQuizResult('s1', 6, '1', 4, 5))).toBe('done');
  expect(mock.updateDoc).toHaveBeenCalledWith('progress/s1', { quizzesDone: { plus: 1 }, quizHistory: { add: expect.objectContaining({ grade: 6, unit: '1', score: 4, total: 5 }) } });
  // A whole or merged document would hide the real one from the pages until the connection returns.
  expect(mock.setDoc).not.toHaveBeenCalled();
});
