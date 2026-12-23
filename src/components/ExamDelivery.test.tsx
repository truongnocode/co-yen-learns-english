import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ExamSubmission, { PendingExamSubmissions } from './ExamSubmission';
import ExamProgressSync from './ExamProgressSync';
import { hasSubmissionReceipt, resendPendingSubmissions, sendExamProgress, sendExamSubmission, type ExamSubmission as Submission } from '@/lib/examSubmissions';

/** The parts of firestore.rules that decide about a paper, and a connection that can drop. */
const server = vi.hoisted(() => {
  type Data = Record<string, unknown> & { uid?: string; state?: string; revision?: number; questions?: unknown[]; total?: number };
  const docs = new Map<string, Data>();
  const FIELDS = ['version', 'uid', 'studentName', 'className', 'grade', 'examId', 'examTitle', 'mode', 'startedAt', 'finishedAt', 'receivedAt', 'correct', 'total', 'manual', 'score', 'questions', 'state', 'revision', 'answered'];
  const PUBLIC = ['version', 'studentName', 'className', 'grade', 'examId', 'examTitle', 'mode', 'score', 'finishedAt'];
  const failure = (code: string) => Object.assign(new Error(code), { code });
  const server = {
    docs, uid: '', teacher: false, offline: false,
    /** What happens to the connection while this document is being written. */
    drop: null as null | { path: string; reply: boolean },
    /** What happens while the next document is being read. */
    meanwhile: null as null | (() => unknown),
    /** Every document asked for, in order. */
    reads: [] as string[], refusals: 0,
    mayRead: (path: string) => path.startsWith('exam_leaderboard/') || !docs.has(path) || docs.get(path)!.uid === server.uid || server.teacher,
    mayWrite(path: string, next: Data, after: Map<string, Data>) {
      if (path.startsWith('exam_leaderboard/')) {
        const source = after.get(path.replace('exam_leaderboard', 'exam_submissions'));
        return !after.has(path.replace('exam_leaderboard', 'exam_leaderboard_hidden')) && !!source && (source.uid === server.uid || server.teacher) && (source.state ?? 'submitted') === 'submitted' && source.total! > 0
          && Object.keys(next).sort().join() === [...PUBLIC].sort().join() && PUBLIC.every(key => next[key] === source[key]);
      }
      const valid = Object.keys(next).every(key => FIELDS.includes(key)) && next.uid === server.uid && next.receivedAt === 'SERVER_TIME'
        && (next.studentName as string).length >= 2 && (next.className as string).length >= 1 && (next.finishedAt as number) >= (next.startedAt as number)
        && (next.total as number) + (next.manual as number) === next.questions!.length;
      const now = docs.get(path);
      return valid && (!now || now.uid === server.uid && now.state === 'in_progress' && next.revision! > now.revision!
        && ['studentName', 'className', 'grade', 'examId', 'examTitle', 'startedAt'].every(key => next[key] === now[key]));
    },
    async run(action: (transaction: unknown) => Promise<unknown>) {
      const writes = new Map<string, Data>();
      const refuse = () => { server.refusals += 1; return failure('permission-denied'); };
      const result = await action({
        get: async (path: string) => {
          const { meanwhile } = server; server.meanwhile = null; await meanwhile?.();
          if (server.offline) throw failure('unavailable');
          server.reads.push(path);
          if (!server.mayRead(path)) throw refuse();
          return { exists: () => docs.has(path), data: () => docs.get(path) };
        },
        set: (path: string, data: Data) => writes.set(path, data),
      });
      const dropped = server.drop && writes.has(server.drop.path) ? server.drop : null;
      if (dropped) server.drop = null;
      if (dropped && !dropped.reply) throw failure('unavailable');
      const after = new Map([...docs, ...writes]);
      for (const [path, data] of writes) if (!server.mayWrite(path, data, after)) throw refuse();
      writes.forEach((data, path) => docs.set(path, data));
      if (dropped) throw failure('unavailable');
      return result;
    },
  };
  return server;
});
const account = vi.hoisted(() => ({ user: null as null | { uid: string; isAnonymous: boolean } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: account.user, profile: null, loading: false }) }));
vi.mock('@/lib/firebase', () => ({ db: {} }));
vi.mock('firebase/firestore', () => ({
  collection: vi.fn(), getDoc: vi.fn(), getDocs: vi.fn(), getDocsFromServer: vi.fn(), limit: vi.fn(), onSnapshot: vi.fn(), orderBy: vi.fn(), query: vi.fn(), startAfter: vi.fn(), setDoc: vi.fn(),
  serverTimestamp: () => 'SERVER_TIME', doc: (_db: unknown, ...path: string[]) => path.join('/'),
  runTransaction: (_db: unknown, action: never) => server.run(action),
}));

