import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Camera, Check, ClipboardList, Layers, Mic, Repeat, Volume2, Video } from 'lucide-react';
import PageShell from '@/components/PageShell';
import ExamCollections from '@/components/ExamCollections';
import { useAuth } from '@/contexts/AuthContext';
import { gradeConfig } from '@/data/types';
import { loadSGKData } from '@/data/loader';
import { getProgress, isOnboarded } from '@/lib/progress';
import type { EmojiPic, NoelPic } from '@/noel/pics';
import { Emo, Pic, Sheet, Waiting, orn, ornSize, type OrnColor } from '@/noel/ui';

const ICONS: ({ noel: NoelPic } | { emo: EmojiPic })[] = [{ emo: 'gradcap' }, { noel: 'cottage' }, { emo: 'rabbit' }, { noel: 'bicycle' }, { noel: 'picture' }, { noel: 'gifts' }, { emo: 'books' }, { noel: 'snowman' }, { noel: 'camera' }, { noel: 'apple' }, { noel: 'reindeer' }, { emo: 'rocket' }, { noel: 'bell' }, { noel: 'headphones' }, { emo: 'trophy' }, { noel: 'tree' }];
const GRADE10: [to: string, color: OrnColor, pic: EmojiPic, label: string, note: string][] = [
  ['vocab', 'gold', 'books', 'Từ vựng', '11 chủ đề'], ['grammar', 'violet', 'open-book', 'Ngữ pháp', '9 chuyên đề'], ['exercises', 'ice', 'gradcap', 'Đọc hiểu', '7 dạng bài'],
  ['writing', 'pine', 'pencil', 'Viết', 'câu, thư, đoạn văn'], ['tests', 'red', 'rocket', 'Đề thi thử', 'có chấm điểm'], ['tests/du-doan-ninh-binh', 'pink', 'star', 'Dự đoán Ninh Bình', '17 đề'],
];

function Grade10() {
  return <>
    <div className="head"><h1>Ôn thi vào 10</h1><p>Chạm một quả châu để luyện.</p></div>
    <div className="extras" style={{ maxWidth: 720, margin: '44px auto 0' }}>
      {GRADE10.map(([to, color, pic, label, note]) => <Link key={to} to={`/grade/10/${to}`} className="exam10"><span className={orn(color)} style={ornSize(112)}><Emo name={pic} className="pic3" /></span><b>{label}</b><small>{note}</small></Link>)}
    </div>
    <div className="extras"><Link className="ghost" to="/practice/camera/10"><Camera aria-hidden /> Giơ tay chọn đáp án</Link><Link className="ghost" to="/video-lessons"><Video aria-hidden /> Video</Link><Link className="ghost" to="/grades?change=1"><Repeat aria-hidden /> Đổi lớp</Link></div>
  </>;
}

