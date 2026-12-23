import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Check, Play } from 'lucide-react';
import PageShell from '@/components/PageShell';
import ExamCollections from '@/components/ExamCollections';
import GradeSelectDialog from '@/components/GradeSelectDialog';
import ProfileError from '@/components/ProfileError';
import { useAuth } from '@/contexts/AuthContext';
import { loadSGKData } from '@/data/loader';
import { checkAndUpdateStreak, getDailyTasks } from '@/lib/daily';
import { localAttempts } from '@/lib/examHistory';
import { getPetData } from '@/lib/pet';
import { getProgress, type UserProgress } from '@/lib/progress';
import { isChristmasSeason } from '@/lib/season';
import { getDueWords } from '@/lib/srs';
import { buildTrail, nightsToChristmas, type TrailStop } from '@/lib/trail';
import { within } from '@/lib/within';
import { getSpecies } from '@/data/pets';
import { freshNote, loadTeacherNote } from '@/lib/teacherNotes';
import type { NoelPic } from '@/noel/pics';
import { Bear, Emo, Pic, Sheet, Waiting, orn } from '@/noel/ui';

const XS = [50, 72, 32, 68, 28, 66, 44, 62];
const PROPS: NoelPic[] = ['tree', 'snowman', 'gifts', 'reindeer', 'cottage', 'bell', 'sleigh', 'candy-cane'];

function Trail({ stops }: { stops: TrailStop[] }) {
  const now = Math.max(0, stops.findIndex(s => s.state === 'now'));
  const ys: number[] = [];
  let y = 60;
  stops.forEach(s => { if (s.state === 'now' && ys.length) y += 84; ys.push(y); y += s.state === 'now' ? 190 : 165; });
  const height = y - 20;
  const path = (to: number) => { let d = `M${XS[0]} ${ys[0]}`; for (let k = 1; k <= to; k++) { const m = (ys[k - 1] + ys[k]) / 2; d += `C${XS[k - 1]} ${m} ${XS[k]} ${m} ${XS[k]} ${ys[k]}`; } return d; };
  const last = stops.length - 1;
  const whole = `${path(last)}C${XS[last]} ${height - 40} 50 ${height - 60} 50 ${height}`;
  return <div className="trail" style={{ height }}>
    <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" aria-hidden="true"><path className="road" d={whole} /><path className="lights" d={whole} /><path className="lights lights--done" d={path(now)} /></svg>
    {stops.map((stop, i) => <div key={stop.key}>
      <Pic name={PROPS[i]} className="prop" style={{ '--x': `${(XS[i] > 50) !== (stops[i + 1]?.state === 'now' && XS[i] <= 50) ? 14 : 86}%`, '--y': `${ys[i] + 26}px`, '--w': `${130 + (i % 3) * 26}px` } as CSSProperties} />
      <Link to={stop.to} className={`stop stop--${stop.state}`} style={{ '--x': `${XS[i]}%`, '--y': `${ys[i]}px`, '--dl': `${(i * 0.06).toFixed(2)}s` } as CSSProperties}>
        {stop.state === 'now' && <Bear className="rider" />}
        <span className={orn(stop.color)}>{stop.state === 'done' ? <Check className="ico" aria-hidden /> : stop.pic && <Emo name={stop.pic} className="pic3" />}</span>
        <span className="stop__cap">{stop.title}<small>{stop.note}</small></span>
      </Link>
    </div>)}
  </div>;
}

