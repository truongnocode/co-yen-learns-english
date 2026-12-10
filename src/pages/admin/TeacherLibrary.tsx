import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, ChevronDown, ChevronRight, FilePlus2, FileText, Link2, Video } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useTeacher } from '@/components/admin/teacherContext';
import { TeacherBar } from '@/components/admin/teacherUi';
import { copyText } from '@/components/admin/teacherFormat';
import { COLLECTION_ORDER, examInfo, paperStats, type PaperStat } from '@/lib/teacherData';
import { EXAM_COLLECTIONS, type ExamCollectionId, type ExamGrade, type ExamSummary } from '@/lib/grade6Exam';

const GRADES = [3, 4, 5, 6, 7, 8, 9, 10];
const FIRST = 8;
const collectionsOf = (grade: number) => COLLECTION_ORDER.map(id => EXAM_COLLECTIONS[id]).filter(c => !!c.counts[grade as ExamGrade]);

/** Kho đề: chọn khối, mở tập đề, chép link gửi lớp. */
export default function TeacherLibrary() {
  const { rows, groups } = useTeacher();
  const [params, setParams] = useSearchParams();
  // Mở sẵn khối có nhiều bài nộp nhất trong 200 bài mới nhất.
  const busiest = useMemo(() => {
    const counts = new Map<number, number>();
    rows.slice(0, 200).forEach(r => counts.set(r.grade, (counts.get(r.grade) ?? 0) + 1));
    return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? groups[0]?.grade ?? 6;
  }, [rows, groups]);
  const asked = Number(params.get('khoi'));
  const grade = GRADES.includes(asked) ? asked : busiest;
  const stats = useMemo(() => paperStats(rows, 'all'), [rows]);
  const collections = collectionsOf(grade);
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const total = collections.reduce((sum, c) => sum + c.counts[grade as ExamGrade]!, 0);

  return <>
    <TeacherBar title="Kho đề" sub={grade === 10 ? 'Đề thi vào lớp 10' : `Khối ${grade} có ${total} đề trong ${collections.length} tập`}>
      <Link className="ghost adm-btn" to="/admin/import"><FilePlus2 aria-hidden />Thêm đề</Link>
    </TeacherBar>
    <div className="pills adm-pills" role="group" aria-label="Chọn khối">{GRADES.map(g => <button key={g} type="button" className={`pill ${g === grade ? 'on' : ''}`} aria-pressed={g === grade} onClick={() => setParams({ khoi: String(g) }, { replace: true })}>{g === 10 ? 'Vào 10' : `Khối ${g}`}</button>)}</div>
    {grade === 10 ? <Grade10 stats={stats} /> : collections.map((collection, i) => {
      const key = `${grade}-${collection.id}`;
      const open = toggled[key] ?? i === 0;
      const count = collection.counts[grade as ExamGrade]!;
      const done = [...stats.keys()].filter(k => { const [g, id] = k.split('|'); return Number(g) === grade && examInfo(grade, id).set === collection.id; }).length;
      return <section key={key} className="adm-set">
        <h2><button type="button" className="adm-set__h" aria-expanded={open} onClick={() => setToggled(old => ({ ...old, [key]: !open }))}><span>{collection.heading}</span><small>{count} {collection.noun}{done ? ` · ${done} ${collection.noun} đã có bạn nộp` : ''}</small><ChevronDown className="ico" aria-hidden /></button></h2>
        {open && <PaperList grade={grade as ExamGrade} collection={collection.id} stats={stats} />}
      </section>;
    })}
    <h2 className="adm-tools">Công cụ khác</h2>
    <div className="rowlist adm-menu">
      <Link to="/admin/exams"><FileText aria-hidden /><span className="grow"><b>Đề đã thêm</b><small>Các đề cô đưa lên từ file</small></span><ChevronRight className="ico" aria-hidden /></Link>
      <Link to="/admin/video-lessons"><Video aria-hidden /><span className="grow"><b>Video bài học</b></span><ChevronRight className="ico" aria-hidden /></Link>
      <Link to="/admin/analytics"><BarChart3 aria-hidden /><span className="grow"><b>Thống kê</b><small>Bài luyện trong sách</small></span><ChevronRight className="ico" aria-hidden /></Link>
    </div>
  </>;
}

function useCopyLink() {
  const { toast } = useToast();
  return async (path: string, name: string) => {
    const link = window.location.origin + path;
    toast(await copyText(link) ? { title: `Đã chép link ${name}`, description: 'Cô dán vào nhóm lớp là các bạn vào làm được.' } : { variant: 'destructive', title: 'Máy này không cho chép', description: link });
  };
}

