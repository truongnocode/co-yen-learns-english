import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import StudentResults, { StudentResultDetail } from './StudentResults';
import { hideResult, isHiddenResult, showResult } from '@/lib/examLeaderboardStore';
import { SERVER_WAIT_MS } from '@/lib/within';
import { loadSubmissionPage, loadSubmission, loadTeacherReview, saveTeacherReview, watchSubmission } from '@/lib/examSubmissions';
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'teacher', email: 'truongnq.vie@gmail.com' } }) }));
vi.mock('@/lib/examSubmissions', () => ({ isDraftSubmission: (row: {state?: string}) => row.state === 'in_progress', watchSubmission: vi.fn(), loadSubmissionPage: vi.fn(), loadSubmission: vi.fn(), loadTeacherReview: vi.fn(), saveTeacherReview: vi.fn() }));
vi.mock('@/lib/examLeaderboardStore', () => ({ isHiddenResult: vi.fn(), hideResult: vi.fn(), showResult: vi.fn() }));
let client: QueryClient;
const openDetail = () => render(<QueryClientProvider client={client}><MemoryRouter initialEntries={['/admin/results/a1']}><Routes><Route path="/admin/results/:resultId" element={<StudentResultDetail />} /></Routes></MemoryRouter></QueryClientProvider>);
const row = { id: 'a1', version: 1, uid: 'student', studentName: 'Nguyễn Minh Anh', className: '6A1', grade: 6, examId: 'paper1', examTitle: 'Đề 01', mode: 'test', startedAt: 1000, finishedAt: 61000, correct: 1, total: 2, manual: 1, score: 5, questions: [{ id: 'q3', number: '3', section: 'Writing', prompt: 'Write about a friend.', context: '', options: [], answer: '<img src=x onerror=alert(1)> My friend is kind.', expected: [], status: 'manual' }] };
beforeEach(() => {
  vi.clearAllMocks();
  client = new QueryClient();
  vi.mocked(isHiddenResult).mockResolvedValue(false);
  vi.mocked(hideResult).mockResolvedValue(undefined);
  vi.mocked(showResult).mockResolvedValue(undefined);
  vi.mocked(loadSubmissionPage).mockResolvedValue({ rows: [row, { ...row, id: 'a2', studentName: 'Lan', grade: 9, className: '9B', mode: 'practice' }] as never, cursor: undefined as never, hasMore: false });
  vi.mocked(loadSubmission).mockResolvedValue(row as never);
  vi.mocked(watchSubmission).mockImplementation((_id, receive) => { receive(row as never); return vi.fn(); });
  vi.mocked(loadTeacherReview).mockResolvedValue(null);
  vi.mocked(saveTeacherReview).mockResolvedValue(undefined);
});
afterEach(cleanup);
describe('teacher results', () => {
  it('shows draft progress and updates the same detail page when the student submits', async () => {
    let receive!: Parameters<typeof watchSubmission>[1];
    vi.mocked(watchSubmission).mockImplementation((_id, callback) => { receive = callback; callback({ ...row, state: 'in_progress', answered: 1 } as never); return vi.fn(); });
    openDetail();
    expect(await screen.findByText('Đang làm dở · 1/1 câu / bài')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lưu nhận xét' })).toBeDisabled();
    act(() => receive({ ...row, state: 'submitted' } as never));
    expect(screen.getByText('Đã nộp')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lưu nhận xét' })).toBeEnabled();
  });
  it('filters by grade, mode and Vietnamese student/class names', async () => {
    render(<MemoryRouter><StudentResults /></MemoryRouter>);
    await screen.findByRole('link', { name: /Nguyễn Minh Anh/ });
    fireEvent.change(screen.getByRole('combobox', { name: 'Khối lớp' }), { target: { value: '6' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Tìm học sinh, lớp hoặc đề' }), { target: { value: 'nguyen minh' } });
    expect(screen.getByRole('link', { name: /Nguyễn Minh Anh/ })).toHaveAttribute('href', '/admin/results/a1');
    expect(screen.queryByRole('link', { name: /Lan/ })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('1 bài phù hợp');
  });
  it('shows the complete writing response as text and saves the teacher review separately', async () => {
    openDetail();
    const question = await screen.findByRole('article', { name: 'Câu 3' });
    expect(within(question).getByText(row.questions[0].answer)).toBeInTheDocument();
    expect(within(question).queryByRole('img')).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '8.5' } });
    fireEvent.change(screen.getByRole('textbox', { name: /^Nhận xét$/ }), { target: { value: 'Em viết rõ ý.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu nhận xét' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Đã lưu nhận xét');
    expect(saveTeacherReview).toHaveBeenCalledWith('a1', { writingScore: 8.5, comment: 'Em viết rõ ý.', reviewedBy: 'truongnq.vie@gmail.com' });
    expect(screen.getByText('Điểm tự động: 5/10 · Đúng 1/2')).toBeInTheDocument();
  });
});

describe('the public ranking', () => {
  const HIDE = 'Gỡ khỏi bảng xếp hạng'; const SHOW = 'Cho hiện lại trên bảng xếp hạng';
  const press = async (name: string) => { const button = await screen.findByRole('button', { name }); await waitFor(() => expect(button).toBeEnabled()); await act(async () => { fireEvent.click(button); }); };
  const refused = () => Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' });
  it('loses a result and gets it back', async () => {
    client.setQueryData(['exam-leaderboard', 6], ['old']);
    openDetail();
    await press(HIDE);
    expect(await screen.findByText('Các bạn không còn thấy kết quả này trên bảng xếp hạng.')).toBeInTheDocument();
    expect(hideResult).toHaveBeenCalledWith('a1', 'truongnq.vie@gmail.com');
    expect(client.getQueryData(['exam-leaderboard', 6])).toBeUndefined();
    await press(SHOW);
    expect(await screen.findByRole('button', { name: HIDE })).toBeEnabled();
    expect(showResult).toHaveBeenCalledWith('a1', { version: 1, studentName: 'Nguyễn Minh Anh', className: '6A1', grade: 6, examId: 'paper1', examTitle: 'Đề 01', mode: 'test', score: 5, finishedAt: 61000 });
    expect(screen.queryByText(/không còn thấy/)).not.toBeInTheDocument();
  });
  it('shows a result that is off already', async () => {
    vi.mocked(isHiddenResult).mockResolvedValue(true);
    openDetail();
    expect(await screen.findByRole('button', { name: SHOW })).toBeEnabled();
  });
  it('leaves the page working while the server refuses, and says so on the button only', async () => {
    vi.mocked(isHiddenResult).mockRejectedValue(refused());
    vi.mocked(hideResult).mockRejectedValue(refused());
    openDetail();
    await press(HIDE);
    expect(await screen.findByRole('alert')).toHaveTextContent('Chưa gỡ được. Máy chủ không nhận. Thử lại sau nhé.');
    expect(screen.getByRole('button', { name: HIDE })).toBeEnabled();
    expect(screen.getByRole('article', { name: 'Câu 3' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lưu nhận xét' })).toBeEnabled();
  });
  it('gives the button back offline, and follows when the change arrives late', async () => {
    let arrive = () => {};
    vi.mocked(hideResult).mockReturnValue(new Promise<void>(resolve => { arrive = resolve; }));
    openDetail();
    const button = await screen.findByRole('button', { name: HIDE });
    await waitFor(() => expect(button).toBeEnabled());
    vi.useFakeTimers();
    try {
      fireEvent.click(button);
      expect(button).toBeDisabled();
      await act(() => vi.advanceTimersByTimeAsync(SERVER_WAIT_MS));
      expect(screen.getByRole('alert')).toHaveTextContent('Chưa gỡ được. Máy chủ chưa trả lời. Kiểm tra mạng rồi bấm lại nhé.');
      expect(button).toBeEnabled();
      arrive(); await act(() => vi.advanceTimersByTimeAsync(0));
      expect(screen.getByRole('button', { name: SHOW })).toBeEnabled();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    } finally { vi.useRealTimers(); }
  });
  it.each([['is not finished', { state: 'in_progress', answered: 1 }], ['has no score of its own', { total: 0, correct: 0 }]])('has no button for a paper that %s', async (_reason, more) => {
    vi.mocked(watchSubmission).mockImplementation((_id, receive) => { receive({ ...row, ...more } as never); return vi.fn(); });
    openDetail();
    await screen.findByRole('article', { name: 'Câu 3' });
    expect(screen.queryByRole('button', { name: HIDE })).not.toBeInTheDocument();
    expect(isHiddenResult).not.toHaveBeenCalled();
  });
});