const signIn = (uid: string, kind: 'anonymous' | 'google' | 'teacher' = 'anonymous') => { account.user = { uid, isAnonymous: kind === 'anonymous' }; server.uid = uid; server.teacher = kind === 'teacher'; };
const student = { studentName: 'Minh Anh', className: '6A1' };
const value: Omit<Submission, 'uid' | 'studentName' | 'className'> = {
  version: 1, grade: 6, examId: 'nb-g6-01', examTitle: 'Đề 01', mode: 'test', startedAt: 100, finishedAt: 200, state: 'submitted', revision: 20, answered: 1, correct: 1, total: 1, manual: 0, score: 10,
  questions: [{ id: 'q1', number: '1', section: 'Listening', prompt: 'Question', context: '', options: ['T', 'F'], answer: 'T', expected: ['T'], status: 'correct' }],
};
const paper = (uid: string, more: Partial<Submission> = {}): Submission => ({ ...value, ...student, uid, ...more });
const draft = (uid: string, more: Partial<Submission> = {}) => paper(uid, { state: 'in_progress', revision: 10, finishedAt: 150, ...more });
const finals = () => [...server.docs].filter(([path, data]) => path.startsWith('exam_submissions/') && data.state !== 'in_progress').map(([path]) => path.split('/')[1]);
const ranked = () => [...server.docs.keys()].filter(path => path.startsWith('exam_leaderboard/')).map(path => path.split('/')[1]);
const waiting = () => Object.keys(localStorage).filter(key => key.startsWith('coyen:pending-submission:')).map(key => key.split(':').pop());
const resultScreen = (id: string, identity = student, more: Partial<typeof value> = {}) => render(<ExamSubmission id={id} value={{ ...value, ...more }} identity={identity} autoSend />);
const SENT = /Đã gửi kết quả cho cô ·/;
const settle = () => act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
/** The site is open under this account; it sends what is waiting. */
const openSite = async (...who: Parameters<typeof signIn>) => { signIn(...who); render(<PendingExamSubmissions />); await settle(); cleanup(); };
const lostConnection = () => Object.assign(new Error('unavailable'), { code: 'unavailable' });

