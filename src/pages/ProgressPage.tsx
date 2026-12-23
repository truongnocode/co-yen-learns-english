import { useState, type CSSProperties, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { PawPrint, Pencil, Trophy } from 'lucide-react';
import PageShell from '@/components/PageShell';
import { useAuth } from '@/contexts/AuthContext';
import { getSpecies } from '@/data/pets';
import { examRef } from '@/lib/examHistory';
import { loadMyReviews, loadMySubmissions, type MySubmission } from '@/lib/mySubmissions';
import { getNextStage, getPetData, getStageLabel, PET_STAGES } from '@/lib/pet';
import { calcXP, getProgress } from '@/lib/progress';
import { Emo, ORN_COLORS, Pic, Say, Sheet, Waiting, orn, vnNumber } from '@/noel/ui';

const SPOTS = [[38, 40], [61, 40], [26, 58], [50, 60], [74, 58], [15, 77], [33, 80], [50, 81], [67, 80], [85, 77]];
const day = (at: number) => new Date(at).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
const title = (s: MySubmission) => s.examTitle || 'Bài đã nộp';

function NameSheet({ onClose }: { onClose: () => void }) {
  const { profile, completeOnboarding } = useAuth();
  const [name, setName] = useState(profile?.studentName ?? '');
  const [state, setState] = useState<'idle' | 'saving' | 'error'>('idle');
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !profile?.grade || !profile.phone) return;
    setState('saving');
    try { await completeOnboarding({ studentName: name.trim(), grade: profile.grade, phone: profile.phone }); onClose(); } catch { setState('error'); }
  };
  return <Sheet open onOpenChange={open => { if (!open) onClose(); }} title="Tên của em">
    <form onSubmit={save}>
      <label className="field">Họ và tên<input value={name} onChange={e => setName(e.target.value)} maxLength={100} autoComplete="name" /></label>
      {state === 'error' && <p className="onb__err" role="alert">Chưa lưu được. Em thử lại nhé.</p>}
      <div className="sheet__acts"><button type="submit" className="go go--wide" disabled={!name.trim() || state === 'saving'}>{state === 'saving' ? 'Đang lưu…' : 'Lưu'}</button></div>
    </form>
  </Sheet>;
}

