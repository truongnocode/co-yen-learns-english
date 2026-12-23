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
// Mỗi màn một câu: các câu khác mở qua «Bản đồ câu hỏi».
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const openMap = () => click('Bản đồ câu hỏi');
const openQuestion = (no: number) => { openMap(); click(new RegExp(`^Câu ${no}, `)); };
const seeAll = () => { openMap(); click('Xem cả đề'); };
const close = () => click('Đóng');
const progress = (text: string) => { openMap(); expect(screen.getByText(text)).toBeInTheDocument(); close(); };
const changeStudent = () => { click('Thoát, bài đã được lưu'); click('Đổi học sinh'); };
const submit = () => { openMap(); click('Nộp bài'); click('Nộp bài'); };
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
    changeStudent();
    fireEvent.change(screen.getByRole('textbox', { name: 'Họ và tên học sinh' }), { target: { value: 'Hoàng Nam' } });
    fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu làm bài' }));
    progress('Đã làm 0/3 câu / bài');
    fireEvent.click(within(screen.getByRole('article', { name: 'Câu 1' })).getByRole('button', { name: 'F · Sai' }));
    changeStudent();
    fireEvent.change(screen.getByRole('textbox', { name: 'Họ và tên học sinh' }), { target: { value: 'Minh Anh' } });
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục làm bài' }));
    openQuestion(1);
    expect(within(screen.getByRole('article', { name: 'Câu 1' })).getByRole('button', { name: 'T · Đúng' })).toHaveAttribute('aria-pressed', 'true');
    progress('Đã làm 1/3 câu / bài');
  });
  it('lets a student with a saved attempt start over from the first screen', async () => {
    localStorage.setItem(studentKey('vedec-2026-01', 'practice'), JSON.stringify({ answers: { q1: 'T' }, checked: ['q1'], submitted: false, startedAt: 1 }));
    mount();
    expect(await screen.findByText('Có bài đang làm: đã trả lời 1 câu. Em có thể tiếp tục hoặc làm lại từ đầu.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Làm lại từ đầu' }));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Làm lại từ đầu' }));
    progress('Đã làm 0/3 câu / bài');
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
    fireEvent.change(within(article).getByRole('textbox', { name: 'Câu trả lời của em' }), { target: { value: 'has many flowers' } });
    fireEvent.click(within(article).getByRole('button', { name: 'Kiểm tra câu này' }));
    expect(within(article).getByText('✓ Chính xác!')).toBeInTheDocument();
    expect(localStorage.getItem(studentKey(fixture.id, 'practice'))).toContain('has many flowers');
    click('Câu tiếp');
    expect(within(screen.getByRole('article', { name: 'Câu 34' })).getByText(/cách nhau bằng dấu/)).toBeInTheDocument();
  });
  it('makes the full reflowed option clickable without duplicating its text or changing grading', async () => {
    const compact = { ...fixture, sections: [{ ...fixture.sections[0], questions: [{ id: 'q1', number: '1', kind: 'choice', html: '<p>Choose the answer.</p><p>A. first</p><p>B. second</p><p>C. third</p><p>D. fourth</p>', answers: ['B'], options: ['A', 'B', 'C', 'D'] }] }] };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, headers: { get: () => 'application/json' }, json: async () => compact }));
    mount(); await enter();
    const article = await screen.findByRole('article', { name: 'Câu 1' });
    // The printed «B.» is dropped because the letter is already on the ornament.
    expect(within(article).getAllByText('second')).toHaveLength(1);
    expect(within(article).queryByText('B. second')).not.toBeInTheDocument();
    fireEvent.click(within(article).getByText('second'));
    expect(within(article).getByRole('button', { name: 'B' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(article).getByText('✓ Chính xác!')).toBeInTheDocument();
  });
  it('cancels the result focus task when the learner leaves immediately after submitting', async () => {
    const view = mount('test'); await enter();
    await screen.findByRole('article', { name: 'Câu 1' });
    vi.useFakeTimers();
    try {
      submit();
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
    click('Thoát, bài đã được lưu');
    expect(screen.getByText(`Tiếng Anh ${grade}`)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Chọn đề khác' })).toHaveAttribute('href', `/grade/${grade}/tests`);
    click('Làm tiếp');
    expect(fetchMock.mock.calls[0][0]).toBe(`/data/grade${grade}-midterm/vedec-g${grade}-2026-${last}.json`);
    expect(fetchMock.mock.calls[0][1].cache).toBe('no-cache');
    const first = screen.getByRole('article', { name: 'Câu 1' });
    fireEvent.click(within(first).getByRole('button', { name: 'T · Đúng' }));
    expect(screen.queryByText('✓ Chính xác!')).not.toBeInTheDocument();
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
    click('Thoát, bài đã được lưu');
    expect(screen.getByText('Tiếng Anh 7')).toBeInTheDocument();
    expect(fetchMock.mock.calls[0][0]).toBe('/data/grade7-midterm/vedec-g7-2026-01.json');
    expect(screen.getByRole('link', { name: 'Chọn đề khác' })).toHaveAttribute('href', '/grade/7/tests');
    click('Làm tiếp');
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
    seeAll();
    const progress = screen.getByText(/Đã làm 0\/3 câu \/ bài/);
    const first = document.querySelector('#s1 audio')!;
    expect(first).toHaveAttribute('src', '/first.mp3');
    expect(document.querySelector('#s2 audio')).toHaveAttribute('src', '/second.mp3');
    expect(document.querySelector('#s3 audio')).toBeNull();
    expect(progress.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    view.unmount();
    listening.audio = [listening.audio[0]];
    mount(); await enter();
    seeAll();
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
    click('Câu tiếp');
    const second = screen.getByRole('article', { name: 'Câu 2' });
    fireEvent.change(within(second).getByRole('textbox'), { target: { value: "aren't" } });
    expect(within(second).queryByText('✓ Chính xác!')).not.toBeInTheDocument();
    fireEvent.click(within(second).getByRole('button', { name: 'Kiểm tra câu này' }));
    expect(within(second).getByText('✓ Chính xác!')).toBeInTheDocument();
    view.unmount(); mount(); await enter();
    // Vào lại là đứng ở câu đầu tiên chưa làm.
    expect(await screen.findByRole('article', { name: 'Câu 3' })).toBeInTheDocument();
    seeAll();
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
    openMap(); click('Nộp bài'); click('Quay lại');
    expect(screen.queryByRole('region', { name: 'Kết quả bài làm' })).not.toBeInTheDocument();
    submit();
    const result = within(await screen.findByRole('region', { name: 'Kết quả bài làm' }));
    expect(result.getByRole('heading', { level: 1 })).toHaveTextContent('Làm tốt lắm, Student!');
    expect(result.getByText('đúng trên 2 câu').previousSibling).toHaveTextContent('1');
    expect(result.getByText('Phần máy chấm:')).toHaveTextContent('Phần máy chấm: 5 điểm');
    expect(result.getByText('Còn 1 câu cô chấm, chưa tính vào điểm này.')).toBeInTheDocument();
  });
});

describe('one question per screen', () => {
  const choice = (id: string, number: string, answer: string) => ({ id, number, kind: 'tf' as const, html: `<p>Statement ${id}.</p>`, answers: [answer], options: ['T', 'F'] });
  const paper: Grade6Exam = { ...fixture, audio: [{ title: 'Bài nghe', src: '/one.mp3', duration: 60, sourceName: 'one.mp3', sectionIds: ['s1', 's2'] }], sections: [
    { ...fixture.sections[0], questions: [choice('q1', '1', 'T'), choice('q2', '2', 'T')] },
    { ...fixture.sections[0], id: 's2', title: 'LISTENING 2', questions: [choice('q3', '1', 'T')] },
    { ...fixture.sections[0], id: 's3', title: 'WRITING', part: 'WRITING', questions: [{ id: 'q4', number: '1', kind: 'manual', html: '<p>Write.</p>', answers: [] }] },
  ] };
  beforeEach(() => { vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, headers: { get: () => 'application/json' }, json: async () => paper })); });
  const current = () => document.querySelector('article')!.id;
  const answer = (name: string) => fireEvent.click(within(screen.getByRole('article')).getByRole('button', { name }));

  it('moves with the buttons, the arrow keys and the map, one question at a time', async () => {
    mount('test'); await enter();
    expect(screen.getAllByRole('article')).toHaveLength(1); expect(current()).toBe('q1');
    expect(screen.getByRole('button', { name: 'Câu trước' })).toBeDisabled();
    click('Câu tiếp'); expect(current()).toBe('q2');
    fireEvent.keyDown(document.body, { key: 'ArrowRight' }); expect(current()).toBe('q3');
    fireEvent.keyDown(document.body, { key: 'ArrowLeft' }); expect(current()).toBe('q2');
    click('Câu trước'); expect(current()).toBe('q1');
    openQuestion(4); expect(current()).toBe('q4');
    // Đang gõ bài viết thì phím mũi tên không được nhảy câu.
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'ArrowLeft' }); expect(current()).toBe('q4');
    expect(screen.queryByRole('button', { name: 'Câu tiếp' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Nộp bài' })).toBeInTheDocument();
  });
  it('keeps the same audio element playing across questions and sections that share the file', async () => {
    mount('test'); await enter();
    const audio = document.querySelector('audio');
    click('Câu tiếp'); expect(document.querySelector('audio')).toBe(audio);
    click('Câu tiếp'); expect(current()).toBe('q3'); expect(document.querySelector('audio')).toBe(audio);
    click('Câu tiếp'); expect(document.querySelector('audio')).toBeNull();
  });
  it('flags a question for later and shows it on the map', async () => {
    mount('test'); await enter();
    click('Để sau'); expect(screen.getByRole('button', { name: 'Để sau' })).toHaveAttribute('aria-pressed', 'true');
    click('Câu tiếp'); expect(screen.getByRole('button', { name: 'Để sau' })).toHaveAttribute('aria-pressed', 'false');
    answer('T · Đúng'); openMap();
    expect(screen.getByRole('button', { name: 'Câu 1, để sau' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Câu 2, đã làm' })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('button', { name: 'Câu 3, chưa làm' })).toBeInTheDocument();
    click('Câu 1, để sau'); click('Để sau'); openMap();
    expect(screen.getByRole('button', { name: 'Câu 1, chưa làm' })).toBeInTheDocument();
  });
  it('reviews only the wrong answers after submitting, or one chosen question', async () => {
    mount('test'); await enter();
    answer('T · Đúng'); click('Câu tiếp'); answer('F · Sai'); click('Câu tiếp'); answer('F · Sai'); submit();
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Cố lên, Student!');
    click('Xem 2 câu sai');
    expect(current()).toBe('q2'); expect(screen.getByText(/Câu sai 1\/2/)).toBeInTheDocument();
    answer('T · Đúng'); expect(within(screen.getByRole('article')).getByRole('button', { name: 'F · Sai' })).toHaveAttribute('aria-pressed', 'true');
    click('Câu tiếp'); expect(current()).toBe('q3');
    click('Xem kết quả'); click('Câu 4: cô chấm. Xem lại'); expect(current()).toBe('q4');
    click('Về kết quả'); click('Xem lại cả bài'); expect(current()).toBe('q1');
  });
  it('marks each paper in the catalog as in progress or submitted', async () => {
    localStorage.setItem(studentKey('vedec-2026-01', 'practice'), JSON.stringify({ answers: { q1: 'T' }, checked: [], submitted: false, startedAt: 1 }));
    localStorage.setItem(studentKey('vedec-2026-02', 'test'), JSON.stringify({ answers: {}, checked: [], submitted: true, startedAt: 1 }));
    const index = [1, 2, 3].map(number => ({ id: `vedec-2026-0${number}`, number, title: `Đề 0${number}`, subtitle: '', questionCount: 40, audioCount: 0 }));
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, headers: { get: () => 'application/json' }, json: async () => index }));
    render(<MemoryRouter initialEntries={['/grade/6/tests']}><Grade6TestsPage /></MemoryRouter>);
    expect(await screen.findByRole('link', { name: /Đề 01.*làm dở/ })).toHaveAttribute('href', '/grade/6/tests/vedec-2026-01?mode=practice');
    fireEvent.click(screen.getByRole('radio', { name: 'Làm bài kiểm tra' }));
    expect(screen.getByRole('link', { name: /Đề 02.*đã nộp/ })).toHaveAttribute('href', '/grade/6/tests/vedec-2026-02?mode=test');
    expect(screen.getByRole('link', { name: /Đề 03/ })).not.toHaveTextContent(/làm dở|đã nộp/);
  });
  it.each([['the catalog', '/grade/6/tests', '/grade/6/tests'], ['one paper', '/grade/6/tests/vedec-2026-01', '/grade/6/tests/:examId']])('says in Vietnamese that %s could not be loaded, whatever the browser reports', async (_page, url, path) => {
    const open = () => render(<MemoryRouter initialEntries={[url]}><Routes><Route path={path} element={<Grade6TestsPage />} /></Routes></MemoryRouter>);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    open(); expect((await screen.findByRole('alert')).querySelector('p')!.textContent).toBe('Không tải được đề. Em hãy thử lại.');
    cleanup();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, headers: { get: () => 'application/json' }, json: async () => JSON.parse('<html>') }));
    open(); expect((await screen.findByRole('alert')).querySelector('p')!.textContent).toBe('Không tải được đề. Em hãy thử lại.');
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
    click('Thoát, bài đã được lưu');
    expect(screen.getByRole('link', { name: 'Chọn đề khác' })).toHaveAttribute('href', '/grade/8/de-thang-11-2026');
    expect(screen.getByText('Nội dung kiểm tra của đề')).toBeInTheDocument();
    click('Làm tiếp');
    expect(screen.queryByText('Giải thích')).not.toBeInTheDocument();
    expect(screen.queryByText('Xem lời bài nghe')).not.toBeInTheDocument();
    fireEvent.click(within(screen.getByRole('article', { name: 'Câu 1' })).getByRole('button', { name: 'T · Đúng' }));
    expect(within(screen.getByRole('article', { name: 'Câu 1' })).getByText('Giải thích')).toBeInTheDocument();
    expect(screen.queryByText('Xem lời bài nghe')).not.toBeInTheDocument();
    click('Câu tiếp');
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
    submit();
    click('Xem lại cả bài');
    expect(await screen.findByText('Xem lời bài nghe')).toBeInTheDocument();
    await vi.waitFor(() => expect(sendExamSubmission).toHaveBeenCalled());
    expect(vi.mocked(sendExamSubmission).mock.calls.at(-1)![1]).toMatchObject({ examId: 'ck1-g8-2026-03', examTitle: 'Tháng 11/2026 · Đề 03', grade: 8 });
  });
});
