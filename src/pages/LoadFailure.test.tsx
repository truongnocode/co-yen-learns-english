import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ComponentType } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import CameraPage from './CameraPage';
import DynamicTestPage from './DynamicTestPage';
import ExercisesPage from './ExercisesPage';
import Grade10GrammarPage from './Grade10GrammarPage';
import Grade10ReadingPage from './Grade10ReadingPage';
import Grade10VocabPage from './Grade10VocabPage';
import Grade10WritingPage from './Grade10WritingPage';
import GrammarPage from './GrammarPage';
import PhoneticsPage from './PhoneticsPage';
import ProgressPage from './ProgressPage';
import SRSReviewPage from './SRSReviewPage';
import VideoLessonsPage from './VideoLessonsPage';
import VirtualPetPage from './VirtualPetPage';
import VocabPage from './VocabPage';
import FlashcardMatchGame from './games/FlashcardMatchGame';
import ListenChooseGame from './games/ListenChooseGame';
import ListenChoosePicture from './games/ListenChoosePicture';
import SentencePuzzle from './games/SentencePuzzle';
import ShadowingPage from './games/ShadowingPage';
import WordMatchGame from './games/WordMatchGame';

const mock = vi.hoisted(() => ({ load: vi.fn(), grade: vi.fn(), toast: vi.fn(), record: vi.fn(), list: vi.fn(), read: vi.fn(), grade10: false, user: { uid: 's1' } as { uid: string } | null }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: mock.user, profile: { grade: mock.grade10 ? 10 : 6 }, loading: false }) }));
vi.mock('firebase/firestore', async (original) => ({ ...await original<typeof import('firebase/firestore')>(), collection: vi.fn(), doc: vi.fn(), query: vi.fn(), where: vi.fn(), orderBy: vi.fn(), getDocsFromServer: mock.list, getDoc: mock.read, setDoc: async () => {}, updateDoc: async () => {}, getDocs: async () => ({ docs: [], size: 0 }) }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: mock.toast }) }));
vi.mock('@/lib/firebase', () => ({ auth: {}, db: {} }));
vi.mock('@/lib/tts', () => ({ speakUS: vi.fn(), stopSpeech: vi.fn() }));
vi.mock('@/lib/api-client', () => ({ gradeSpeaking: mock.grade }));
vi.mock('@/lib/recorder', () => ({ isRecordingSupported: () => true, startRecording: mock.record, stopRecording: async () => new Blob(), getAudioUrl: () => 'blob:voice' }));
vi.mock('@/components/PageShell', () => ({ default: ({ children }: { children: React.ReactNode }) => children }));
vi.mock('@/data/loader', () => ({ loadSGKData: mock.load, loadGrade10Vocab: mock.load, loadGrade10Grammar: mock.load, loadGrade10Reading: mock.load, loadGrade10Writing: mock.load, loadGrade10Test: mock.load }));

const settle = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));
const open = async (Page: ComponentType, grade = 6) => {
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[`/${grade}/1`]}><Routes><Route path="/:gradeId/:unitKey" element={<Page />} /></Routes></MemoryRouter></QueryClientProvider>);
  await settle();
};
const press = async (name: string | RegExp) => { fireEvent.click(screen.getByRole('button', { name })); await settle(); };

beforeEach(() => { vi.useFakeTimers(); mock.user = { uid: 's1' }; mock.grade10 = false; mock.record.mockResolvedValue(undefined); mock.list.mockRejectedValue(new Error('Failed to get documents from server.')); mock.read.mockRejectedValue(new Error('client is offline')); mock.load.mockRejectedValue(new TypeError('Failed to fetch')); vi.spyOn(window, 'scrollTo').mockImplementation(() => {}); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); vi.resetAllMocks(); });

