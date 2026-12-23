import { expect, it, vi } from 'vitest';
import { freshNote, loadTeacherNote } from './teacherNotes';

vi.mock('./firebase', () => ({ db: {} }));
vi.mock('firebase/firestore', () => ({
  doc: () => 'note', setDoc: vi.fn(), serverTimestamp: vi.fn(),
  // What Firestore returns for a document whose write has not reached the server.
  getDoc: async () => ({ exists: () => true, data: (options?: { serverTimestamps?: string }) => ({ text: 'Làm Đề 07 nhé.', updatedAt: options?.serverTimestamps === 'estimate' ? { toMillis: () => Date.now() } : null }) }),
}));

it('shows a note that is still waiting to be sent', async () => {
  expect(freshNote(await loadTeacherNote(9))).toBe('Làm Đề 07 nhé.');
});
