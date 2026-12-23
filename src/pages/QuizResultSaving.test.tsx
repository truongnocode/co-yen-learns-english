import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import DynamicTestPage from './DynamicTestPage';
import ExercisesPage from './ExercisesPage';

const mock = vi.hoisted(() => ({ save: vi.fn(), progress: vi.fn(), task: vi.fn(), user: { uid: 's1' } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: mock.user, profile: { grade: 6 }, loading: false }) }));
vi.mock('@/lib/firebase', () => ({ db: {} }));
// async: a spy handles the rejection of the promise it returns, which would hide one that the page leaves unhandled.
vi.mock('@/lib/progress', () => ({ saveQuizResult: async (...args: unknown[]) => mock.save(...args), getProgress: mock.progress }));
vi.mock('@/lib/daily', () => ({ completeDailyTask: mock.task }));
vi.mock('@/lib/tts', () => ({ speakUS: vi.fn() }));
vi.mock('@/components/PageShell', () => ({ default: ({ children }: { children: React.ReactNode }) => children }));
vi.mock('@/components/CountdownTimer', () => ({ default: ({ onTimeUp }: { onTimeUp: () => void }) => <button type="button" onClick={onTimeUp}>hết giờ</button> }));
const question = { q: 'She ___ a teacher.', opts: ['is', 'are', 'am', 'be'], ans: 0, explain: '' };
vi.mock('@/data/loader', () => ({ loadSGKData: async () => ({ units: { 1: { title: 'My school', vocabulary: [], exercises: [question] } } }) }));
vi.mock('@/lib/testGenerator', () => ({ generateTest: () => [question], generateMixedTest: () => [question] }));

const settle = () => act(async () => { await new Promise(resolve => { setTimeout(resolve, 0); }); });
const press = async (name: string | RegExp) => { fireEvent.click(screen.getByRole('button', { name })); await settle(); };
const pages = {
  'a unit': async () => { render(<MemoryRouter initialEntries={['/6/1']}><Routes><Route path="/:gradeId/:unitKey" element={<ExercisesPage />} /></Routes></MemoryRouter>); await settle(); },
  'a test of their own': async () => { render(<MemoryRouter><DynamicTestPage /></MemoryRouter>); await settle(); },
};

beforeEach(() => { vi.spyOn(window, 'scrollTo').mockImplementation(() => {}); mock.progress.mockResolvedValue({ quizzesDone: 1 }); mock.task.mockResolvedValue(undefined); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.resetAllMocks(); });

const cases = (['a unit', 'a test of their own'] as const).flatMap(page => (['answered', 'out of time'] as const).map(end => [page, end] as const));
const finish = async (page: keyof typeof pages, end: string) => {
  await pages[page]();
  if (end === 'out of time') { await press('Cài đặt'); await press('10p'); fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' }); await settle(); }
  if (page === 'a test of their own') await press('Bắt đầu');
  if (end === 'out of time') { await press('hết giờ'); return; }
  await press(/^A/);
  await press('Xem kết quả');
};

// getProgress writes an empty document for a new pupil, which must not land on top of the result.
it.each(cases)('saves the result of %s (%s) before it reads the progress', async (page, end) => {
  let saved = () => {};
  mock.save.mockReturnValue(new Promise<void>(resolve => { saved = resolve; }));
  await finish(page, end);
  expect(mock.save).toHaveBeenCalledTimes(1);
  expect(mock.progress).not.toHaveBeenCalled();
  saved(); await settle();
  expect(mock.task).toHaveBeenCalledWith('s1', 'quizDone', { quizzesDone: 1 });
});

it.each(cases)('shows the result of %s (%s) when the save is refused', async (page, end) => {
  const lost = vi.fn();
  process.on('unhandledRejection', lost);
  mock.save.mockRejectedValue(new Error('Missing or insufficient permissions.'));
  await finish(page, end);
  await settle();
  process.off('unhandledRejection', lost);
  expect(lost).not.toHaveBeenCalled();
  expect(screen.getByRole('heading', { name: /Giỏi lắm|Cố thêm|Kết quả/ })).toBeInTheDocument();
});
