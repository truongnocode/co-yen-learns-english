import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './AuthContext';
import DashboardPage from '@/pages/DashboardPage';
import Index from '@/pages/Index';
import OnboardingPage from '@/pages/OnboardingPage';
import { PET_SPECIES } from '@/data/pets';

const mock = vi.hoisted(() => ({ read: vi.fn(), create: vi.fn(), save: vi.fn(), grade: vi.fn(), progress: vi.fn(), streak: vi.fn(), pet: vi.fn(), guest: vi.fn(), listen: vi.fn(), auth: { currentUser: { uid: 'student-1' } as { uid: string } | null } }));
vi.mock('@/lib/firebase', () => ({ auth: mock.auth, db: {}, googleProvider: {} }));
vi.mock('firebase/auth', () => ({
  browserLocalPersistence: {},
  setPersistence: async () => {},
  getRedirectResult: async () => null,
  onAuthStateChanged: (_auth: unknown, listener: (user: unknown) => void) => { mock.listen(listener); listener(mock.auth.currentUser && guest); return () => {}; },
  signInAnonymously: mock.guest,
}));
vi.mock('@/lib/progress', async (original) => ({
  ...await original<typeof import('@/lib/progress')>(),
  getUserProfile: mock.read, createUserProfile: mock.create, completeOnboarding: mock.save, setUserGrade: mock.grade, getProgress: mock.progress,
}));
vi.mock('@/lib/daily', async (original) => ({ ...await original<typeof import('@/lib/daily')>(), checkAndUpdateStreak: mock.streak }));
vi.mock('@/lib/pet', () => ({ getPetData: async () => null, createPet: mock.pet }));
vi.mock('@/lib/teacherNotes', () => ({ loadTeacherNote: async () => null, freshNote: () => null }));
vi.mock('@/components/PageShell', () => ({ default: ({ children }: { children: React.ReactNode }) => children }));

const guest = { uid: 'student-1', displayName: '', photoURL: '', isAnonymous: true };
const lan = { displayName: 'Lan', photoURL: '', grade: 10, createdAt: '2026-09-01', studentName: 'Lan', phone: '0987654321' };
const offline = () => Promise.reject(new Error('client is offline'));
/** A Firestore write while offline: it neither succeeds nor fails until the connection returns. */
const pending = () => { let arrive = () => {}; const work = new Promise<void>(resolve => { arrive = resolve; }); return { work, arrive }; };

const Probe = () => {
  const { loading, profile, profileError, completeOnboarding } = useAuth();
  return <>
    <output>{loading ? 'waiting' : profileError ? 'failed' : profile?.studentName ?? 'new student'}</output>
    <button onClick={() => void completeOnboarding({ studentName: 'Minh', grade: 6, phone: '0912345678' }).catch(() => {})}>save</button>
  </>;
};
const settle = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));
const open = async (ui: React.ReactNode = <Probe />, path = '/') => {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={[path]}><AuthProvider>{ui}</AuthProvider></MemoryRouter></QueryClientProvider>);
  await settle();
};
const state = () => screen.getByRole('status').textContent;

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  mock.progress.mockRejectedValue(new Error('not needed'));
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); vi.resetAllMocks(); mock.auth.currentUser = { uid: 'student-1' }; localStorage.clear(); });

describe('student profile', () => {
  it('stops waiting when the profile cannot be read, and never creates one over it', async () => {
    mock.read.mockImplementation(offline);
    await open();
    expect(state()).toBe('failed');
    expect(mock.create).not.toHaveBeenCalled();
  });

  it('stops waiting after 8 seconds without an answer, and still uses a late one', async () => {
    let answer = (_: unknown) => {};
    mock.read.mockReturnValue(new Promise(resolve => { answer = resolve; }));
    await open();
    await settle(7_900);
    expect(state()).toBe('waiting');
    await settle(200);
    expect(state()).toBe('failed');
    answer(lan);
    await settle();
    expect(state()).toBe('Lan');
  });

  it('keeps a profile that arrived in time', async () => {
    mock.read.mockResolvedValue(lan);
    await open();
    await settle(20_000);
    expect(state()).toBe('Lan');
  });

  it('reads the profile again when the connection returns', async () => {
    mock.read.mockImplementationOnce(offline).mockResolvedValue(lan);
    await open();
    expect(state()).toBe('failed');
    window.dispatchEvent(new Event('online'));
    await settle();
    expect(state()).toBe('Lan');
    window.dispatchEvent(new Event('online'));
    await settle();
    expect(mock.read).toHaveBeenCalledTimes(2);
  });

  it('makes sure the profile exists before saving the name, and refuses while it cannot be read', async () => {
    mock.read.mockImplementationOnce(offline).mockImplementationOnce(offline).mockResolvedValue(null);
    mock.create.mockResolvedValue({ displayName: '', photoURL: '', grade: null, createdAt: '2026-12-23' });
    await open();
    fireEvent.click(screen.getByText('save'));
    await settle();
    expect(mock.save).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('save'));
    await settle();
    expect(mock.create).toHaveBeenCalledTimes(1);
    expect(mock.save).toHaveBeenCalledTimes(1);
    expect(state()).toBe('Minh');
  });
});

