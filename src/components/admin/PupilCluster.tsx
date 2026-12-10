import type { CSSProperties } from 'react';
import { latestScore, levelOf, type Basis, type Pupil } from '@/lib/teacherData';
import { vnNumber } from '@/noel/ui';

// Ô tổ ong xếp từ giữa ra, hẹp ngang để vừa màn điện thoại 360 px.
const CELLS = (() => {
  const cells: { x: number; y: number }[] = [];
  for (let r = -6; r <= 6; r += 1) for (let q = -6; q <= 6; q += 1) {
    const x = Math.round(50 * (q + r / 2)); const y = Math.round(44 * r);
    if (Math.abs(x) <= 126) cells.push({ x, y });
  }
  return cells.sort((a, b) => a.x * a.x + a.y * a.y - (b.x * b.x + b.y * b.y) || a.y - b.y || a.x - b.x);
})();
const CLUSTER_MAX = 37;

/** Một lớp là một chùm quả châu; mỗi quả là một bạn, màu và số là điểm bài gần nhất. */
export default function PupilCluster({ label, pupils, basis, waitingPupils, picked, onPick }: { label: string; pupils: Pupil[]; basis: Basis; waitingPupils: Set<string>; picked: string; onPick: (key: string) => void }) {
  const shown = pupils.slice(0, CLUSTER_MAX);
  const ys = shown.map((_, i) => CELLS[i].y);
  const top = Math.min(...ys);
  return <section className={`cluster adm-cluster ${shown.length <= 7 ? 'adm-cluster--s' : ''}`} style={{ height: Math.max(...ys) - top + 92 }} aria-label={label}>
    <span>{label} · {pupils.length} bạn{pupils.length > CLUSTER_MAX ? `, hiện ${CLUSTER_MAX}` : ''}</span>
    {shown.map((pupil, i) => {
      const row = latestScore(pupil, basis);
      const wait = waitingPupils.has(pupil.key);
      return <button key={pupil.key} type="button" className={`bb sb ${levelOf(row?.score)} ${wait ? 'need' : ''} ${picked === pupil.key ? 'sel' : ''}`}
        style={{ '--x': `${CELLS[i].x}px`, '--y': `${CELLS[i].y - top}px` } as CSSProperties} title={pupil.name} aria-pressed={picked === pupil.key}
        aria-label={`${pupil.name}, ${row ? `${vnNumber(row.score)} điểm` : 'chưa thấy bài nộp'}${wait ? ', có bài viết chờ chấm' : ''}`} onClick={() => onPick(pupil.key)}>{row ? vnNumber(row.score) : ''}</button>;
    })}
  </section>;
}
