import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sendExamSubmission } from '@/lib/examSubmissions';
import Grade10TestsPage from './Grade10TestsPage';
import { loadAllGrade10Titles, loadGrade10Test, loadGrade10Titles } from '@/data/loader';
import type { Grade10Test } from '@/data/types';
import { grade10AttemptKey, examSignature, restoreGrade10Attempt } from '@/lib/grade10Attempt';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'student-test', isAnonymous: true }, profile: null, loading: false }) }));
vi.mock('@/lib/examSubmissions', async importOriginal => ({ ...await importOriginal<typeof import('@/lib/examSubmissions')>(), sendExamSubmission: vi.fn().mockResolvedValue(undefined), queueExamProgress: vi.fn(), sendExamProgress: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/components/PageShell', () => ({ default: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('@/data/loader', () => ({ loadGrade10Titles: vi.fn(), loadAllGrade10Titles: vi.fn(), loadGrade10Test: vi.fn() }));
const practice = {
  title: 'Practice Test 1', partA: { instruction: '', questions: [{ q: 'Yesterday, he ____________________ home.', opts: ['went', 'go', 'going', 'goes'], ans: 0 }] },
  partB: {}, partC: { fill_in: [{ q: 'There are many flowers.\nOur garden________________________________________________.', answer: ['has many flowers'] }] },
};
const serve = (test: Grade10Test) => {
  vi.mocked(loadGrade10Titles).mockResolvedValue({ test1: test.title });
  vi.mocked(loadAllGrade10Titles).mockResolvedValue({ test1: test.title });
  vi.mocked(loadGrade10Test).mockResolvedValue(test);
};
beforeEach(() => { localStorage.clear(); vi.clearAllMocks(); serve(practice); });
afterEach(cleanup);

describe('grade 10 compact presentation', () => {
  it('restores a multi-question attempt between questions, not only the writing stage', async () => {
    const test = { title: 'Many questions', partA: { instruction: '', questions: Array.from({ length: 8 }, (_, i) => ({ q: `Question ${i + 1}`, opts: ['one', 'two'], ans: 0 })) }, partB: {}, partC: { fill_in: [] } };
    serve(test);
    const student = { studentName: 'Minh Anh', className: '10A1' };
    const view = render(<MemoryRouter><Grade10TestsPage /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: /Many questions/ }));
    fireEvent.change(await screen.findByRole('textbox', { name: 'Họ và tên học sinh' }), { target: { value: student.studentName } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Lớp / nhóm học' }), { target: { value: student.className } });
    fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu làm bài' }));
    for (let i = 0; i < 7; i++) {
      fireEvent.click(screen.getByRole('button', { name: 'A. one' }));
      fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }));
      fireEvent.click(screen.getByRole('button', { name: 'Câu tiếp →' }));
    }
    view.unmount();
    expect(restoreGrade10Attempt(grade10AttemptKey('test1', student), [examSignature(test)], test.partA.questions.map(q => q.opts), 0)).not.toBeNull();
    render(<MemoryRouter><Grade10TestsPage /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: /Many questions/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Tiếp tục làm bài' }));
    expect(screen.getByText('Câu 8/8')).toBeInTheDocument();
  });
  it('restores the writing stage and typed answer after reopening the same paper and student', async () => {
    let view = render(<MemoryRouter><Grade10TestsPage /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: /Practice Test 1/ }));
    fireEvent.change(await screen.findByRole('textbox', { name: 'Họ và tên học sinh' }), { target: { value: 'Minh Anh' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Lớp / nhóm học' }), { target: { value: '10A1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu làm bài' }));
    fireEvent.click(screen.getByRole('button', { name: 'A. went' }));
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }));
    fireEvent.click(screen.getByRole('button', { name: 'Hoàn thành' }));
    fireEvent.click(screen.getByRole('button', { name: 'Làm Part C →' }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'has many flowers' } });
    view.unmount(); view = render(<MemoryRouter><Grade10TestsPage /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: /Practice Test 1/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Tiếp tục làm bài' }));
    expect(screen.getByRole('textbox')).toHaveValue('has many flowers');
    fireEvent.click(screen.getByRole('button', { name: 'Nộp bài' }));
    expect(screen.getByText('2/2')).toBeInTheDocument();
    expect(await screen.findByText(/^✓ Đã gửi kết quả cho cô/)).toBeInTheDocument();
  });
  it('shortens the MCQ and writing blanks while preserving both scores', async () => {
    render(<MemoryRouter><Grade10TestsPage /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: /Practice Test 1/ }));
    fireEvent.change(await screen.findByRole('textbox', { name: 'Họ và tên học sinh' }), { target: { value: 'Minh Anh' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Lớp / nhóm học' }), { target: { value: '10A1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu làm bài' }));
    expect(screen.getByText('Yesterday, he ____ home.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'A. went' }));
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }));
    expect(screen.getByText('Chính xác!')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Hoàn thành' }));
    fireEvent.click(screen.getByRole('button', { name: 'Làm Part C →' }));
    expect(sendExamSubmission).not.toHaveBeenCalled();
    expect(screen.getByText(/Our garden ____\./)).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'has many flowers' } });
    fireEvent.click(screen.getByRole('button', { name: 'Nộp bài' }));
    expect(screen.getByText('2/2')).toBeInTheDocument();
    expect(await screen.findByText(/^✓ Đã gửi kết quả cho cô/)).toBeInTheDocument();
    expect(sendExamSubmission).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ grade: 10, examId: 'test1', correct: 2, total: 2, score: 10, questions: expect.arrayContaining([expect.objectContaining({ answer: 'has many flowers', status: 'correct' })]) }), true);
  });
  it('never hands in a paper that ends before it starts when the clock of the device was set back', async () => {
    render(<MemoryRouter><Grade10TestsPage /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: /Practice Test 1/ }));
    fireEvent.change(await screen.findByRole('textbox', { name: 'Họ và tên học sinh' }), { target: { value: 'Minh Anh' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Lớp / nhóm học' }), { target: { value: '10A1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu làm bài' }));
    const anHourAgo = Date.now() - 3_600_000;
    const clock = vi.spyOn(Date, 'now').mockReturnValue(anHourAgo);
    try {
      fireEvent.click(screen.getByRole('button', { name: 'A. went' }));
      fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }));
      fireEvent.click(screen.getByRole('button', { name: 'Hoàn thành' }));
      fireEvent.click(screen.getByRole('button', { name: 'Làm Part C →' }));
      fireEvent.change(screen.getByRole('textbox'), { target: { value: 'has many flowers' } });
      fireEvent.click(screen.getByRole('button', { name: 'Nộp bài' }));
    } finally { clock.mockRestore(); }
    expect(await screen.findByText(/^✓ Đã gửi kết quả cho cô/)).toBeInTheDocument();
    const sent = vi.mocked(sendExamSubmission).mock.calls[0][1];
    expect(sent.startedAt).toBeGreaterThan(anHourAgo);
    expect(sent.finishedAt).toBe(sent.startedAt);
  });
  it('shows papers the teacher published once they arrive, and lets the student retry a failed download', async () => {
    vi.mocked(loadAllGrade10Titles).mockResolvedValue({ test1: 'Practice Test 1', test2: 'Practice Test 2' });
    vi.mocked(loadGrade10Test).mockRejectedValueOnce(new Error('offline'));
    render(<MemoryRouter><Grade10TestsPage /></MemoryRouter>);
    expect(await screen.findByRole('button', { name: /Practice Test 2/ })).toBeInTheDocument();
    expect(loadGrade10Test).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Practice Test 1/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Chưa tải được đề');
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByRole('button', { name: 'Bắt đầu làm bài' })).toBeInTheDocument();
    expect(loadGrade10Test).toHaveBeenCalledWith('test1');
  });
});