describe('guest sign-in', () => {
  /** The first sign-in fails; the next one works and tells the listener, as Firebase does. */
  const failOnce = () => {
    mock.auth.currentUser = null;
    mock.guest.mockImplementationOnce(offline).mockImplementation(async () => { mock.auth.currentUser = guest; mock.listen.mock.calls[0][0](guest); });
  };

  it('tries again when the connection returns', async () => {
    failOnce();
    mock.read.mockResolvedValue(lan);
    await open();
    expect(state()).toBe('new student');
    await act(async () => { window.dispatchEvent(new Event('online')); });
    await settle();
    expect(state()).toBe('Lan');
    await act(async () => { window.dispatchEvent(new Event('online')); });
    await settle();
    expect(mock.guest).toHaveBeenCalledTimes(2);
  });

  it('makes one account however often the pupil presses', async () => {
    mock.auth.currentUser = null;
    let fail = () => {};
    mock.guest.mockImplementation(() => new Promise((_, reject) => { fail = () => reject(new Error('client is offline')); }));
    const press = async () => { fireEvent.click(screen.getByRole('button', { name: 'save' })); await settle(); };
    await open();
    await press(); await press();
    expect(mock.guest).toHaveBeenCalledTimes(1);
    fail(); await settle();
    await press(); await press();
    expect(mock.guest).toHaveBeenCalledTimes(2);
  });

  it('does not lose the form of a pupil who is not signed in yet', async () => {
    failOnce();
    mock.read.mockResolvedValue({ displayName: '', photoURL: '', grade: null, createdAt: '2026-12-23' });
    mock.save.mockResolvedValue(undefined);
    await open(<Routes><Route path="/onboarding" element={<OnboardingPage />} /><Route path="/dashboard" element={<DashboardPage />} /></Routes>, '/onboarding?lop=10');
    fireEvent.change(screen.getByLabelText('Tên của em'), { target: { value: 'Lan' } });
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    fireEvent.change(screen.getByLabelText(/Số điện thoại/), { target: { value: '0987654321' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu học' }));
    await settle();
    expect(screen.getByRole('alert')).toHaveTextContent('Chưa lưu được. Em kiểm tra mạng rồi bấm lại nhé.');
    expect(mock.save).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu học' }));
    await settle();
    expect(mock.save).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('heading', { name: /Chào Lan/ })).toBeVisible();
  });
});

describe('pages that need the profile', () => {
  const pages = <Routes><Route path="/" element={<Index />} /><Route path="/dashboard" element={<DashboardPage />} /></Routes>;

  it('offers a retry on the home page instead of treating a known student as new', async () => {
    localStorage.setItem('coyen:onboarded', '1');
    mock.read.mockImplementationOnce(offline).mockResolvedValue(lan);
    await open(pages);
    expect(screen.getByRole('alert')).toHaveTextContent('Chưa mở được đường đi của em');
    expect(localStorage.getItem('coyen:onboarded')).toBe('1');
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    await settle();
    expect(screen.getByRole('heading', { name: /Chào Lan/ })).toBeVisible();
  });

  it('shows the grade picker to a new visitor whose profile failed', async () => {
    mock.read.mockImplementation(offline);
    await open(pages);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('button', { name: 'Lớp 6' })).toBeVisible();
  });

  it('reads the progress only once the profile is there', async () => {
    mock.read.mockImplementationOnce(offline).mockResolvedValue(lan);
    await open(pages, '/dashboard');
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    expect(mock.progress).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    await settle();
    expect(mock.progress).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('heading', { name: /Chào Lan/ })).toBeVisible();
  });
});

