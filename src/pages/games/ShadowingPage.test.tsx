import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import ShadowingPage from './ShadowingPage';

const mic = vi.hoisted(() => ({ start: vi.fn(), stop: vi.fn(), allow: () => {} }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { uid: 's1' } }) }));
vi.mock('@/data/loader', () => ({ loadSGKData: async () => ({ units: { 1: { vocabulary: [{ en: 'school', vi: 'trường học' }] } } }) }));
vi.mock('@/lib/tts', () => ({ speakUS: vi.fn() }));
vi.mock('@/lib/api-client', () => ({ gradeSpeaking: vi.fn() }));
vi.mock('@/lib/recorder', () => ({ isRecordingSupported: () => true, startRecording: mic.start, stopRecording: mic.stop, getAudioUrl: () => 'blob:voice' }));
vi.mock('@/components/PageShell', () => ({ default: ({ children }: { children: React.ReactNode }) => children }));

beforeEach(async () => {
  mic.start.mockReset().mockImplementation(() => new Promise<void>(resolve => { mic.allow = resolve; }));
  mic.stop.mockReset().mockResolvedValue(new Blob());
  render(<MemoryRouter><ShadowingPage /></MemoryRouter>);
  for (let step = 0; step < 4; step++) fireEvent.click(await screen.findByRole('button', { name: 'Bước tiếp' }));
});
afterEach(cleanup);

it('opens the microphone once when the pupil taps twice', async () => {
  const record = screen.getByRole('button', { name: 'Thu âm' });
  fireEvent.click(record); fireEvent.click(record);
  await act(async () => mic.allow());
  expect(mic.start).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('button', { name: 'Dừng' })).toBeInTheDocument();
});
it('turns the microphone off when the pupil leaves, also before it was allowed', async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Thu âm' }));
  cleanup(); mic.stop.mockClear();
  await act(async () => mic.allow());
  expect(mic.stop).toHaveBeenCalledTimes(1);
});