const pages: [name: string, page: ComponentType, text: RegExp][] = [
  ['vocabulary', VocabPage, /Không tìm thấy bài học/],
  ['grammar', GrammarPage, /Không tìm thấy bài học/],
  ['exercises', ExercisesPage, /Không tìm thấy bài học/],
  ['phonetics', PhoneticsPage, /Chưa có bài ngữ âm/],
  ['grade 10 vocabulary', Grade10VocabPage, /Không có dữ liệu/],
  ['grade 10 grammar', Grade10GrammarPage, /Không có dữ liệu/],
  ['grade 10 reading', Grade10ReadingPage, /0 câu/],
  ['grade 10 writing', Grade10WritingPage, /Chưa có bài viết nào/],
  ['camera', CameraPage, /Chưa tải được bài\. Em kiểm tra mạng/],
  ['own test', DynamicTestPage, /Chưa mở được bài này\. Em kiểm tra mạng/],
  ['matching words', WordMatchGame, /Chưa mở được bài này\. Em kiểm tra mạng/],
  ['listening for the meaning', ListenChooseGame, /Chưa mở được bài này\. Em kiểm tra mạng/],
  ['listening for the picture', ListenChoosePicture, /Chưa mở được bài này\. Em kiểm tra mạng/],
  ['turning cards', FlashcardMatchGame, /Chưa mở được bài này\. Em kiểm tra mạng/],
  ['building sentences', SentencePuzzle, /Chưa mở được bài này\. Em kiểm tra mạng/],
  ['shadowing', ShadowingPage, /Chưa mở được bài này\. Em kiểm tra mạng/],
];
it.each(pages)('%s says so when the lesson cannot be loaded', async (_name, page, text) => {
  const lost = vi.fn();
  process.on('unhandledRejection', lost);
  await open(page);
  vi.useRealTimers();
  await new Promise(resolve => { setTimeout(resolve, 0); });
  process.off('unhandledRejection', lost);
  expect(document.body.textContent).toMatch(text);
  expect(document.body.textContent).not.toMatch(/fetch/);
  expect(lost).not.toHaveBeenCalled();
});

it.each([['«Của em»', ProgressPage], ['the pet', VirtualPetPage]])('%s does not wait forever when the pupil could not be signed in', async (_name, page) => {
  mock.user = null;
  await open(page);
  expect(screen.getByRole('alert')).toHaveTextContent('Chưa kết nối được');
  expect(screen.getByRole('button', { name: 'Tải lại' })).toBeInTheDocument();
});

it('the camera game shows no English when the gesture model cannot be loaded', async () => {
  vi.useRealTimers();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [] }) } }));
  mock.load.mockResolvedValue({ units: { 1: { title: 'My school', vocabulary: [{ en: 'school', vi: 'trường học', type: 'n' }, { en: 'teacher', vi: 'cô giáo', type: 'n' }], exercises: [] } } });
  render(<MemoryRouter initialEntries={['/6/1']}><Routes><Route path="/:gradeId/:unitKey" element={<CameraPage />} /></Routes></MemoryRouter>);
  fireEvent.click((await screen.findAllByRole('button', { name: /[Tt]ừ vựng/ }))[0]);
  expect(await screen.findByText(/Chưa tải được phần nhận cử chỉ/)).toBeInTheDocument();
  expect(document.body.textContent).not.toMatch(/MediaPipe|scheme|import/);
  vi.unstubAllGlobals();
});

const record = async () => {
  mock.load.mockResolvedValue({ units: { 1: { vocabulary: [{ en: 'school', vi: 'trường học' }] } } });
  await open(ShadowingPage);
  for (let i = 0; i < 4; i++) await press('Bước tiếp');
  await press('Thu âm'); await press('Dừng');
  await press('Nhờ cô AI chấm');
};

