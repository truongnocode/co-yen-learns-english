import { useState, useEffect } from 'react';
import { isChristmasSeason } from '@/lib/season';

const KEY = 'coyen:snow';
const EVENT = 'coyen-snow';
export const readSnow = () => { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } };
export function setSnow(on: boolean) {
  try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* chỉ là trang trí */ }
  window.dispatchEvent(new Event(EVENT));
}
export function useSnow() {
  const [on, setOn] = useState(readSnow);
  useEffect(() => { const sync = () => setOn(readSnow()); window.addEventListener(EVENT, sync); return () => window.removeEventListener(EVENT, sync); }, []);
  return on;
}
// Vị trí cố định để mỗi lần vẽ đều giống nhau.
const FLAKES = Array.from({ length: 16 }, (_, i) => ({ left: `${(i * 37 + 5) % 100}%`, animationDelay: `-${(i * 1.7) % 16}s`, '--s': `${3 + (i % 4) * 2}px`, '--d': `${11 + (i % 6) * 3}s` }) as React.CSSProperties);

/** Tuyết rơi nhẹ, chỉ trong mùa Giáng sinh và khi học sinh không tắt. */
export default function Snow() {
  const on = useSnow();
  if (!on || !isChristmasSeason()) return null;
  return <div className="nx-snow" aria-hidden="true">{FLAKES.map((style, i) => <i key={i} style={style} />)}</div>;
}