beforeEach(() => {
  localStorage.clear(); server.docs.clear();
  Object.assign(server, { offline: false, drop: null, meanwhile: null, reads: [], refusals: 0 });
  signIn('anon-a');
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('a finished paper the server refuses', () => {
  it('reaches the teacher once when the anonymous account of the device changed during the test', async () => {
    await sendExamProgress('account-changed', draft('anon-a'));
    signIn('anon-b');
    const announced = vi.fn(); window.addEventListener('exam-submission-sent', announced);
    resultScreen('account-changed');
    expect(await screen.findByText(SENT)).toBeInTheDocument();
    window.removeEventListener('exam-submission-sent', announced);
    expect(finals()).toEqual(['account-changed-2']);
    expect(server.docs.get('exam_submissions/account-changed-2')).toEqual({ ...paper('anon-b'), receivedAt: 'SERVER_TIME' });
    expect(ranked()).toEqual(['account-changed-2']);
    // The page only knows the id of the attempt.
    expect(announced.mock.calls.map(([event]) => event.detail)).toEqual(['account-changed']);
    expect(hasSubmissionReceipt('anon-b', 'account-changed')).toBe(true);
    expect(waiting()).toEqual([]);
  });

  it.each([
    ['a release renamed the paper', { examTitle: 'Đề 01 (tên cũ)' }],
    ['the pupil corrected the name', { studentName: 'Minh An' }],
    ['the pupil corrected the class', { className: '6A' }],
  ])('reaches the teacher once when %s after the first draft', async (_reason, before) => {
    const id = `renamed-${Object.keys(before)[0]}`;
    await sendExamProgress(id, draft('anon-a', before));
    resultScreen(id);
    expect(await screen.findByText(SENT)).toBeInTheDocument();
    expect(finals()).toEqual([`${id}-2`]);
    expect(server.docs.get(`exam_submissions/${id}-2`)).toMatchObject({ ...student, examTitle: 'Đề 01' });
  });

  it.each([['before the server got it', false], ['after the server got it', true]])('keeps the second id when the connection drops during the second try, %s', async (when, reply) => {
    const id = `dropped-${reply}`;
    await sendExamProgress(id, draft('anon-a', { studentName: 'Minh An' }));
    server.drop = { path: `exam_submissions/${id}-2`, reply };
    resultScreen(id);
    expect(await screen.findByRole('alert')).toHaveTextContent('Kiểm tra kết nối');
    expect(waiting()).toEqual([id]);
    expect(finals()).toEqual(reply ? [`${id}-2`] : []);
    // Reload. With the old name again the first id would be accepted, and the teacher would get two papers.
    cleanup(); server.reads = [];
    resultScreen(id, { ...student, studentName: 'Minh An' });
    expect(await screen.findByText(SENT)).toBeInTheDocument();
    expect(finals()).toEqual([`${id}-2`]);
    expect(server.reads).not.toContain(`exam_submissions/${id}`);
  });

  it('uses the same second id when the paper is sent again in the background', async () => {
    await sendExamProgress('background', draft('anon-a', { className: '6A' }));
    server.drop = { path: 'exam_submissions/background-2', reply: false };
    await expect(sendExamSubmission('background', paper('anon-a'))).rejects.toMatchObject({ code: 'unavailable' });
    await resendPendingSubmissions('anon-a', true); await resendPendingSubmissions('anon-a', true);
    expect(finals()).toEqual(['background-2']);
    expect(waiting()).toEqual([]);
  });

  it('never takes a second id because of the connection', async () => {
    await sendExamProgress('offline', draft('anon-a'));
    server.offline = true;
    resultScreen('offline');
    expect(await screen.findByRole('alert')).toHaveTextContent('Kiểm tra kết nối');
    server.offline = false;
    fireEvent.click(screen.getByRole('button', { name: 'Gửi lại kết quả' }));
    expect(await screen.findByText(SENT)).toBeInTheDocument();
    expect(finals()).toEqual(['offline']);
  });

  it('tells the pupil when the second try is refused too, and does not blame the connection', async () => {
    resultScreen('refused-twice', student, { manual: 5 });
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Chưa gửi được cho cô. Máy chủ không nhận.');
    expect(alert).not.toHaveTextContent('kết nối');
    expect(server.refusals).toBe(2);
    expect(waiting()).toEqual(['refused-twice']);
    expect(finals()).toEqual([]);
  });

  it('asks for the teacher to sign out when the device is on the teacher account, then sends', async () => {
    await sendExamProgress('teacher-here', draft('anon-a'));
    signIn('teacher', 'teacher');
    resultScreen('teacher-here');
    expect(await screen.findByRole('alert')).toHaveTextContent('Nhờ cô đăng xuất rồi bấm Gửi lại.');
    expect(finals()).toEqual([]);
    cleanup(); signIn('anon-b'); resultScreen('teacher-here');
    expect(await screen.findByText(SENT)).toBeInTheDocument();
    expect(finals()).toEqual(['teacher-here-2']);
  });
});

describe('a paper finished while the device has no account', () => {
  it('waits on the device and is sent by the next anonymous account, even if the pupil never opens it again', async () => {
    account.user = null;
    resultScreen('no-account');
    expect(screen.getByRole('alert')).toHaveTextContent('Khi có mạng, em tải lại trang để gửi nhé.');
    expect(waiting()).toEqual(['no-account']);
    cleanup();
    await openSite('teacher', 'teacher');
    expect(finals()).toEqual([]);
    await openSite('anon-a');
    expect(server.docs.get('exam_submissions/no-account')).toMatchObject({ ...student, uid: 'anon-a' });
    expect(waiting()).toEqual([]);
  });
  it('is not sent again when the teacher has it already', async () => {
    await sendExamSubmission('has-it', paper('anon-a'));
    account.user = null;
    resultScreen('has-it');
    expect(waiting()).toEqual([]);
  });
});

describe('a result opened under the account of the teacher', () => {
  it('leaves the waiting paper to the pupil', async () => {
    await openSite('anon-a');
    server.offline = true;
    await expect(sendExamSubmission('looked-at', paper('anon-a'))).rejects.toMatchObject({ code: 'unavailable' });
    server.offline = false;
    signIn('teacher', 'teacher');
    resultScreen('looked-at');
    expect(await screen.findByRole('alert')).toHaveTextContent('Nhờ cô đăng xuất rồi bấm Gửi lại.');
    expect(finals()).toEqual([]);
    cleanup();
    await openSite('anon-b');
    expect(server.docs.get('exam_submissions/looked-at')).toMatchObject({ uid: 'anon-b' });
  });
  it('is sent by the next pupil when only the draft was on the server', async () => {
    await sendExamProgress('draft-only', draft('anon-a'));
    signIn('teacher', 'teacher');
    resultScreen('draft-only');
    await screen.findByRole('alert'); cleanup();
    await openSite('anon-b');
    expect(finals()).toEqual(['draft-only-2']);
    expect(waiting()).toEqual([]);
  });
});

describe('a name corrected while the paper is on its way', () => {
  const held = () => { let release = () => {}; server.meanwhile = () => new Promise<void>((done, fail) => { release = () => fail(lostConnection()); held.arrive = done; }); return () => release(); };
  held.arrive = () => {};
  it('goes out when the first try fails', async () => {
    const fail = held();
    const first = sendExamSubmission('renamed', paper('anon-a', { studentName: 'Minh An' }));
    const second = sendExamSubmission('renamed', paper('anon-a'));
    fail();
    await expect(first).rejects.toMatchObject({ code: 'unavailable' });
    await second;
    expect(finals()).toEqual(['renamed']);
    expect(server.docs.get('exam_submissions/renamed')).toMatchObject(student);
  });
  it('is not shown as sent when the first try got through', async () => {
    held();
    const first = sendExamSubmission('too-late', paper('anon-a', { studentName: 'Minh An' }));
    resultScreen('too-late');
    await act(async () => { held.arrive(); await first; });
    expect(await screen.findByText(SENT)).toHaveTextContent('Minh An · 6A1');
    expect(finals()).toEqual(['too-late']);
  });
});

it('does not send a second paper from a tab that was still trying the first id', async () => {
  await sendExamProgress('two-tabs', draft('anon-a', { studentName: 'Minh An' }));
  server.meanwhile = () => {
    localStorage.setItem('coyen:submission-second-id:two-tabs', 'two-tabs-2');
    server.docs.set('exam_submissions/two-tabs-2', { ...paper('anon-a') }); server.docs.set('exam_leaderboard/two-tabs-2', { ...student });
  };
  await sendExamSubmission('two-tabs', paper('anon-a', { studentName: 'Minh An' }));
  expect(finals()).toEqual(['two-tabs-2']);
});

describe('a paper the teacher already has', () => {
  it('is not sent as a second paper by the same account', async () => {
    await sendExamSubmission('again', paper('anon-a'));
    localStorage.clear();
    resultScreen('again', { ...student, studentName: 'Tên Khác' });
    expect(await screen.findByText(SENT)).toBeInTheDocument();
    expect(finals()).toEqual(['again']);
  });
  it('is not sent as a second paper by the next account of the device', async () => {
    await sendExamSubmission('receipt', paper('anon-a'));
    signIn('anon-b'); server.reads = [];
    resultScreen('receipt');
    expect(screen.getByText(SENT)).toBeInTheDocument();
    expect(server.reads).toEqual([]);
    await sendExamSubmission('receipt', paper('anon-b'));
    expect(finals()).toEqual(['receipt']);
  });
  it('is found by the next account when the answer of the server was lost', async () => {
    server.drop = { path: 'exam_submissions/no-answer', reply: true };
    await expect(sendExamSubmission('no-answer', paper('anon-a'))).rejects.toMatchObject({ code: 'unavailable' });
    signIn('anon-b');
    resultScreen('no-answer');
    expect(await screen.findByText(SENT)).toBeInTheDocument();
    expect(finals()).toEqual(['no-answer']);
  });
  it.each(['off', 'off-2'])('stays off the ranking, and is not sent twice, when the teacher took it off before the answer arrived: %s', async arrived => {
    if (arrived === 'off-2') await sendExamProgress('off', draft('anon-a', { studentName: 'Minh An' }));
    server.drop = { path: `exam_submissions/${arrived}`, reply: true };
    await expect(sendExamSubmission('off', paper('anon-a'))).rejects.toMatchObject({ code: 'unavailable' });
    expect(ranked()).toEqual([arrived]);
    server.docs.delete(`exam_leaderboard/${arrived}`); server.docs.set(`exam_leaderboard_hidden/${arrived}`, {}); server.refusals = 0;
    resultScreen('off');
    expect(await screen.findByText(SENT)).toBeInTheDocument();
    expect(server.refusals).toBe(0);
    expect(finals()).toEqual([arrived]);
    expect(ranked()).toEqual([]);
    expect(waiting()).toEqual([]);
  });
  it('is found by a third account when it arrived under the second id', async () => {
    await sendExamProgress('third', draft('anon-a'));
    signIn('anon-b'); server.drop = { path: 'exam_submissions/third-2', reply: true };
    await expect(sendExamSubmission('third', paper('anon-b'))).rejects.toMatchObject({ code: 'unavailable' });
    signIn('anon-c');
    await sendExamSubmission('third', paper('anon-c'));
    expect(finals()).toEqual(['third-2']);
  });
});

describe('papers waiting from an earlier account of the device', () => {
  it('are sent by the next anonymous account, never by a Google account', async () => {
    render(<PendingExamSubmissions />); await settle(); cleanup();
    await sendExamProgress('handed-over', draft('anon-a'));
    server.offline = true;
    await expect(sendExamSubmission('handed-over', paper('anon-a'))).rejects.toMatchObject({ code: 'unavailable' });
    server.offline = false; server.reads = [];
    for (const kind of ['teacher', 'google'] as const) { signIn(kind, kind); render(<PendingExamSubmissions />); await settle(); cleanup(); }
    expect(server.reads).toEqual([]);
    expect(waiting()).toEqual(['handed-over']);
    signIn('anon-b'); render(<PendingExamSubmissions />); await settle();
    expect(finals()).toEqual(['handed-over-2']);
    expect(server.docs.get('exam_submissions/handed-over-2')).toMatchObject({ ...student, uid: 'anon-b' });
    expect(waiting()).toEqual([]);
  });
  it('stay on the device while the kind of the earlier account is not known', async () => {
    server.offline = true;
    await expect(sendExamSubmission('unknown-owner', paper('someone'))).rejects.toMatchObject({ code: 'unavailable' });
    server.offline = false; server.reads = [];
    await resendPendingSubmissions('anon-a', true);
    expect(server.reads).toEqual([]);
    expect(waiting()).toEqual(['unknown-owner']);
  });
  it('are sent although an earlier release queued them with an end before the start', async () => {
    localStorage.setItem('coyen:pending-submission:clock', JSON.stringify({ id: 'clock', submission: paper('anon-a', { grade: 10, startedAt: 500, finishedAt: 200 }) }));
    await resendPendingSubmissions('anon-a', true);
    expect(server.docs.get('exam_submissions/clock')).toMatchObject({ startedAt: 500, finishedAt: 500 });
  });
});

describe('drafts the server refuses', () => {
  it('are asked for once, whatever the pupil answers next, and do not hold up the final paper', async () => {
    await sendExamProgress('stale-draft', draft('anon-a'));
    signIn('anon-b'); server.reads = [];
    vi.useFakeTimers();
    const page = (revision: number) => <ExamProgressSync id="stale-draft" identity={student} value={{ ...value, state: 'in_progress', revision }} />;
    const view = render(page(11));
    await act(() => vi.advanceTimersByTimeAsync(1300));
    expect(screen.getByRole('status')).toHaveTextContent('Em cứ làm tiếp rồi nộp bài như thường.');
    for (const revision of [12, 13, 14]) {
      view.rerender(page(revision)); await act(() => vi.advanceTimersByTimeAsync(1300));
      await resendPendingSubmissions('anon-b', true);
    }
    expect(screen.getByRole('status')).toHaveTextContent('Em cứ làm tiếp');
    expect(server.reads).toEqual(['exam_submissions/stale-draft']);
    vi.useRealTimers(); cleanup();
    resultScreen('stale-draft');
    expect(await screen.findByText(SENT)).toBeInTheDocument();
    expect(finals()).toEqual(['stale-draft-2']);
  });
  it('do not claim to be on their way while the device has no account at all', () => {
    account.user = null;
    render(<ExamProgressSync id="no-account" identity={student} value={{ ...value, state: 'in_progress' }} />);
    expect(screen.getByRole('status')).toHaveTextContent('Chưa kết nối được nên cô chưa thấy tiến trình.');
    expect(screen.getByRole('status')).not.toHaveTextContent('Đang gửi');
  });
  it('do not stop the drafts of another attempt', async () => {
    await sendExamProgress('one', draft('anon-a')); signIn('anon-b');
    await expect(sendExamProgress('one', draft('anon-b', { revision: 11 }))).rejects.toMatchObject({ code: 'permission-denied' });
    await sendExamProgress('two', draft('anon-b'));
    expect(server.docs.get('exam_submissions/two')).toMatchObject({ uid: 'anon-b', state: 'in_progress' });
  });
});