/** «Đường đi» — trang chính của em: việc đang làm và các chặng tiếp theo, dựng từ dữ liệu thật. */
export default function DashboardPage() {
  const navigate = useNavigate();
  const { user, profile, selectGrade, loading: authLoading, profileError } = useAuth();
  const [progress, setProgress] = useState<UserProgress | null>(null);
  const [loading, setLoading] = useState(true);
  const [exams, setExams] = useState(false);
  const grade = profile?.grade ?? null;

  useEffect(() => {
    if (authLoading || profileError) return;
    if (!user) { navigate('/'); return; }
    within(getProgress(user.uid).then(async p => {
      setProgress(p);
      const { streak } = await checkAndUpdateStreak(user.uid, p);
      setProgress({ ...p, dailyStreak: streak, lastActiveDate: new Date().toISOString().slice(0, 10) });
    })).catch(() => {}).finally(() => setLoading(false));
  }, [user, authLoading, profileError, navigate]);

  const sgk = useQuery({ queryKey: ['sgk', grade], queryFn: () => loadSGKData(grade!), enabled: !!grade && grade <= 9, staleTime: Infinity });
  const pet = useQuery({ queryKey: ['pet', user?.uid], queryFn: () => getPetData(user!.uid), enabled: !!user });
  const note = freshNote(useQuery({ queryKey: ['teacher-note', grade], queryFn: () => loadTeacherNote(grade!), enabled: !!grade && !!user, retry: false, staleTime: 5 * 60_000 }).data);
  const stops = useMemo(() => grade ? buildTrail({
    grade,
    units: Object.entries(sgk.data?.units ?? {}).map(([id, unit]) => ({ id, title: unit.title })),
    doneUnits: new Set((progress?.quizHistory ?? []).filter(q => q.grade === grade).map(q => q.unit)),
    dueWords: progress ? getDueWords(progress.srsData ?? {}).length : 0,
    attempts: localAttempts(),
  }) : [], [grade, sgk.data, progress]);

  if (user && profileError) return <ProfileError />;
  if (loading || authLoading || !user || (grade !== null && grade <= 9 && sgk.isLoading)) return <PageShell><Waiting>Đang thắp đèn đường đi…</Waiting></PageShell>;

  const name = (profile?.studentName || user.displayName || '').trim().split(/\s+/).pop() || 'em';
  const now = stops.find(s => s.state === 'now');
  const left = stops.filter(s => s.state !== 'done').length;
  const nights = isChristmasSeason() ? nightsToChristmas() : null;
  const daily = progress ? getDailyTasks(progress) : null;
  const today = [['reviewWords', 'ôn từ'], ['quizDone', 'làm một bài'], ['listenDone', 'nghe hoặc đọc']] as const;
  const missing = today.filter(([key]) => !daily?.[key]).map(([, label]) => label);
  return <PageShell scene="none">
    <main>
      <section className="hero">
        <div className="hero__bg" aria-hidden="true" />
        <div className="hello">
          {nights !== null && <div className="moon" role="img" aria-label={`Còn ${nights} đêm nữa là Giáng sinh`}><b>{nights}</b><small>đêm nữa</small></div>}
          <h1>Chào <span className="shine">{name}</span>!</h1>
          <p>Đi hết đường đèn này là tới cây thông.</p>
          <div className="whisper"><Emo name="carrot-char" /><div className="say"><b>{note ? 'Cô Yến dặn' : 'Cà Rốt nhắc'}</b>{note ? note : missing.length ? `Hôm nay em còn: ${missing.join(', ')}.` : 'Hôm nay em đã làm đủ ba việc. Giỏi quá!'}</div></div>
          {now && <Link className="go" to={now.to}><Play aria-hidden /> {now.title}</Link>}
          <button type="button" className="txt" onClick={() => setExams(true)}>Xem tất cả đề {grade === 10 ? 'vào 10' : `lớp ${grade}`}</button>
        </div>
        <div className="crew" aria-hidden="true"><Pic name="reindeer" className="crew__a" /><Bear className="crew__b" />{pet.data ? <img src={getSpecies(pet.data.type).img} alt="" className="crew__c" /> : <Emo name="rabbit" className="crew__c" />}<Pic name="snowman" className="crew__d" /></div>
      </section>
      <section className="land" aria-label="Đường đi của em">
        {stops.length > 0 && <Trail stops={stops} />}
        <div className="goal"><Pic name="tree" /><h2>Cây thông của em</h2><p>Còn {left} chặng nữa là tới nơi.</p><Link to="/progress" className="ghost mt-4">Xem cây thông</Link></div>
      </section>
    </main>
    <Sheet open={exams} onOpenChange={setExams} title={grade === 10 ? 'Đề ôn vào 10' : `Đề của lớp ${grade}`}>{grade && <ExamCollections grade={grade} onPick={() => setExams(false)} />}</Sheet>
    <GradeSelectDialog open={!!profile && !profile.grade} onSelect={g => void selectGrade(g).catch(() => {})} />
  </PageShell>;
}