/** «Của em»: cây thông treo điểm các đề đã nộp, nhật ký kèm lời cô, số liệu học và bạn đồng hành. */
export default function ProgressPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const [rename, setRename] = useState(false);
  const [all, setAll] = useState(false);
  const progressQuery = useQuery({ queryKey: ['progress', user?.uid], queryFn: () => getProgress(user!.uid), enabled: !!user, staleTime: 60_000 });
  const subsQuery = useQuery({ queryKey: ['my-submissions', user?.uid], queryFn: () => loadMySubmissions(user!.uid), enabled: !!user, staleTime: 60_000 });
  const subs = subsQuery.data ?? [];
  const recent = subs.slice(0, 12);
  const { data: reviews = {} } = useQuery({ queryKey: ['my-reviews', user?.uid, recent.map(s => s.id).join()], queryFn: () => loadMyReviews(recent.map(s => s.id)), enabled: recent.length > 0, staleTime: 60_000 });
  const { data: pet } = useQuery({ queryKey: ['pet', user?.uid], queryFn: () => getPetData(user!.uid), enabled: !!user });
  if (!user && !authLoading) return <PageShell><div className="nx-wait"><p role="alert">Chưa kết nối được. Em kiểm tra mạng rồi tải lại trang nhé.</p><button type="button" className="go mt-5" onClick={() => window.location.reload()}>Tải lại</button></div></PageShell>;
  if (!user || progressQuery.isLoading || subsQuery.isLoading) return <PageShell><Waiting>Đang trang trí cây thông…</Waiting></PageShell>;

  const progress = progressQuery.data;
  const name = (profile?.studentName || '').trim().split(/\s+/).pop() || 'em';
  const graded = subs.filter(s => s.total > 0);
  const average = graded.length ? graded.reduce((sum, s) => sum + s.score, 0) / graded.length : null;
  const hung = graded.slice(0, SPOTS.length).reverse();
  const diary = [
    ...subs.map(s => ({ key: s.id, at: s.finishedAt, score: s.total > 0 ? vnNumber(s.score) : '–', title: title(s), note: `${day(s.finishedAt)} · ${s.mode === 'test' ? 'Kiểm tra' : 'Luyện tập'}${s.total ? ` · đúng ${s.correct}/${s.total} câu` : ''}`, to: examRef(s.examId)?.to, review: reviews[s.id], waits: s.mode === 'test' && s.manual > 0 })),
    ...(progress?.quizHistory ?? []).map((q, i) => ({ key: `quiz-${i}`, at: new Date(q.date).getTime(), score: vnNumber(q.total ? q.score / q.total * 10 : 0), title: q.unit === 'dynamic' ? `Đề tự tạo · Lớp ${q.grade}` : `Bài tập Unit ${q.unit} · Lớp ${q.grade}`, note: `${day(new Date(q.date).getTime())} · đúng ${q.score}/${q.total} câu`, to: undefined, review: undefined, waits: false })),
  ].sort((a, b) => b.at - a.at);
  const next = pet ? getNextStage(pet.stage) : null;
  const from = pet ? PET_STAGES.find(s => s.stage === pet.stage)!.threshold : 0;

  return <PageShell>
    <main className="nx-top">
      <div className="head"><h1>Cây thông của <span className="shine">{name}</span></h1></div>
      <div className="mine">
        <div>
          <div className="xtree">
            <Pic name="tree-bare" className="tree__img" /><Emo name="star" className="tree__star" />
            {SPOTS.map(([x, y], i) => {
              const s = hung[i];
              const style = { '--x': `${x}%`, '--y': `${y}%`, '--dl': `${i * 0.05}s` } as CSSProperties;
              return s
                ? <span key={s.id} role="img" aria-label={`${title(s)}: ${vnNumber(s.score)} điểm`} title={title(s)} className={orn(ORN_COLORS[i % ORN_COLORS.length])} style={style}>{vnNumber(s.score)}</span>
                : <span key={i} className="bb bb--glass" style={style} aria-hidden="true" />;
            })}
          </div>
          <p className="tree__cap">{hung.length >= SPOTS.length ? 'Cây thông đã đầy quả châu!' : hung.length ? 'Nộp thêm đề để treo thêm quả châu.' : 'Mỗi đề em nộp là một quả châu.'}</p>
        </div>
        <div>
          <p className="statline">{!subsQuery.data ? null : subs.length ? <>Em đã nộp <b>{subs.length} đề</b>{average !== null && <>, điểm trung bình <b>{vnNumber(average)}</b></>}. </> : <>Em chưa nộp đề nào. </>}{progress && <>Em biết <b>{progress.wordsLearned?.length ?? 0} từ</b>, làm <b>{progress.quizzesDone ?? 0} bài tập</b>, được <b>{calcXP(progress)} điểm</b>.</>}</p>
          {(subsQuery.isError || progressQuery.isError) && <p className="dim mt-3" role="alert">Chưa tải được hết bài của em. Em kiểm tra mạng rồi mở lại trang nhé.</p>}
          {diary.length > 0 && <div className="tl">
            {diary.slice(0, all ? 60 : 5).map(row => <div className="tl__i" key={row.key}>
              <span className="sc num">{row.score}</span>{row.to ? <Link to={row.to}><b>{row.title}</b></Link> : <b>{row.title}</b>}
              <small>{row.note}</small>
              {row.review?.writingScore !== null && row.review?.writingScore !== undefined && <small>Cô chấm phần viết: {vnNumber(row.review.writingScore)} điểm</small>}
              {row.review?.comment ? <Say who="Cô Yến viết">{row.review.comment}</Say> : row.waits && !row.review && <small>Phần viết đang chờ cô chấm</small>}
            </div>)}
          </div>}
          {diary.length > 5 && !all && <button type="button" className="ghost mb-4" onClick={() => setAll(true)}>Xem thêm</button>}
          <Link to="/pet" className="petline">
            <img src={getSpecies(pet?.type ?? 'rabbit').img} alt="" />
            <span className="min-w-0 flex-1"><b>{pet ? pet.name : 'Chọn bạn đồng hành'}</b><small>{!pet ? 'Bạn nhỏ lớn lên khi em làm bài đúng' : next ? `${getStageLabel(pet.stage)} · thêm ${next.threshold - pet.energy} năng lượng nữa là lớn` : `${getStageLabel(pet.stage)} · cấp cao nhất`}</small>
              {pet && <span className="bar"><i style={{ width: `${next ? Math.min(100, (pet.energy - from) / (next.threshold - from) * 100) : 100}%` }} /></span>}</span>
          </Link>
          <div className="extras extras--l">
            <Link className="ghost" to={`/leaderboard${profile?.grade ? `?grade=${profile.grade}` : ''}`}><Trophy aria-hidden /> Bảng xếp hạng</Link>
            <Link className="ghost" to="/pet"><PawPrint aria-hidden /> Bạn đồng hành</Link>
            {profile?.studentName && <button type="button" className="ghost" onClick={() => setRename(true)}><Pencil aria-hidden /> Sửa tên</button>}
          </div>
        </div>
      </div>
    </main>
    {rename && <NameSheet onClose={() => setRename(false)} />}
  </PageShell>;
}
