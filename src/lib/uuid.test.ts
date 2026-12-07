import { afterEach, describe, expect, it, vi } from 'vitest';
import { newId } from './uuid';

const ID = /^[a-zA-Z0-9-]{10,80}$/;
const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('newId', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('uses crypto.randomUUID when available', () => {
    expect(newId()).toMatch(V4);
  });

  it('falls back to getRandomValues without randomUUID (Safari < 15.4)', () => {
    const real = globalThis.crypto;
    vi.stubGlobal('crypto', { getRandomValues: (a: Uint8Array) => real.getRandomValues(a) });
    const ids = new Set(Array.from({ length: 50 }, newId));
    expect(ids.size).toBe(50);
    for (const id of ids) { expect(id).toMatch(V4); expect(id).toMatch(ID); }
  });

  it('falls back to Math.random without any crypto', () => {
    vi.stubGlobal('crypto', undefined);
    const id = newId();
    expect(id).toMatch(V4);
    expect(id).toMatch(ID);
  });
});
