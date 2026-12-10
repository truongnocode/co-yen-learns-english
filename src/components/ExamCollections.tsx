import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { EXAM_COLLECTIONS, type ExamGrade } from '@/lib/grade6Exam';
import { gradeCollections } from '@/lib/trail';
import { localAttempts } from '@/lib/examHistory';

/** Danh sách bộ đề của một lớp: vòng tròn là số đề đã nộp trên máy này. Dùng trong ngăn kéo. */
export default function ExamCollections({ grade, onPick }: { grade: number; onPick?: () => void }) {
  const attempts = localAttempts().filter(a => a.submitted && a.ref.grade === grade);
  const rows: { key: string; to: string; name: string; note: string; done: number; total: number }[] = gradeCollections(grade).map(id => {
    const config = EXAM_COLLECTIONS[id];
    const total = config.counts[grade as ExamGrade] ?? 0;
    const done = new Set(attempts.filter(a => a.ref.collection === id).map(a => a.ref.id)).size;
    const what = id === 'nbprimary' ? (grade === 5 ? 'đề luyện cuối kỳ I' : 'bài ôn cuối kỳ I') : id === 'midterm' ? 'đề ôn giữa kỳ I' : 'đề cuối kỳ I';
    return { key: id, to: `/grade/${grade}/${config.segment}`, name: id === 'midterm' ? 'Ôn thi giữa kỳ I' : id === 'nov2026' ? 'Đề tháng 11/2026' : config.heading, note: `${total} ${what}${config.hasAudio ? ' · có bài nghe' : ' · có đáp án'}`, done, total };
  });
  if (grade === 10) rows.push(
    { key: 'ninhbinh10', to: '/grade/10/tests/du-doan-ninh-binh', name: 'Dự đoán vào 10 Ninh Bình', note: '17 đề · năm học 2026-2027', done: 0, total: 0 },
    { key: 'tests10', to: '/grade/10/tests', name: 'Đề thi thử vào 10', note: 'hàng trăm đề có chấm điểm', done: 0, total: 0 },
  );
  return <div className="rowlist">
    {rows.map(row => <Link key={row.key} to={row.to} onClick={onPick}>
      {row.total > 0 && <span className="pring num" style={{ '--p': Math.round(row.done / row.total * 100) } as React.CSSProperties} aria-label={`Đã nộp ${row.done} trên ${row.total}`}>{row.done}/{row.total}</span>}
      <span className="grow"><b>{row.name}</b><small>{row.note}</small></span><ChevronRight className="ico" aria-hidden />
    </Link>)}
  </div>;
}
