import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import ExamListPage from './ExamList';

const mock = vi.hoisted(() => ({ list: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'teacher' } }) }));
vi.mock('@/lib/firebase', () => ({ db: {} }));
vi.mock('firebase/firestore', () => ({ collection: (_db: unknown, path: string) => path, getDocsFromServer: mock.list }));
afterEach(cleanup);

const paper = (path: string, id: string, title: string, grade: number, day: number) => ({ id, ref: { path: path + '/' + id }, data: () => ({ title, grade, updatedAt: { toDate: () => new Date(2026, 11, day) } }) });

it('lists the papers of every grade, the newest first', async () => {
  mock.list.mockImplementation(async (path: string) => ({ docs: path === 'exams/grade6/tests' ? [paper(path, 'a', 'Đề cũ', 6, 1)] : path === 'exams/grade10/tests' ? [paper(path, 'b', 'Đề mới', 10, 20)] : [] }));
  render(<MemoryRouter><ExamListPage /></MemoryRouter>);
  expect(await screen.findByText('2 đề')).toBeInTheDocument();
  expect(screen.getAllByText(/^Đề (cũ|mới)$/).map(node => node.textContent)).toEqual(['Đề mới', 'Đề cũ']);
  expect(mock.list.mock.calls.map(([path]) => path)).toEqual([3, 4, 5, 6, 7, 8, 9, 10].map(grade => 'exams/grade' + grade + '/tests'));
});

it('says that the list could not be loaded, not that it is empty', async () => {
  mock.list.mockRejectedValue(new Error('Failed to get documents from server.'));
  render(<MemoryRouter><ExamListPage /></MemoryRouter>);
  await waitFor(() => expect(mock.list).toHaveBeenCalled());
  expect(await screen.findByText(/Chưa tải được|Không tải được/)).toBeInTheDocument();
  expect(screen.queryByText('0 đề')).toBeNull();
});
