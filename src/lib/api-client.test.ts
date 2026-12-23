import { beforeEach, describe, expect, it, vi } from 'vitest';
import { gradeSpeaking, saveImportResult } from './api-client';
import type { ImportResult } from './content-schema';

const mock = vi.hoisted(() => ({ get: vi.fn(), set: vi.fn() }));
vi.mock('@/lib/firebase', () => ({ auth: { currentUser: { uid: 'teacher', getIdToken: async () => 'token' } }, db: {} }));
vi.mock('firebase/firestore', () => ({ doc: (_db: unknown, path: string) => path, getDoc: mock.get, setDoc: mock.set, serverTimestamp: () => 'now' }));

const paper = { kind: 'exam', exam: { title: 'De 01', grade: 9 } } as unknown as ImportResult;
const stored = (hasPendingWrites: boolean) => ({ exists: () => true, metadata: { hasPendingWrites } });
beforeEach(() => { mock.get.mockReset(); mock.set.mockReset().mockResolvedValue(undefined); });

describe('saving an imported paper', () => {
  it('does not replace a paper that is already stored', async () => {
    mock.get.mockResolvedValue(stored(false));
    await expect(saveImportResult(paper)).rejects.toMatchObject({ status: 409 });
    expect(mock.set).not.toHaveBeenCalled();
  });
  it('can be saved again while the first attempt is still waiting for the connection', async () => {
    mock.get.mockResolvedValue(stored(true));
    await saveImportResult(paper);
    expect(mock.set).toHaveBeenCalledWith('exams/grade9/tests/de-01', expect.objectContaining({ title: 'De 01', updatedBy: 'teacher' }));
  });
});

describe('sending a recording', () => {
  it.each([['audio/mp4', 'audio/m4a', 'speech.m4a'], ['audio/webm', 'audio/webm', 'speech.webm']])('%s goes out as %s', async (recorded, type, name) => {
    const send = vi.fn(async () => new Response('{}'));
    vi.stubGlobal('fetch', send);
    await gradeSpeaking(new Blob(['x'], { type: recorded }), 'hello');
    const [, init] = send.mock.calls[0] as unknown as [string, { body: FormData }];
    expect(init.body.get('audio')).toMatchObject({ type, name });
    vi.unstubAllGlobals();
  });
});