it('speaking shows no English when the marking fails', async () => {
  mock.grade.mockRejectedValue(new Error('Firebase: Error (auth/network-request-failed).'));
  await record();
  expect(mock.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Chấm điểm thất bại', description: expect.stringMatching(/^Em kiểm tra mạng/) }));
});

it('speaking can be marked again when the answer never comes', async () => {
  mock.grade.mockReturnValue(new Promise(() => {}));
  await record();
  expect(screen.getByRole('button', { name: 'Đang chấm…' })).toBeDisabled();
  await settle(60_000);
  expect(screen.getByRole('button', { name: 'Nhờ cô AI chấm' })).toBeEnabled();
});

it('«Của em» does not say that nothing was handed in when the list could not be loaded', async () => {
  await open(ProgressPage);
  await settle(10_000); // the query tries four times
  expect(screen.getByRole('alert')).toHaveTextContent('Chưa tải được hết bài của em');
  expect(document.body.textContent).not.toMatch(/chưa nộp đề nào|Em biết/);
});

it('the video list does not say that there are no videos when it could not be loaded', async () => {
  await open(VideoLessonsPage);
  expect(screen.getByRole('heading', { name: 'Chưa tải được bài video' })).toBeInTheDocument();
});

it('the videos open even when their progress could not be loaded', async () => {
  mock.list.mockResolvedValue({ docs: [{ id: 'v1', data: () => ({ title: 'Tập 1', videoId: 'v1', topic: 'Hoạt hình', lines: [] }) }] });
  await open(VideoLessonsPage);
  expect(screen.getByRole('button', { name: /Hoạt hình/ })).toBeInTheDocument();
});

it('the camera game says that the camera was refused', async () => {
  vi.useRealTimers();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { mediaDevices: { getUserMedia: async () => { throw new DOMException('Permission denied', 'NotAllowedError'); } } }));
  mock.load.mockResolvedValue({ units: { 1: { title: 'My school', vocabulary: [{ en: 'school', vi: 'trường học', type: 'n' }, { en: 'teacher', vi: 'cô giáo', type: 'n' }], exercises: [] } } });
  render(<MemoryRouter initialEntries={['/6/1']}><Routes><Route path="/:gradeId/:unitKey" element={<CameraPage />} /></Routes></MemoryRouter>);
  fireEvent.click((await screen.findAllByRole('button', { name: /[Tt]ừ vựng/ }))[0]);
  expect(await screen.findByText(/Chưa mở được camera/)).toBeInTheDocument();
  expect(screen.queryByText('Đang mở camera…')).toBeNull();
  vi.unstubAllGlobals();
});

it('speaking says that the microphone was refused', async () => {
  mock.load.mockResolvedValue({ units: { 1: { vocabulary: [{ en: 'school', vi: 'trường học' }] } } });
  mock.record.mockRejectedValue(new DOMException('Permission denied', 'NotAllowedError'));
  await open(ShadowingPage);
  for (let i = 0; i < 4; i++) await press('Bước tiếp');
  await press('Thu âm');
  expect(mock.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Chưa thu âm được' }));
  expect(screen.getByRole('button', { name: 'Thu âm' })).toBeInTheDocument();
});

it('a late mark is not shown for the next recording', async () => {
  let answer = (_: unknown) => {};
  mock.grade.mockReturnValue(new Promise(resolve => { answer = resolve; }));
  await record();
  await press('Thu âm'); await press('Dừng');
  expect(screen.getByRole('button', { name: 'Nhờ cô AI chấm' })).toBeEnabled();
  answer({});
  await settle();
  expect(screen.getByRole('button', { name: 'Nhờ cô AI chấm' })).toBeEnabled();
});

it.each([['word match', WordMatchGame], ['listening', ListenChooseGame], ['pictures', ListenChoosePicture], ['cards', FlashcardMatchGame], ['sentences', SentencePuzzle], ['shadowing', ShadowingPage], ['own test', DynamicTestPage], ['word review', SRSReviewPage]])('%s uses the grade 9 book for the grade 10 entrance exam', async (_name, page) => {
  mock.grade10 = true;
  await open(page, 10);
  expect(mock.load).toHaveBeenCalledWith(9);
});
