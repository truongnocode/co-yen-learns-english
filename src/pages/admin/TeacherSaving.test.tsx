import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useEffect, useState, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import NoteSheet from '@/components/admin/NoteSheet';
import { REVIEW_SAVED, TeacherContext, type TeacherState } from '@/components/admin/teacherContext';
import { SERVER_WAIT_MS } from '@/lib/within';
import ImportExamPage from './ImportExam';
import { StudentResultDetail } from './StudentResults';
import TeacherGrading from './TeacherGrading';
import VideoLessonReviewPage from './VideoLessonReview';
import VideoLessonsAdminPage from './VideoLessons';

const mock = vi.hoisted(() => ({ note: vi.fn(), loadNote: vi.fn(), review: vi.fn(), video: vi.fn(), addVideo: vi.fn(), videos: vi.fn(), paper: vi.fn(), toast: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'teacher', email: 'teacher@example.com' } }) }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: mock.toast }) }));
vi.mock('@/lib/firebase', () => ({ auth: {}, db: {} }));
vi.mock('@/lib/teacherNotes', async (original) => ({ ...await original<typeof import('@/lib/teacherNotes')>(), loadTeacherNote: mock.loadNote, saveTeacherNote: mock.note }));
vi.mock('@/lib/examSubmissions', async (original) => ({
  ...await original<typeof import('@/lib/examSubmissions')>(),
  loadSubmission: async () => submission, loadTeacherReview: async () => null, saveTeacherReview: mock.review,
  watchSubmission: (_id: string, receive: (row: unknown) => void) => { receive(submission); return () => {}; },
}));
vi.mock('@/lib/videoLessons', () => ({ getVideoLesson: async () => lesson, saveVideoLessonReview: mock.video, importVideoLesson: mock.addVideo, listVideoLessons: mock.videos }));
vi.mock('@/lib/api-client', () => ({
  importExam: async () => ({ exam: { title: 'Đề 01', grade: 9, partA: { questions: [] }, partB: {} }, attempts: 1 }),
  importSgkUnit: vi.fn(), saveImportResult: mock.paper,
}));

const submission = {
  id: 'a1', version: 1, uid: 's1', studentName: 'Minh Anh', className: '9A', grade: 9, examId: 'paper1', examTitle: 'Đề 01', mode: 'test', startedAt: 1000, finishedAt: 61000, correct: 0, total: 0, manual: 1, score: 0,
  questions: [{ id: 'q1', number: '1', section: 'Writing', prompt: 'Write.', context: '', options: [], answer: 'My friend is kind.', expected: [], status: 'manual' }],
};
const part = (text: string) => ({ text, start: 0, end: 1 });
const lesson = { id: 'v1', title: 'Hello', lines: [{ id: 'l0', start: 0, end: 2, text: 'good morning', vi: 'chào buổi sáng', rhythmChunks: [part('good'), part('morning')] }] };

/** A Firestore write while offline: it neither succeeds nor fails until the connection returns. */
const pending = () => { let arrive = () => {}; const work = new Promise<void>(resolve => { arrive = resolve; }); return { work, arrive }; };
const settle = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));
const open = async (ui: ReactNode, path = '/') => {
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter></QueryClientProvider>);
  await settle();
};
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = async (name: string | RegExp) => { fireEvent.click(button(name)); await settle(); };
const type = (name: string | RegExp, value: string) => fireEvent.change(screen.getByRole('textbox', { name }), { target: { value } });

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  mock.videos.mockResolvedValue([]);
  mock.loadNote.mockResolvedValue(null);
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); vi.resetAllMocks(); });

describe('a note to a grade', () => {
  it('stops waiting, keeps the text and can be sent again', async () => {
    mock.note.mockReturnValueOnce(pending().work).mockResolvedValueOnce(undefined);
    await open(<NoteSheet grade={9} open onOpenChange={() => {}} />);
    type('Lời cô dặn', 'Làm Đề 07 nhé.');
    await press('Gửi lớp 9');
    expect(button('Đang gửi…')).toBeDisabled();
    await settle(SERVER_WAIT_MS);
    expect(screen.getByRole('status')).toHaveTextContent('Chưa gửi được vì mạng yếu.');
    expect(screen.getByRole('textbox')).toHaveValue('Làm Đề 07 nhé.');
    await press('Gửi lớp 9');
    expect(screen.getByRole('status')).toHaveTextContent('Đã gửi.');
    expect(screen.getByRole('textbox')).toHaveValue('Làm Đề 07 nhé.');
  });
});

describe('a note that is slow in either direction', () => {
  it('keeps what the teacher types when the old note loads late', async () => {
    const old = pending();
    mock.loadNote.mockReturnValue(old.work.then(() => ({ text: 'Lời dặn cũ', updatedAt: Date.now() })));
    await open(<NoteSheet grade={9} open onOpenChange={() => {}} />);
    // The box is closed while the note loads; a load paused by the browser leaves it open.
    fireEvent.change(screen.getByRole('textbox', { name: 'Lời cô dặn' }), { target: { value: 'Lời dặn mới' } });
    old.arrive(); await settle();
    expect(screen.getByRole('textbox')).toHaveValue('Lời dặn mới');
  });
  it('says so when the note arrives late', async () => {
    const write = pending();
    mock.note.mockReturnValue(write.work);
    await open(<NoteSheet grade={9} open onOpenChange={() => {}} />);
    type('Lời cô dặn', 'Làm Đề 07 nhé.');
    await press('Gửi lớp 9');
    await settle(SERVER_WAIT_MS);
    write.arrive(); await settle();
    expect(screen.getByRole('status')).toHaveTextContent('Đã gửi.');
  });
});

