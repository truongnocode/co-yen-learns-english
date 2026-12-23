import { beforeEach, describe, expect, it, vi } from 'vitest';
import { saveImportResult } from './api-client';
import type { ImportResult } from './content-schema';

const mock = vi.hoisted(() => ({ get: vi.fn(), set: vi.fn() }));
vi.mock('@/lib/firebase', () => ({ auth: { currentUser: { uid: 'teacher' } }, db: {} }));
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