function PaperList({ grade, collection, stats }: { grade: ExamGrade; collection: ExamCollectionId; stats: Map<string, PaperStat> }) {
  const config = EXAM_COLLECTIONS[collection];
  const copy = useCopyLink();
  const [all, setAll] = useState(false);
  const { data, isLoading } = useQuery<ExamSummary[]>({
    queryKey: ['teacher-papers', grade, collection], staleTime: Infinity, refetchOnWindowFocus: false,
    queryFn: async () => {
      const response = await fetch(`/data/${config.folder(grade)}/index.json`);
      if (!response.ok) throw new Error('index');
      return response.json();
    },
  });
  const count = config.counts[grade] ?? 0;
  // Không tải được mục lục thì vẫn có số đề và link.
  const papers = Array.from({ length: count }, (_, i) => {
    const id = config.idPrefix(grade) + String(i + 1).padStart(2, '0');
    return { id, info: examInfo(grade, id), summary: data?.find(p => p.id === id), stat: stats.get(`${grade}|${id}`) };
  });
  // Đề đang có bạn làm đứng trước.
  const sorted = [...papers.filter(p => p.stat), ...papers.filter(p => !p.stat)];
  const shown = all ? sorted : sorted.slice(0, FIRST);
  return <>
    {sorted.some(p => p.stat) && <p className="dim adm-strong">Cột nhỏ là số bạn theo từng mức điểm, từ 1 đến 10.</p>}
    <div>{shown.map(({ id, info, summary, stat }) => {
      const sub = collection === 'nbprimary' ? summary?.subtitle : '';
      return <div key={id} className="exrow">
        <div className="exrow__n"><b>{info.name}</b><small>{[sub, summary ? `${summary.questionCount} câu` : isLoading ? 'đang tải…' : '', summary?.audioCount ? 'có bài nghe' : '', stat ? `${stat.pupils} bạn đã nộp` : ''].filter(Boolean).join(' · ')}</small></div>
        {stat && <div className="exrow__d"><Histogram stat={stat} name={info.name} /><span className="bigsc num">{stat.average.toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}<small className="dim"> TB</small></span></div>}
        <button type="button" className="ghost adm-btn" onClick={() => void copy(info.path!, info.name)}><Link2 aria-hidden />Chép link gửi lớp</button>
        <Link className="txt adm-see" to={info.path!}>Xem đề</Link>
      </div>;
    })}</div>
    {!all && sorted.length > FIRST && <button type="button" className="ghost mt-4" onClick={() => setAll(true)}>Xem hết {sorted.length} {config.noun}</button>}
  </>;
}

function Histogram({ stat, name }: { stat: PaperStat; name: string }) {
  const top = Math.max(...stat.histogram);
  const text = stat.histogram.map((n, i) => (n ? `mức ${i + 1} điểm: ${n} bạn` : '')).filter(Boolean).join(', ');
  return <div className="hist" role="img" aria-label={`Phân bố điểm ${name}: ${text}`} title={text}>{stat.histogram.map((n, i) => <i key={i} style={{ height: `${Math.round(n / top * 100)}%` }} />)}</div>;
}

const G10_SETS = [
  { name: 'Đề thi thử vào 10', note: 'Đề của các trường, làm trên web có chấm điểm', path: '/grade/10/tests' },
  { name: 'Đề dự đoán vào 10 Ninh Bình', note: 'Ms Mai Phương · 2026-2027', path: '/grade/10/tests/du-doan-ninh-binh' },
];
function Grade10({ stats }: { stats: Map<string, PaperStat> }) {
  const copy = useCopyLink();
  const { rows } = useTeacher();
  const done = [...stats].filter(([key]) => key.startsWith('10|'));
  const title = (id: string) => rows.find(r => r.grade === 10 && r.examId === id)?.examTitle || id;
  return <section className="adm-set">
    {G10_SETS.map(set => <div key={set.path} className="exrow">
      <div className="exrow__n"><b>{set.name}</b><small>{set.note}</small></div>
      <button type="button" className="ghost adm-btn" onClick={() => void copy(set.path, set.name)}><Link2 aria-hidden />Chép link gửi lớp</button>
      <Link className="txt adm-see" to={set.path}>Xem đề</Link>
    </div>)}
    {done.length > 0 && <><h2 className="mt-8">Đề đã có bạn nộp</h2>{done.map(([key, stat]) => { const name = title(key.slice(3)); return <div key={key} className="exrow">
      <div className="exrow__n"><b>{name}</b><small>{stat.pupils} bạn đã nộp</small></div>
      <div className="exrow__d"><Histogram stat={stat} name={name} /><span className="bigsc num">{stat.average.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}<small className="dim"> TB</small></span></div>
    </div>; })}</>}
  </section>;
}
