import { isChristmasSeason } from '@/lib/season';
import './christmas.css';

// Fixed positions so the snow looks the same on every render (no Math.random in render).
const FLAKES = Array.from({ length: 18 }, (_, i) => ({
  left: (i * 37 + 7) % 100,
  delay: -((i * 1.9) % 14),
  duration: 11 + ((i * 7) % 9),
  size: 10 + ((i * 5) % 11),
  glyph: i % 3 === 0 ? '❅' : '❄',
}));

/** Light snowfall over the page (decorative, never blocks clicks; hidden for reduced motion). */
export function ChristmasSnow() {
  if (!isChristmasSeason()) return null;
  return <div className="xmas-snow" aria-hidden="true">
    {FLAKES.map((f, i) => <span key={i} style={{ left: `${f.left}%`, animationDelay: `${f.delay}s`, animationDuration: `${f.duration}s`, fontSize: `${f.size}px` }}>{f.glyph}</span>)}
  </div>;
}

/** Red Santa hat drawn in SVG; place inside a `relative` box on top of a mascot. */
export function SantaHat({ className = '' }: { className?: string }) {
  if (!isChristmasSeason()) return null;
  return <svg className={`xmas-hat pointer-events-none ${className}`} viewBox="0 0 120 90" aria-hidden="true">
    <path d="M14 66 C26 30 52 10 84 14 C100 16 110 30 108 46 C104 40 98 36 92 36 C96 46 98 56 98 66 Z" fill="#E53935" />
    <path d="M30 60 C40 36 60 22 84 22" stroke="#FF6F61" strokeWidth="5" fill="none" strokeLinecap="round" opacity=".6" />
    <rect x="6" y="60" width="100" height="22" rx="11" fill="#FFFFFF" stroke="#E8ECF3" strokeWidth="2" />
    <circle cx="106" cy="50" r="11" fill="#FFFFFF" stroke="#E8ECF3" strokeWidth="2" />
  </svg>;
}

/** Row of coloured Christmas lights, e.g. along the bottom edge of the top bar. */
export function ChristmasLights({ className = '' }: { className?: string }) {
  if (!isChristmasSeason()) return null;
  return <div className={`xmas-lights ${className}`} aria-hidden="true" />;
}

/** Small festive greeting chip. */
export function ChristmasGreeting({ className = '', children = 'Giáng sinh vui vẻ! · Merry Christmas!' }: { className?: string; children?: React.ReactNode }) {
  if (!isChristmasSeason()) return null;
  return <div className={`xmas-greeting ${className}`}><span aria-hidden="true">🎄</span><span>{children}</span><span aria-hidden="true">🎁</span></div>;
}