describe('saving while the connection is gone', () => {
  const newcomer = { displayName: '', photoURL: '', grade: null, createdAt: '2026-12-23' };
  const pages = <Routes><Route path="/" element={<Index />} /><Route path="/grades" element={<Index change />} /><Route path="/onboarding" element={<OnboardingPage />} /><Route path="/dashboard" element={<DashboardPage />} /></Routes>;
  const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
  const fillIn = () => {
    fireEvent.change(screen.getByLabelText('Tên của em'), { target: { value: 'Lan' } });
    press('Tiếp tục');
    fireEvent.change(screen.getByLabelText(/Số điện thoại/), { target: { value: '0987654321' } });
    fireEvent.click(screen.getByRole('checkbox'));
    press('Tiếp tục');
  };

  it('gives the save button back after 8 seconds, and saves on the next press', async () => {
    mock.read.mockResolvedValue(newcomer);
    mock.save.mockReturnValueOnce(pending().work).mockResolvedValue(undefined);
    await open(pages, '/onboarding?lop=10');
    fillIn();
    press('Bắt đầu học');
    await settle(7_900);
    expect(screen.getByRole('button', { name: 'Đang lưu…' })).toBeDisabled();
    await settle(200);
    expect(screen.getByRole('alert')).toHaveTextContent('Chưa lưu được. Em kiểm tra mạng rồi bấm lại nhé.');
    press('Bắt đầu học');
    await settle();
    expect(screen.getByRole('heading', { name: /Chào Lan/ })).toBeVisible();
  });

  it('opens the trail without waiting for the pet to be saved', async () => {
    mock.read.mockResolvedValue(newcomer);
    mock.save.mockResolvedValue(undefined);
    mock.pet.mockReturnValue(pending().work);
    await open(pages, '/onboarding?lop=10');
    fillIn();
    press(PET_SPECIES[0].name);
    press('Bắt đầu học');
    await settle();
    expect(mock.pet).toHaveBeenCalledWith('student-1', PET_SPECIES[0].id, PET_SPECIES[0].name);
    expect(screen.getByRole('heading', { name: /Chào Lan/ })).toBeVisible();
  });

  it('counts a save that gets through late, unless the account changed meanwhile', async () => {
    const [first, second] = [pending(), pending()];
    mock.read.mockResolvedValue(lan);
    mock.save.mockReturnValueOnce(first.work).mockReturnValueOnce(second.work);
    await open();
    fireEvent.click(screen.getByText('save'));
    await settle(9_000);
    expect(state()).toBe('Lan');
    first.arrive();
    await settle();
    expect(state()).toBe('Minh');
    cleanup();
    await open();
    fireEvent.click(screen.getByText('save'));
    await settle(9_000);
    mock.auth.currentUser = { uid: 'student-2' };
    second.arrive();
    await settle();
    expect(state()).toBe('Lan');
  });

  it('says so when the grade could not be changed, instead of opening the old one', async () => {
    mock.read.mockResolvedValue(lan);
    mock.grade.mockReturnValue(pending().work);
    await open(pages, '/grades?change=1');
    press('Lớp 6');
    press('Vào đường đi của em');
    await settle(1_000);
    expect(screen.getByRole('button', { name: 'Đang đổi lớp…' })).toBeDisabled();
    await settle(7_100);
    expect(screen.getByRole('alert')).toHaveTextContent('Chưa đổi được lớp');
    expect(screen.getByRole('button', { name: 'Vào đường đi của em' })).toBeEnabled();
  });

  it('opens the trail with the progress it has when the day streak cannot be saved', async () => {
    mock.read.mockResolvedValue(lan);
    mock.progress.mockResolvedValue({ quizzesDone: 0, highScore: 0, wordsLearned: [], quizHistory: [], dailyStreak: 0, lastActiveDate: '', dailyTasks: { date: '', reviewWords: false, quizDone: false, listenDone: false }, srsData: {} });
    mock.streak.mockReturnValue(pending().work);
    await open(pages, '/dashboard');
    expect(screen.queryByRole('heading', { name: /Chào Lan/ })).toBeNull();
    await settle(8_100);
    expect(screen.getByRole('heading', { name: /Chào Lan/ })).toBeVisible();
  });
});
