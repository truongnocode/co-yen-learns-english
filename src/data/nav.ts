import { routes } from './routes';
import type { EmojiPic, NoelPic } from '@/noel/pics';

// Bốn khu của học sinh — nơi DUY NHẤT khai báo thanh điều hướng (AppNav).
export interface NavHub {
  key: string;
  label: string;
  noel?: NoelPic;
  emoji?: EmojiPic;
  to: string;
  match: string[];
}

export const HUBS: NavHub[] = [
  { key: 'duong', label: 'Đường đi', noel: 'sleigh', to: routes.dashboard, match: ['/dashboard'] },
  { key: 'sach', label: 'Sách', emoji: 'books', to: routes.grades, match: ['/grades', '/grade', '/phonetics'] },
  { key: 'choi', label: 'Chơi', emoji: 'joystick', to: routes.practice, match: ['/practice', '/test', '/video-lessons'] },
  { key: 'cuaem', label: 'Của em', noel: 'tree', to: routes.progress, match: ['/progress', '/pet', '/leaderboard'] },
];

/** Trang đề thi mở từ «Đường đi» nên sáng mục đó, dù đường dẫn nằm dưới /grade. */
const EXAM_PATH = /^\/grade\/\d+\/(tests|de-thang-11-2026|cki-ninh-binh)(\/|$)/;

export function activeHubKey(pathname: string): string | null {
  if (EXAM_PATH.test(pathname)) return 'duong';
  for (const h of HUBS) {
    if (h.match.some((m) => pathname === m || pathname.startsWith(m + '/'))) return h.key;
  }
  return null;
}