describe('a review on the result page', () => {
  it('stops waiting, keeps the text and reports the review once it arrives', async () => {
    const write = pending(); const heard = vi.fn();
    mock.review.mockReturnValue(write.work);
    window.addEventListener(REVIEW_SAVED, heard);
    await open(<Routes><Route path="/r/:resultId" element={<StudentResultDetail />} /></Routes>, '/r/a1');
    type('Nhận xét', 'Em viết rõ ý.');
    await press('Lưu nhận xét');
    await settle(SERVER_WAIT_MS);
    expect(screen.getByRole('alert')).toHaveTextContent('Chưa lưu được nhận xét.');
    expect(screen.queryByRole('button', { name: 'Tải lại' })).not.toBeInTheDocument();
    expect(button('Lưu nhận xét')).toBeEnabled();
    expect(screen.getByRole('textbox', { name: 'Nhận xét' })).toHaveValue('Em viết rõ ý.');
    expect(heard).not.toHaveBeenCalled();
    write.arrive(); await settle();
    expect(heard).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Đã lưu nhận xét.');
    window.removeEventListener(REVIEW_SAVED, heard);
  });
});

describe('changes made while a save is on its way', () => {
  it('does not call a review saved when the teacher typed more', async () => {
    const write = pending();
    mock.review.mockReturnValue(write.work);
    await open(<Routes><Route path="/r/:resultId" element={<StudentResultDetail />} /></Routes>, '/r/a1');
    type('Nhận xét', 'Tốt.');
    await press('Lưu nhận xét');
    type('Nhận xét', 'Tốt. Viết dài hơn nhé.');
    write.arrive(); await settle();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(button('Lưu nhận xét')).toBeEnabled();
  });
  it('keeps the save button for rhythm marks changed after pressing save', async () => {
    const write = pending();
    mock.video.mockReturnValue(write.work);
    await open(<Routes><Route path="/v/:lessonId" element={<VideoLessonReviewPage />} /></Routes>, '/v/v1');
    await press(/Đang ngắt ngắn/);
    await press('Lưu thay đổi');
    await press(/Đang ngắt dài/);
    write.arrive(); await settle();
    expect(button('Lưu thay đổi')).toBeEnabled();
  });
});

