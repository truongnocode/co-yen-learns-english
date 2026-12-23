import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import SRSReviewPage from './SRSReviewPage';

const mock = vi.hoisted(() => ({ update: vi.fn(), user: { uid: 'student-1' } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: mock.user, profile: { grade: 6 } }) }));
vi.mock('@/lib/firebase', () => ({ db: {} }));
vi.mock('firebase/firestore', async (original) => ({ ...await original<typeof import('firebase/firestore')>(), doc: () => 'progress', updateDoc: mock.update }));
vi.mock('@/lib/progress', () => ({ getProgress: async () => ({ srsData: {} }) }));
vi.mock('@/data/loader', () => ({ loadSGKData: async () => ({ units: { 1: { vocabulary: [{ en: 'school', vi: 'trường học', type: 'n' }, { en: 'teacher', vi: 'cô giáo', type: 'n' }] } } }) }));
vi.mock('@/lib/tts', () => ({ speakUS: vi.fn() }));
vi.mock('@/components/PageShell', () => ({ default: ({ children }: { children: React.ReactNode }) => children }));
afterEach(cleanup);

it('opens and moves on to the next word while the saves wait for the connection', async () => {
  mock.update.mockReturnValue(new Promise(() => {}));
  render(<MemoryRouter><SRSReviewPage /></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button', { name: 'Lật xem nghĩa' }));
  expect(screen.getByRole('button', { name: 'trường học' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Dễ' }));
  expect(screen.getByRole('button', { name: 'teacher. Lật thẻ' })).toBeInTheDocument();
  expect(mock.update).toHaveBeenLastCalledWith('progress', { 'srsData.school': expect.objectContaining({ word: 'school' }) });
});
