import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NoAnswerError, SERVER_WAIT_MS, within } from './within';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('within', () => {
  it('gives the result when the server answers in time', async () => {
    await expect(within(Promise.resolve('done'))).resolves.toBe('done');
    expect(vi.getTimerCount()).toBe(0);
  });
  it('gives up when nothing comes back', async () => {
    const result = expect(within(new Promise(() => {}))).rejects.toBeInstanceOf(NoAnswerError);
    await vi.advanceTimersByTimeAsync(SERVER_WAIT_MS);
    await result;
  });
  it('treats "unavailable" from Firestore as no answer, and passes every other error on', async () => {
    await expect(within(Promise.reject(Object.assign(new Error('client is offline'), { code: 'unavailable' })))).rejects.toBeInstanceOf(NoAnswerError);
    const denied = Object.assign(new Error('denied'), { code: 'permission-denied' });
    await expect(within(Promise.reject(denied))).rejects.toBe(denied);
  });
});
