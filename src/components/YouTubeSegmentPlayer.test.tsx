import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import YouTubeSegmentPlayer from './YouTubeSegmentPlayer';
import { SERVER_WAIT_MS } from '@/lib/within';

const scripts = () => [...document.querySelectorAll('script[src*="youtube.com/iframe_api"]')];
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

it('says so when the video does not come, and tries again in the next lesson', () => {
  const first = render(<YouTubeSegmentPlayer videoId="v1" />);
  const [script] = scripts();
  expect(screen.getByText('Đang tải video…')).toBeInTheDocument();
  act(() => { script.dispatchEvent(new Event('error')); vi.advanceTimersByTime(SERVER_WAIT_MS); });
  expect(screen.getByText(/Chưa tải được video\. Em kiểm tra mạng/)).toBeInTheDocument();
  first.unmount();

  render(<YouTubeSegmentPlayer videoId="v2" />);
  expect(scripts()).toHaveLength(1);
  expect(scripts()[0]).not.toBe(script);
});
