import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import VideoLessonPage from './VideoLessonPage';
import { SERVER_WAIT_MS } from '@/lib/within';

const mock = vi.hoisted(() => ({ lesson: vi.fn(), save: vi.fn(), toast: vi.fn(), user: { uid: 's1' } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: mock.user, loading: false }) }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: mock.toast }) }));
vi.mock('@/components/PageShell', () => ({ default: ({ children }: { children: React.ReactNode }) => children }));
vi.mock('@/components/YouTubeSegmentPlayer', async () => ({ default: (await import('react')).forwardRef(() => null) }));
vi.mock('@/lib/videoLessons', () => ({
  getVideoLesson: mock.lesson, saveVideoLessonProgress: mock.save,
  getVideoLessonProgress: async (_uid: string, lessonId: string) => ({ lessonId, completedLineIds: [], difficultLineIds: [], currentLineIndex: 0, hideLevelByLine: {} }),
}));

const line = (id: string, text: string) => ({ id, start: 0, end: 2, text, vi: '' });
const settle = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));
const open = async () => {
  render(<MemoryRouter initialEntries={['/video-lessons/v1']}><Routes><Route path="/video-lessons/:lessonId" element={<VideoLessonPage />} /></Routes></MemoryRouter>);
  await settle();
};
const learned = async () => { fireEvent.click(screen.getByRole('button', { name: 'Đã thuộc' })); await settle(); };

beforeEach(() => {
  vi.useFakeTimers();
  Element.prototype.scrollIntoView = () => {};
  mock.lesson.mockResolvedValue({ id: 'v1', videoId: 'v1', title: 'Hello', lines: [line('l0', 'Good morning.'), line('l1', 'How are you?')] });
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.resetAllMocks(); });

it('goes to the next line at once and says so when the save waits for the connection', async () => {
  mock.save.mockReturnValue(new Promise(() => {}));
  await open();
  await learned();
  expect(screen.getByText(/^Câu 2\/2/)).toBeInTheDocument();
  expect(mock.save).toHaveBeenCalledWith('s1', 'v1', expect.objectContaining({ completedLineIds: ['l0'], currentLineIndex: 1 }));
  expect(mock.toast).not.toHaveBeenCalled();
  await settle(SERVER_WAIT_MS);
  expect(mock.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Chưa lưu được tiến độ', description: expect.stringMatching(/Kiểm tra mạng/) }));
});

it('shows no English when the save is refused', async () => {
  mock.save.mockRejectedValue(Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' }));
  await open();
  await learned();
  expect(mock.toast).toHaveBeenCalledWith(expect.objectContaining({ description: 'Máy chủ không nhận. Thử lại sau nhé.' }));
});

it('shows no English when the lesson cannot be loaded', async () => {
  mock.lesson.mockRejectedValue(Object.assign(new Error('Failed to get document because the client is offline.'), { code: 'unavailable' }));
  await open();
  expect(mock.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Không tải được bài học', description: 'Em kiểm tra mạng rồi mở lại bài nhé.' }));
});