/** «Sách»: mỗi unit một quả cầu tuyết; chọn quả cầu thì ba bước Từ vựng → Ngữ pháp → Bài tập hiện ngay dưới. */
export default function GradePage() {
  const { gradeId } = useParams();
  const grade = Number(gradeId);
  const [params, setParams] = useSearchParams();
  const { user, profile } = useAuth();
  const [exams, setExams] = useState(false);
  const shelf = useRef<HTMLDivElement>(null);
  const sgk = useQuery({ queryKey: ['sgk', grade], queryFn: () => loadSGKData(grade), enabled: grade >= 3 && grade <= 9, staleTime: Infinity });
  const { data: progress, isLoading: progressLoading } = useQuery({ queryKey: ['progress', user?.uid], queryFn: () => getProgress(user!.uid), enabled: !!user && isOnboarded(profile), staleTime: 60_000 });
  const units = Object.entries(sgk.data?.units ?? {});
  const done = new Set((progress?.quizHistory ?? []).filter(q => q.grade === grade).map(q => q.unit));
  const firstOpen = units.findIndex(([id]) => !done.has(id));
  const picked = units.findIndex(([id]) => id === params.get('unit'));
  const index = picked >= 0 ? picked : Math.max(0, firstOpen);
  const ready = units.length > 0 && !progressLoading;
  // Đưa quả cầu đang chọn vào giữa kệ; chỉ cuộn kệ, không cuộn trang.
  useEffect(() => {
    const box = shelf.current;
    const on = box?.querySelector<HTMLElement>('.on');
    if (box && on) box.scrollLeft = on.offsetLeft - (box.clientWidth - on.offsetWidth) / 2;
  }, [index, ready]);

  if (!gradeConfig[grade]) return <PageShell><main className="nx-wait">Không tìm thấy lớp này.<Link className="go mt-5" to="/grades?change=1">Chọn lớp</Link></main></PageShell>;
  if (grade === 10) return <PageShell><main className="nx-top"><Grade10 /></main></PageShell>;
  const unit = units[index];
  const base = unit && `/grade/${grade}`;
  return <PageShell>
    <main className="nx-top">
      <div className="head"><h1>Sách lớp {grade}</h1><p>{grade <= 5 ? 'iLearn Smart Start' : 'Global Success'} · Chọn một quả cầu</p></div>
      {sgk.isLoading || (units.length > 0 && !ready) ? <Waiting>Đang mở sách…</Waiting> : !unit ? <div className="nx-wait">Chưa mở được sách.<button type="button" className="go mt-5" onClick={() => void sgk.refetch()}>Thử lại</button></div> : <>
        <div className="shelf" ref={shelf}>
          {units.map(([id, u], i) => { const icon = ICONS[i % ICONS.length]; return <button key={id} type="button" className={`globe ${i === index ? 'on' : ''} ${done.has(id) ? 'done' : ''}`} aria-pressed={i === index} aria-label={`Unit ${id}: ${u.title}${done.has(id) ? ', đã học xong' : ''}`} onClick={() => setParams({ unit: id }, { replace: true })}>
            <span className="globe__glass">{'noel' in icon ? <Pic name={icon.noel} /> : <Emo name={icon.emo} />}</span><span className="globe__base">UNIT {id}{done.has(id) ? ' ✓' : ''}</span>
          </button>; })}
        </div>
        <div className="unit-d" key={unit[0]}>
          <h2>Unit {unit[0]} · {unit[1].title}</h2>
          <p>{done.has(unit[0]) ? 'Em đã học xong. Ôn lại lúc nào cũng được.' : 'Đi lần lượt ba bước nhé.'}</p>
          <div className="steps3">
            <Link to={`${base}/vocab/${unit[0]}`} className={done.has(unit[0]) ? '' : 'now'}><span className={orn(done.has(unit[0]) ? 'gold' : 'red')}>{done.has(unit[0]) ? <Check className="ico" /> : <Emo name="books" className="pic3" />}</span>Từ vựng<small>{unit[1].vocabulary.length} từ</small></Link>
            <Link to={`${base}/grammar/${unit[0]}`}><span className={orn(done.has(unit[0]) ? 'gold' : 'violet')}>{done.has(unit[0]) ? <Check className="ico" /> : <Emo name="open-book" className="pic3" />}</span>Ngữ pháp<small>{unit[1].grammar?.length ? `${unit[1].grammar.length} điểm` : 'ghi nhớ'}</small></Link>
            <Link to={`${base}/exercises/${unit[0]}`}><span className={orn(done.has(unit[0]) ? 'gold' : 'ice')}>{done.has(unit[0]) ? <Check className="ico" /> : <Emo name="pencil" className="pic3" />}</span>Bài tập<small>{unit[1].exercises.length} câu</small></Link>
          </div>
        </div>
        <div className="extras">
          <button type="button" className="ghost" onClick={() => setExams(true)}><ClipboardList aria-hidden /> Đề thi lớp {grade}</button>
          <Link className="ghost" to={`/phonetics/${grade}`}><Volume2 aria-hidden /> Phát âm</Link>
          <Link className="ghost" to={`/practice/shadowing/${grade}`}><Mic aria-hidden /> Luyện nói</Link>
          <Link className="ghost" to="/video-lessons"><Video aria-hidden /> Video</Link>
          <Link className="ghost" to={`/grade/${grade}/camera`}><Camera aria-hidden /> Giơ tay chọn</Link>
          {grade === 9 && <Link className="ghost" to="/grade/10"><Layers aria-hidden /> Ôn thi vào 10</Link>}
          <Link className="ghost" to="/grades?change=1"><Repeat aria-hidden /> Đổi lớp</Link>
        </div>
      </>}
    </main>
    <Sheet open={exams} onOpenChange={setExams} title={`Đề của lớp ${grade}`}><ExamCollections grade={grade} onPick={() => setExams(false)} /></Sheet>
  </PageShell>;
}
