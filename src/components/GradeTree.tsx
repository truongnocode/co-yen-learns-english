import type { CSSProperties } from 'react';
import { Emo, Pic, orn, type OrnColor } from '@/noel/ui';

// Vị trí từng quả châu trên hình cây thông (tính theo % khung ảnh tree-bare).
const SPOTS: [grade: number, color: OrnColor, x: number, y: number, sway: number][] = [
  [3, 'gold', 34, 38, 4.2], [4, 'red', 50, 40, 3.4], [5, 'ice', 66, 38, 3.9],
  [6, 'red', 24, 58, 3.6], [7, 'gold', 41.5, 60, 4.4], [8, 'violet', 59, 60, 3.2], [9, 'ice', 76, 58, 4],
  [10, 'pink', 50, 79, 4.6],
];

/** Cây thông chọn lớp: mỗi lớp một quả châu. */
export default function GradeTree({ onPick }: { onPick: (grade: number) => void }) {
  return <div className="gate__tree">
    <Pic name="tree-bare" className="tree__img" /><Emo name="star" className="tree__star" />
    <i style={{ '--y': '24.5%' } as CSSProperties}>Tiểu học</i><i style={{ '--y': '47%' } as CSSProperties}>Trung học cơ sở</i><i style={{ '--y': '66.5%' } as CSSProperties}>Luyện thi</i>
    {SPOTS.map(([grade, color, x, y, sway]) => <button key={grade} type="button" className={orn(color, grade === 10 ? 'bb--wide' : '')} aria-label={grade === 10 ? 'Ôn thi vào lớp 10' : `Lớp ${grade}`}
      style={{ '--x': `${x}%`, '--y': `${y}%`, '--sw': `${sway}s` } as CSSProperties} onClick={() => onPick(grade)}>
      {grade === 10 ? <><small>THI</small><b>Vào 10</b></> : <><small>LỚP</small><b>{grade}</b></>}
    </button>)}
  </div>;
}
