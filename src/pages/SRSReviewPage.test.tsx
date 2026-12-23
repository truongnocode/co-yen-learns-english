import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { FieldPath } from 'firebase/firestore';
import SRSReviewPage from './SRSReviewPage';

const mock = vi.hoisted(() => ({ update: vi.fn(), progress: vi.fn(), words: ['school', 'teacher'], user: { uid: 'student-1' } as { uid: string } | null }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: mock.user, profile: { grade: 6 }, loading: false }) }));
vi.mock('@/lib/firebase', () => ({ db: {} }));
vi.mock('firebase/firestore', async (original) => ({ ...await original<typeof import('firebase/firestore')>(), doc: () => 'progress', updateDoc: mock.update }));
vi.mock('@/lib/progress', () => ({ getProgress: mock.progress }));
vi.mock('@/data/loader', () => ({ loadSGKData: async () => ({ units: { 1: { vocabulary: mock.words.map(en => ({ en, vi: `nghĩa của ${en}`, type: 'n' })) } } }) }));
vi.mock('@/lib/tts', () => ({ speakUS: vi.fn() }));
vi.mock('@/components/PageShell', () => ({ default: ({ children }: { children: React.ReactNode }) => children }));
beforeEach(() => { mock.user = { uid: 'student-1' }; mock.words = ['school', 'teacher']; mock.progress.mockResolvedValue({ srsData: {} }); mock.update.mockReturnValue(new Promise(() => {})); });
afterEach(cleanup);
const open = () => render(<MemoryRouter><SRSReviewPage /></MemoryRouter>);

it('opens and moves on to the next word while the saves wait for the connection', async () => {
  open();
  fireEvent.click(await screen.findByRole('button', { name: 'Lật xem nghĩa' }));
  expect(screen.getByRole('button', { name: 'nghĩa của school' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Dễ' }));
  expect(screen.getByRole('button', { name: 'teacher. Lật thẻ' })).toBeInTheDocument();
  expect(mock.update).toHaveBeenLastCalledWith('progress', new FieldPath('srsData', 'school'), expect.objectContaining({ word: 'school' }));
});

it('saves a word with dots in it and moves on', async () => {
  mock.words = ['P.E.', 'teacher'];
  // What Firestore does with a dotted key such as "srsData.P.E.".
  mock.update.mockImplementation((_ref: unknown, data: unknown) => {
    if (!(data instanceof FieldPath) && Object.keys(data as object).some(key => key.split('.').includes(''))) throw new Error('Invalid field path');
    return new Promise(() => {});
  });
  open();
  fireEvent.click(await screen.findByRole('button', { name: 'Lật xem nghĩa' }));
  fireEvent.click(screen.getByRole('button', { name: 'Dễ' }));
  expect(screen.getByRole('button', { name: 'teacher. Lật thẻ' })).toBeInTheDocument();
  expect(mock.update).toHaveBeenLastCalledWith('progress', new FieldPath('srsData', 'P.E.'), expect.objectContaining({ word: 'P.E.', repetitions: 1 }));
});

it('does not say there is nothing to review when the words could not be loaded', async () => {
  mock.progress.mockRejectedValue(new Error('Failed to get document because the client is offline.'));
  open();
  expect(await screen.findByRole('heading', { name: /Em kiểm tra mạng/ })).toBeInTheDocument();
});

it('does not wait forever when the pupil could not be signed in', () => {
  mock.user = null;
  open();
  expect(screen.getByRole('heading', { name: /Chưa kết nối được/ })).toBeInTheDocument();
});
