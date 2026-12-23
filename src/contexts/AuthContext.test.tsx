import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './AuthContext';
import DashboardPage from '@/pages/DashboardPage';
import Index from '@/pages/Index';

const mock = vi.hoisted(() => ({ read: vi.fn(), create: vi.fn(), save: vi.fn(), progress: vi.fn() }));
vi.mock('@/lib/firebase', () => ({ auth: {}, db: {}, googleProvider: {} }));
vi.mock('firebase/auth', () => ({
  browserLocalPersistence: {},
  setPersistence: async () => {},
  getRedirectResult: async () => null,
  onAuthStateChanged: (_auth: unknown, listener: (user: unknown) => void) => { listener({ uid: 'student-1', displayName: '', photoURL: '', isAnonymous: true }); return () => {}; },
}));
vi.mock('@/lib/progress', async (original) => ({
  ...await original<typeof import('@/lib/progress')>(),
  getUserProfile: mock.read, createUserProfile: mock.create, completeOnboarding: mock.save, getProgress: mock.progress,
}));
vi.mock('@/lib/pet', () => ({ getPetData: async () => null }));
vi.mock('@/lib/teacherNotes', () => ({ loadTeacherNote: async () => null, freshNote: () => null }));
vi.mock('@/components/PageShell', () => ({ default: ({ children }: { children: React.ReactNode }) => children }));

const lan = { displayName: 'Lan', photoURL: '', grade: 10, createdAt: '2026-09-01', studentName: 'Lan', phone: '0987654321' };
const offline = () => Promise.reject(new Error('client is offline'));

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
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); vi.resetAllMocks(); localStorage.clear(); });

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
