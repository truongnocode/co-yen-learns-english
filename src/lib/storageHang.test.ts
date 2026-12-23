import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reloadWhenStorageHangs } from './storageHang';

const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_6) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.1.1 Safari/605.1.15';
const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
let answer: 'done' | 'pending';
class Factory {
  open() { return { readyState: answer }; }
  deleteDatabase() { return {}; }
}
const plainOpen = Factory.prototype.open;
const reload = vi.fn();
const start = (userAgent: string) => {
  vi.stubGlobal('navigator', { userAgent });
  reloadWhenStorageHangs();
  (indexedDB as unknown as Factory).open();
  vi.advanceTimersByTime(3000);
};
beforeEach(() => {
  vi.useFakeTimers();
  const kept = new Map<string, string>();
  const storage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
  vi.stubGlobal('IDBFactory', Factory);
  vi.stubGlobal('indexedDB', new Factory());
  vi.stubGlobal('sessionStorage', storage);
  vi.stubGlobal('window', { setTimeout: (f: () => void, ms: number) => setTimeout(f, ms), location: { reload } });
  reload.mockReset();
  answer = 'pending';
});
afterEach(() => { Factory.prototype.open = plainOpen; vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('storage that never answers on an old iPad', () => {
  it('loads the page again, once', () => {
    start(IPAD);
    expect(reload).toHaveBeenCalledTimes(1);
    start(IPAD);
    expect(reload).toHaveBeenCalledTimes(1);
  });
  it('leaves a page alone when its storage answers', () => {
    answer = 'done';
    start(IPAD);
    expect(reload).not.toHaveBeenCalled();
    expect(Factory.prototype.open).toBe(plainOpen);
  });
  it('does nothing in other browsers', () => {
    start(CHROME);
    expect(reload).not.toHaveBeenCalled();
  });
  it('does not reload when it cannot note that it did', () => {
    vi.stubGlobal('sessionStorage', { getItem: () => null, setItem: () => { throw new Error('blocked'); } });
    start(IPAD);
    expect(reload).not.toHaveBeenCalled();
  });
});