describe('the grading queue', () => {
  const Queue = ({ others = [] as string[] }) => {
    const [waiting, setWaiting] = useState(() => ['Minh Anh', ...others].map((studentName, i) => ({ ...submission, id: `a${i + 1}`, studentName, at: 61000 - i })));
    useEffect(() => {
      const saved = (event: Event) => setWaiting(rows => rows.filter(row => row.id !== (event as CustomEvent<string>).detail));
      window.addEventListener(REVIEW_SAVED, saved);
      return () => window.removeEventListener(REVIEW_SAVED, saved);
    }, []);
    return <TeacherContext.Provider value={{ rows: [], waiting, unchecked: 0, loadedAt: 0 } as unknown as TeacherState}><TeacherGrading /></TeacherContext.Provider>;
  };
  it('stops waiting, and the paper leaves the queue once the review arrives', async () => {
    const write = pending();
    mock.review.mockReturnValue(write.work);
    await open(<Queue />);
    await press('8');
    await press('Lưu bài này');
    expect(button('Đang lưu…')).toBeDisabled();
    await settle(SERVER_WAIT_MS);
    expect(screen.getByRole('alert')).toHaveTextContent('Chưa lưu được.');
    expect(button('Lưu bài này')).toBeEnabled();
    expect(button('8')).toHaveAttribute('aria-pressed', 'true');
    write.arrive(); await settle();
    expect(screen.queryByRole('link', { name: 'Minh Anh' })).not.toBeInTheDocument();
  });
  it('keeps a paper the teacher came back to and changed', async () => {
    const write = pending();
    mock.review.mockReturnValue(write.work);
    await open(<Queue others={['Gia Bảo']} />);
    await press('8');
    await press('Lưu, sang bài tiếp');
    await settle(SERVER_WAIT_MS);
    await press('Để sau');
    expect(screen.getByRole('link', { name: 'Gia Bảo' })).toBeInTheDocument();
    await press('Để sau');
    type('Lời cô', 'Viết dài hơn nhé.');
    write.arrive(); await settle();
    expect(screen.getByRole('link', { name: 'Minh Anh' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Lời cô' })).toHaveValue('Viết dài hơn nhé.');
  });
  it('does not blame the connection when the server refuses', async () => {
    mock.review.mockRejectedValue(Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' }));
    await open(<Queue />);
    await press('8');
    await press('Lưu bài này');
    expect(screen.getByRole('alert')).toHaveTextContent('Chưa lưu được. Máy chủ không nhận. Thử lại sau nhé.');
  });
  it('keeps the paper when the teacher changed the review after pressing save', async () => {
    const write = pending();
    mock.review.mockReturnValueOnce(write.work).mockResolvedValueOnce(undefined);
    await open(<Queue />);
    await press('8');
    await press('Lưu bài này');
    await settle(SERVER_WAIT_MS);
    type('Lời cô', 'Viết dài hơn nhé.');
    write.arrive(); await settle();
    expect(screen.getByRole('textbox', { name: 'Lời cô' })).toHaveValue('Viết dài hơn nhé.');
    await press('Lưu bài này');
    expect(mock.review).toHaveBeenLastCalledWith('a1', expect.objectContaining({ comment: 'Viết dài hơn nhé.', writingScore: 8 }));
    expect(screen.getByText('Cô đã chấm xong 1 bài. Hết hàng chờ rồi!')).toBeInTheDocument();
  });
});

describe('video lessons', () => {
  it('stops waiting for the rhythm marks and keeps the changes', async () => {
    mock.video.mockReturnValue(pending().work);
    await open(<Routes><Route path="/v/:lessonId" element={<VideoLessonReviewPage />} /></Routes>, '/v/v1');
    await press(/Đang ngắt ngắn/);
    await press('Lưu thay đổi');
    await settle(SERVER_WAIT_MS);
    expect(mock.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Chưa lưu được', description: 'Máy chủ chưa trả lời. Kiểm tra mạng rồi bấm lại nhé.' }));
    expect(button('Lưu thay đổi')).toBeEnabled();
    expect(button(/Đang ngắt dài/)).toBeInTheDocument();
  });
  it('gives up on the whole file after the first lesson gets no answer', async () => {
    mock.addVideo.mockReturnValue(pending().work);
    await open(<VideoLessonsAdminPage />);
    const file = Object.assign(new File([], 'bai.json'), { text: async () => JSON.stringify([{ videoId: 'v1' }, { videoId: 'v2' }]) });
    fireEvent.change(screen.getByLabelText('File bài video'), { target: { files: [file] } });
    await settle();
    expect(button('Đang thêm…')).toBeDisabled();
    await settle(SERVER_WAIT_MS);
    expect(button('Thêm bài từ file')).toBeEnabled();
    expect(mock.addVideo).toHaveBeenCalledTimes(1);
    expect(mock.videos).toHaveBeenCalledTimes(1);
    expect(mock.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Chưa nhập được bài nào' }));
  });
  it('does not reload the list when the connection drops half way', async () => {
    mock.addVideo.mockResolvedValueOnce('v1').mockReturnValue(pending().work);
    await open(<VideoLessonsAdminPage />);
    const file = Object.assign(new File([], 'bai.json'), { text: async () => JSON.stringify([{ videoId: 'v1' }, { videoId: 'v2' }]) });
    fireEvent.change(screen.getByLabelText('File bài video'), { target: { files: [file] } });
    await settle(); await settle(SERVER_WAIT_MS);
    expect(mock.videos).toHaveBeenCalledTimes(1);
    expect(mock.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Đã nhập 1/2 bài học' }));
  });
});

describe('an imported paper', () => {
  it('stops waiting, keeps the paper on screen, and closes it once the save arrives', async () => {
    const write = pending();
    mock.paper.mockReturnValue(write.work);
    await open(<ImportExamPage />);
    fireEvent.change(document.querySelector('input[type=file]')!, { target: { files: [new File(['x'], 'de.pdf')] } });
    await press('Đọc file');
    await press('Lưu đề');
    await settle(SERVER_WAIT_MS);
    expect(mock.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Chưa lưu được', description: 'Máy chủ chưa trả lời. Kiểm tra mạng rồi bấm lại nhé.' }));
    expect(button('Lưu đề')).toBeEnabled();
    write.arrive(); await settle();
    expect(mock.toast).toHaveBeenLastCalledWith({ title: 'Đã lưu đề' });
    expect(screen.queryByRole('button', { name: 'Lưu đề' })).not.toBeInTheDocument();
  });
  it('stays on screen when it was edited before the save arrived', async () => {
    const write = pending();
    mock.paper.mockReturnValue(write.work);
    await open(<ImportExamPage />);
    fireEvent.change(document.querySelector('input[type=file]')!, { target: { files: [new File(['x'], 'de.pdf')] } });
    await press('Đọc file');
    await press('Lưu đề');
    await settle(SERVER_WAIT_MS);
    const details = screen.getByLabelText('Nội dung chi tiết của đề') as HTMLTextAreaElement;
    fireEvent.change(details, { target: { value: details.value.replace('Đề 01', 'Đề 02') } });
    write.arrive(); await settle();
    expect(mock.toast).toHaveBeenLastCalledWith(expect.objectContaining({ title: 'Đã lưu bản trước khi cô sửa' }));
    expect(button('Lưu đề')).toBeEnabled();
  });
});
