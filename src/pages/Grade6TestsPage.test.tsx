import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Grade6TestsPage from './Grade6TestsPage';
import { studentAttemptKey } from '@/lib/examSubmissions';
import { attemptKey, type Grade6Exam } from '@/lib/grade6Exam';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'student-test' }, profile: null, loading: false }) }));
vi.mock('@/lib/examSubmissions', async importOriginal => ({ ...await importOriginal<typeof import('@/lib/examSubmissions')>(), sendExamSubmission: vi.fn().mockResolvedValue(undefined), queueExamProgress: vi.fn(), sendExamProgress: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/components/PageShell', () => ({ default: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
const fixture: Grade6Exam = {
  id: 'vedec-2026-01', number: 1, title: 'Đề 01', subtitle: 'Tiếng Anh 6', audio: [],
  sections: [{ id: 's1', title: 'LISTENING', part: 'LISTENING', introHtml: '', questions: [
    { id: 'q1', number: '1', kind: 'tf', html: '<p>A listening statement.</p>', answers: ['T'], options: ['T', 'F'] },
    { id: 'q2', number: '2', kind: 'text', html: '<p>Fill in the blank.</p>', answers: ['are not'] },
    { id: 'q3', number: '3', kind: 'manual', html: '<p>Write about your house.</p>', answers: [] },
  ] }],
};
function mount(mode = 'practice') {
  return render(<MemoryRouter initialEntries={[`/grade/6/tests/vedec-2026-01?mode=${mode}`]}><Routes><Route path="/grade/6/tests/:examId" element={<Grade6TestsPage />} /></Routes></MemoryRouter>);
}
const student = { studentName: 'Test Student', className: '6A Test' };
const studentKey = (id: string, mode: 'test' | 'practice') => studentAttemptKey(attemptKey(id, mode), student);
async function enter() { fireEvent.click(await screen.findByRole('button', { name: /^(Bắt đầu làm bài|Tiếp tục làm bài|Xem bài đã nộp)$/ })); }
beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('coyen:exam-student', JSON.stringify({ studentName: 'Test Student', className: '6A Test' }));
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, headers: { get: () => 'application/json' }, json: async () => fixture }));
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('exam modes', () => {
  it('requires identity before revealing questions and keeps two students separate on one device', async () => {
    localStorage.clear(); mount('test');
    const start = await screen.findByRole('button', { name: 'Bắt đầu làm bài' });
    expect(start).toBeDisabled(); expect(screen.queryByRole('article')).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Họ và tên học sinh' }), { target: { value: 'Minh Anh' } });
    expect(start).toBeDisabled();
    fireEvent.change(screen.getByRole('textbox', { name: 'Lớp / nhóm học' }), { target: { value: '6A1' } });
    fireEvent.click(start);
    fireEvent.click(within(screen.getByRole('article', { name: 'Câu 1' })).getByRole('button', { name: 'T · Đúng' }));
    fireEvent.click(screen.getByRole('button', { name: 'Đổi học sinh' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Họ và tên học sinh' }), { target: { value: 'Hoàng Nam' } });
    fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu làm bài' }));
    expect(screen.getByText('Đã làm 0/3 câu / bài')).toBeInTheDocument();
    fireEvent.click(within(screen.getByRole('article', { name: 'Câu 1' })).getByRole('button', { name: 'F · Sai' }));
    fireEvent.click(screen.getByRole('button', { name: 'Đổi học sinh' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Họ và tên học sinh' }), { target: { value: 'Minh Anh' } });
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục làm bài' }));
    expect(within(screen.getByRole('article', { name: 'Câu 1' })).getByRole('button', { name: 'T · Đúng' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Đã làm 1/3 câu / bài')).toBeInTheDocument();
  });
  it('lets a student with a saved attempt start over from the first screen', async () => {
    localStorage.setItem(studentKey('vedec-2026-01', 'practice'), JSON.stringify({ answers: { q1: 'T' }, checked: ['q1'], submitted: false, startedAt: 1 }));
    mount();
    expect(await screen.findByText('Có bài đang làm: đã trả lời 1 câu. Em có thể tiếp tục hoặc làm lại từ đầu.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Làm lại từ đầu' }));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Làm lại từ đầu' }));
    expect(screen.getByText('Đã làm 0/3 câu / bài')).toBeInTheDocument();
    expect(within(screen.getByRole('article', { name: 'Câu 1' })).getByRole('button', { name: 'T · Đúng' })).toHaveAttribute('aria-pressed', 'false');
    expect(JSON.parse(localStorage.getItem(studentKey('vedec-2026-01', 'practice'))!).answers).toEqual({});
  });
  it('compacts printed rewrite blanks while keeping grading, input labels and saved answers', async () => {
    const compact: Grade6Exam = { ...fixture, sections: [{ ...fixture.sections[0], questions: [
      { id: 'q2', number: '33', kind: 'text', html: '<p>Question 33: There are many flowers in our garden.</p><p>=&gt; Our\n garden__________________________________________________________.</p>', answers: ['has many flowers'] },
      { id: 'q4', number: '34', kind: 'text', html: '<p>They (be) __________ (play) __________.</p>', answers: ['are / playing'] },
    ] }] };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, headers: { get: () => 'application/json' }, json: async () => compact }));
    mount(); await enter();
    const article = await screen.findByRole('article', { name: 'Câu 33' });
    expect(within(article).getByText('=> Our garden ____.')).toBeInTheDocument();
    expect(within(article).queryByText(/cách nhau bằng dấu/)).not.toBeInTheDocument();
    expect(within(screen.getByRole('article', { name: 'Câu 34' })).getByText(/cách nhau bằng dấu/)).toBeInTheDocument();
    fireEvent.change(within(article).getByRole('textbox', { name: 'Câu trả lời của em' }), { target: { value: 'has many flowers' } });
    fireEvent.click(within(article).getByRole('button', { name: 'Kiểm tra câu này' }));
    expect(within(article).getByText('✓ Chính xác!')).toBeInTheDocument();
    expect(localStorage.getItem(studentKey(fixture.id, 'practice'))).toContain('has many flowers');
  });
  it('makes the full reflowed option clickable without duplicating its text or changing grading', async () => {
    const compact = { ...fixture, sections: [{ ...fixture.sections[0], questions: [{ id: 'q1', number: '1', kind: 'choice', html: '<p>Choose the answer.</p><p>A. first</p><p>B. second</p><p>C. third</p><p>D. fourth</p>', answers: ['B'], options: ['A', 'B', 'C', 'D'] }] }] };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, headers: { get: () => 'application/json' }, json: async () => compact }));
    mount(); await enter();
    const article = await screen.findByRole('article', { name: 'Câu 1' });
    expect(within(article).getAllByText('B. second')).toHaveLength(1);
    fireEvent.click(within(article).getByText('B. second'));
    expect(within(article).getByRole('button', { name: 'B' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(article).getByText('✓ Chính xác!')).toBeInTheDocument();
  });
  it('cancels the result focus task when the learner leaves immediately after submitting', async () => {
    const view = mount('test'); await enter();
    await screen.findByRole('article', { name: 'Câu 1' });
    vi.useFakeTimers();
    try {
      fireEvent.click(screen.getByRole('button', { name: 'Nộp bài và xem kết quả' }));
      fireEvent.click(screen.getByRole('button', { name: /^Nộp bài$/ }));
      view.unmount();
      const lookup = vi.spyOn(document, 'getElementById');
      vi.advanceTimersByTime(100);
      expect(lookup).not.toHaveBeenCalledWith('exam-result');
    } finally { vi.useRealTimers(); }
  });
  it.each([{ grade: 8 as const, last: 17 }, { grade: 9 as const, last: 16 }])('opens the last grade $grade paper in test mode and saves it separately', async ({ grade, last }) => {
    const grade8 = { ...fixture, id: `vedec-g${grade}-2026-${last}`, subtitle: `Tiếng Anh ${grade}` };
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, headers: { get: () => 'application/json' }, json: async () => grade8 });
    vi.stubGlobal('fetch', fetchMock);
    render(<MemoryRouter initialEntries={[`/grade/${grade}/tests/vedec-g${grade}-2026-${last}?mode=test`]}><Routes><Route path="/grade/:grade/tests/:examId" element={<Grade6TestsPage grade={grade} />} /></Routes></MemoryRouter>); await enter();
    expect(await screen.findByText(`Tiếng Anh ${grade}`)).toBeInTheDocument();
    expect(fetchMock.mock.calls[0][0]).toBe(`/data/grade${grade}-midterm/vedec-g${grade}-2026-${last}.json`);
    expect(fetchMock.mock.calls[0][1].cache).toBe('no-cache');
    const first = screen.getByRole('article', { name: 'Câu 1' });
    fireEvent.click(within(first).getByRole('button', { name: 'T · Đúng' }));
    expect(screen.queryByText('✓ Chính xác!')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Chọn đề khác' })).toHaveAttribute('href', `/grade/${grade}/tests`);
    expect(localStorage.getItem(studentKey(grade8.id, 'test'))).toContain('"q1":"T"');
    expect(localStorage.getItem(studentKey(grade8.id, 'practice'))).toBeNull();
  });
  it('loads grade 7 data, links back to grade 7, and seeks shared recordings to the matching task', async () => {
    const grade7: Grade6Exam = {
      ...fixture, id: 'vedec-g7-2026-01', subtitle: 'Tiếng Anh 7',
      audio: [{ title: 'Bản ghi đầy đủ', src: '/shared.mp3', duration: 300, sourceName: 'source.mp3', sectionIds: ['s1'] }],
      sections: [{ ...fixture.sections[0], audioStart: 173 }],
    };
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, headers: { get: () => 'application/json' }, json: async () => grade7 });
    vi.stubGlobal('fetch', fetchMock);
    render(<MemoryRouter initialEntries={['/grade/7/tests/vedec-g7-2026-01?mode=practice']}><Routes><Route path="/grade/7/tests/:examId" element={<Grade6TestsPage grade={7} />} /></Routes></MemoryRouter>); await enter();
    expect(await screen.findByText('Tiếng Anh 7')).toBeInTheDocument();
    expect(fetchMock.mock.calls[0][0]).toBe('/data/grade7-midterm/vedec-g7-2026-01.json');
    expect(screen.getByRole('link', { name: 'Chọn đề khác' })).toHaveAttribute('href', '/grade/7/tests');
    const audio = document.querySelector('audio')!;
    fireEvent.loadedMetadata(audio);
    expect(audio.currentTime).toBe(173);
    fireEvent.click(within(screen.getByRole('article', { name: 'Câu 1' })).getByRole('button', { name: 'T · Đúng' }));
    expect(screen.getByText('✓ Chính xác!')).toBeInTheDocument();
    expect(localStorage.getItem(studentKey(grade7.id, 'practice'))).toContain('"q1":"T"');
    expect(localStorage.getItem(studentKey(fixture.id, 'practice'))).toBeNull();
  });
  it('places progress above the matching listening players, including shared full recordings', async () => {
    const listening: Grade6Exam = {
      ...fixture,
      audio: [
        { title: 'Bài nghe 1', src: '/first.mp3', duration: 60, sourceName: 'first.mp3' },
        { title: 'Bài nghe 2', src: '/second.mp3', duration: 90, sourceName: 'second.mp3' },
      ],
      sections: [
        { ...fixture.sections[0], title: 'Listening I', questions: [fixture.sections[0].questions[0]] },
        { ...fixture.sections[0], id: 's2', title: 'Listening II', questions: [fixture.sections[0].questions[1]] },
        { ...fixture.sections[0], id: 's3', title: 'Writing', part: 'WRITING', questions: [fixture.sections[0].questions[2]] },
      ],
    };
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => ({ ok: true, headers: { get: () => 'application/json' }, json: async () => listening })));
    const view = mount(); await enter();
    const progress = await screen.findByText('Đã làm 0/3 câu / bài');
    const first = document.querySelector('#s1 audio')!;
    expect(first).toHaveAttribute('src', '/first.mp3');
    expect(document.querySelector('#s2 audio')).toHaveAttribute('src', '/second.mp3');
    expect(document.querySelector('#s3 audio')).toBeNull();
    expect(progress.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    view.unmount();
    listening.audio = [listening.audio[0]];
    mount(); await enter();
    await screen.findByText('Listening II');
    expect(document.querySelector('#s1 audio')).toHaveAttribute('src', '/first.mp3');
    expect(document.querySelector('#s2 audio')).toHaveAttribute('src', '/first.mp3');
    expect(document.querySelector('#s1 audio')?.id).not.toBe(document.querySelector('#s2 audio')?.id);
  });
  it('gives immediate choice feedback, checks typed answers on request, and resumes after reload', async () => {
    const view = mount(); await enter();
    const first = await screen.findByRole('article', { name: 'Câu 1' });
    fireEvent.click(within(first).getByRole('button', { name: 'T · Đúng' }));
    expect(within(first).getByText('✓ Chính xác!')).toBeInTheDocument();
    expect(within(first).getByRole('button', { name: 'F · Sai' })).toBeDisabled();
    const second = screen.getByRole('article', { name: 'Câu 2' });
    fireEvent.change(within(second).getByRole('textbox'), { target: { value: "aren't" } });
    expect(within(second).queryByText('✓ Chính xác!')).not.toBeInTheDocument();
    fireEvent.click(within(second).getByRole('button', { name: 'Kiểm tra câu này' }));
    expect(within(second).getByText('✓ Chính xác!')).toBeInTheDocument();
    view.unmount(); mount(); await enter();
    expect(await screen.findAllByText('✓ Chính xác!')).toHaveLength(2);
  });
  it('hides feedback until confirmed submission, allows changes, and separates mode progress', async () => {
    localStorage.setItem(attemptKey(fixture.id, 'practice'), JSON.stringify({ answers: { q1: 'T' }, checked: ['q1'], submitted: true, startedAt: Date.now() }));
    mount('test'); await enter();
    const first = await screen.findByRole('article', { name: 'Câu 1' });
    fireEvent.click(within(first).getByRole('button', { name: 'F · Sai' }));
    fireEvent.click(within(first).getByRole('button', { name: 'T · Đúng' }));
    expect(screen.queryByText(/Đáp án:/)).not.toBeInTheDocument();
    expect(screen.queryByText('✓ Chính xác!')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Nộp bài và xem kết quả' }));
    fireEvent.click(screen.getByRole('button', { name: 'Quay lại' }));
    expect(screen.queryByText('Em đã hoàn thành!')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Nộp bài và xem kết quả' }));
    fireEvent.click(screen.getByRole('button', { name: /^Nộp bài$/ }));
    expect(await screen.findByText('Đúng 1/2 câu chấm tự động')).toBeInTheDocument();
    expect(screen.getByText('1 câu / bài cần tự đối chiếu hoặc nhờ cô chấm, không tính trong điểm trên. Đây là kết quả phần tự động, chưa phải điểm toàn bộ đề gốc.')).toBeInTheDocument();
  });
});

describe('November 2026 collection', () => {
  const nov: Grade6Exam = {
    ...fixture, id: 'ck1-g8-2026-03', title: 'Đề 03', subtitle: 'Tiếng Anh 8 · Cuối học kỳ I · Đề tháng 11/2026',
    scopeHtml: '<ul><li>Unit 4–6</li></ul>',
    audio: [{ title: 'Bài nghe 1', src: '/data/grade8-ck1-2026/audio/ck1-g8-2026-03-1.mp3', duration: 60, sourceName: 'Task 1.mp3', sectionIds: ['s1'], transcript: 'Speaker A: Vy lives near the market.' }],
    sections: [{ ...fixture.sections[0], questions: [
      { ...fixture.sections[0].questions[0], explanation: '<p>Trong bài nghe: <em>Vy lives near the market.</em></p>' },
      { ...fixture.sections[0].questions[1], explanation: '<p>Phủ định của <strong>are</strong> là <strong>are not</strong>.</p>' },
    ] }],
  };
  const open = (mode: string) => render(<MemoryRouter initialEntries={[`/grade/8/de-thang-11-2026/ck1-g8-2026-03?mode=${mode}`]}><Routes><Route path="/grade/8/de-thang-11-2026/:examId" element={<Grade6TestsPage grade={8} collection="nov2026" />} /></Routes></MemoryRouter>);
  it('loads its own folder, links back to its catalog and reveals explanations and the transcript only after answering', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, headers: { get: () => 'application/json' }, json: async () => nov });
    vi.stubGlobal('fetch', fetchMock);
    open('practice'); await enter();
    expect(fetchMock.mock.calls[0][0]).toBe('/data/grade8-ck1-2026/ck1-g8-2026-03.json');
    expect(await screen.findByRole('heading', { name: 'Đề 03 · Cuối kỳ I' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Chọn đề khác' })).toHaveAttribute('href', '/grade/8/de-thang-11-2026');
    expect(screen.getByText('Nội dung kiểm tra của đề')).toBeInTheDocument();
    expect(screen.queryByText('Giải thích')).not.toBeInTheDocument();
    expect(screen.queryByText('Xem lời bài nghe')).not.toBeInTheDocument();
    fireEvent.click(within(screen.getByRole('article', { name: 'Câu 1' })).getByRole('button', { name: 'T · Đúng' }));
    expect(within(screen.getByRole('article', { name: 'Câu 1' })).getByText('Giải thích')).toBeInTheDocument();
    expect(screen.queryByText('Xem lời bài nghe')).not.toBeInTheDocument();
    const second = screen.getByRole('article', { name: 'Câu 2' });
    fireEvent.change(within(second).getByRole('textbox'), { target: { value: 'are not' } });
    fireEvent.click(within(second).getByRole('button', { name: 'Kiểm tra câu này' }));
    expect(within(second).getByText('Giải thích')).toBeInTheDocument();
    expect(screen.getByText('Xem lời bài nghe')).toBeInTheDocument();
    expect(localStorage.getItem(studentKey(nov.id, 'practice'))).toContain('"q1":"T"');
    expect(attemptKey(nov.id, 'practice')).toBe('coyen:grade8:v1:ck1-g8-2026-03:practice');
  });
  it('rejects paper numbers outside the collection', async () => {
    render(<MemoryRouter initialEntries={['/grade/8/de-thang-11-2026/ck1-g8-2026-16?mode=test']}><Routes><Route path="/grade/8/de-thang-11-2026/:examId" element={<Grade6TestsPage grade={8} collection="nov2026" />} /></Routes></MemoryRouter>);
    expect(await screen.findByText('Không tìm thấy đề này.')).toBeInTheDocument();
  });
  it('labels submitted results with the collection so rankings do not mix papers', async () => {
    const { sendExamSubmission } = await import('@/lib/examSubmissions');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, headers: { get: () => 'application/json' }, json: async () => nov }));
    open('test'); await enter();
    await screen.findByRole('article', { name: 'Câu 1' });
    fireEvent.click(screen.getByRole('button', { name: 'Nộp bài và xem kết quả' }));
    fireEvent.click(screen.getByRole('button', { name: /^Nộp bài$/ }));
    expect(await screen.findByText('Xem lời bài nghe')).toBeInTheDocument();
    await vi.waitFor(() => expect(sendExamSubmission).toHaveBeenCalled());
    expect(vi.mocked(sendExamSubmission).mock.calls.at(-1)![1]).toMatchObject({ examId: 'ck1-g8-2026-03', examTitle: 'Tháng 11/2026 · Đề 03', grade: 8 });
  });
});
