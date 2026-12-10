import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Megaphone, PenLine } from 'lucide-react';
import { useTeacher } from '@/components/admin/teacherContext';
import { BasisPills, DataNote, Legend, ScoreBall, TeacherBar } from '@/components/admin/teacherUi';
import { fullDay } from '@/components/admin/teacherFormat';
import NoteSheet from '@/components/admin/NoteSheet';
import PupilCluster from '@/components/admin/PupilCluster';
import { DAY, examName, hardQuestions, latestScore, pupilKey, quietPupils, SKILL_LABEL, todayCounts, underFive, type HardQuestion } from '@/lib/teacherData';
import { loadSubmission } from '@/lib/examSubmissions';
import { Sheet, Waiting, vnNumber } from '@/noel/ui';

const GROUPS_SHOWN = 6;
const pupilPath = (key: string) => `/admin/students/${encodeURIComponent(key)}`;

/** Màn mở đầu của cô: một câu tóm tắt, các lớp dạng chùm quả châu, những việc cần để ý. */
export default function TeacherToday() {
  const { rows, pupils, groups, loading, error, refresh, basis, waiting, checking } = useTeacher();
  const [now] = useState(Date.now);
  const [chosenGrade, setGrade] = useState<number | null>(null);
  const [allGroups, setAllGroups] = useState(false);
  const [picked, setPicked] = useState('');
  const [noting, setNoting] = useState(false);
  const [question, setQuestion] = useState<HardQuestion | null>(null);

  const counts = useMemo(() => todayCounts(rows, now), [rows, now]);
  const low = useMemo(() => underFive(pupils, basis, now), [pupils, basis, now]);
  const hard = useMemo(() => hardQuestions(rows, basis, now), [rows, basis, now]);
  // Chỉ nhắc các bạn còn học gần đây; ai nghỉ hẳn từ lâu thì thôi.
  const quiet = useMemo(() => quietPupils(pupils, now).filter(p => p.lastAt > now - 45 * DAY), [pupils, now]);
  const waitingPupils = useMemo(() => new Set(waiting.map(pupilKey)), [waiting]);
  const grades = useMemo(() => [...new Set(groups.map(g => g.grade))], [groups]);
  // Mở sẵn khối có nhiều bài nhất trong 7 ngày qua.
  const grade = useMemo(() => {
    if (chosenGrade !== null) return chosenGrade;
    const recent = (g: number) => rows.filter(r => r.grade === g && r.at > now - 7 * DAY).length;
    return grades.length ? grades.reduce((best, g) => (recent(g) > recent(best) ? g : best), grades[0]) : null;
  }, [chosenGrade, grades, rows, now]);
  const gradeGroups = useMemo(() => groups.filter(g => g.grade === grade).sort((a, b) => b.pupils.length - a.pupils.length), [groups, grade]);
  const bar = <TeacherBar title="Lớp của cô Yến" sub={fullDay(now)} />;

  if (loading) return <>{bar}<Waiting>Đang mở sổ lớp…</Waiting></>;
  if (!rows.length) return <>
    {bar}
    <p className="t-say">{error ? 'Chưa tải được bài của học sinh.' : 'Chào cô Yến. Chưa thấy bạn nào nộp bài.'}</p>
    {error ? <button type="button" className="go mt-6" onClick={refresh}>Thử lại</button> : <>
      <p className="nx-lead">Cô gửi đề cho lớp, bài các bạn nộp sẽ hiện ở đây.</p>
      <Link className="go mt-6" to="/admin/library">Mở kho đề</Link>
    </>}
  </>;

  const shown = allGroups ? gradeGroups : gradeGroups.slice(0, GROUPS_SHOWN);
  const pick = pupils.find(p => p.key === picked);
  const pickRow = pick && latestScore(pick, basis);
  return <>
    {bar}
    <p className="t-say">
      Chào cô Yến. {counts.today > 0 ? <>Hôm nay có <Link className="tok" to="/admin/results">{counts.today} bài mới nộp</Link>. </>
        : counts.week > 0 ? <>Hôm nay chưa thấy bài mới, 7 ngày qua có <Link className="tok" to="/admin/results">{counts.week} bài nộp</Link>. </>
          : <>7 ngày qua chưa thấy bài nộp nào. </>}
      {waiting.length > 0 && <><Link className="tok tok--hot" to="/admin/grading">{waiting.length} bài viết</Link> đang chờ cô chấm. </>}
      {waiting.length === 0 && !checking && <>Không có bài viết nào chờ chấm. </>}
      {low.length > 0 && <><Link className="tok tok--cool" to="/admin/students?loc=duoi5">{low.length} bạn</Link> dưới 5 điểm ở bài gần nhất. </>}
      {hard[0] && <>Sai nhiều nhất là <button type="button" className="tok" onClick={() => setQuestion(hard[0])}>câu {hard[0].number}, {examName(hard[0])}</button>.</>}
    </p>
    <div className="adm-cta">{waiting.length > 0 ? <Link className="go" to="/admin/grading"><PenLine aria-hidden />Chấm {waiting.length} bài viết</Link> : <Link className="go" to="/admin/scores">Xem bảng điểm</Link>} <button type="button" className="ghost" onClick={() => setNoting(true)}><Megaphone aria-hidden />Dặn học sinh</button></div>

    <div className="t-two">
      <div>
        <h2>Các lớp của cô<small>mỗi quả châu là một bạn, số là điểm bài gần nhất</small></h2>
        <div className="adm-filters">
          {grades.length > 1 && <div className="pills adm-pills" role="group" aria-label="Chọn khối">
            {grades.map(g => <button key={g} type="button" className={`pill ${g === grade ? 'on' : ''}`} aria-pressed={g === grade} onClick={() => { setGrade(g); setAllGroups(false); setPicked(''); }}>Khối {g}</button>)}
          </div>}
          <BasisPills />
        </div>
        <Legend waiting empty={basis === 'test' ? 'chưa thấy bài kiểm tra' : 'chưa thấy bài nộp'} />
        <div className="clusters">{shown.map(group => <PupilCluster key={group.key} label={group.label} pupils={group.pupils} basis={basis} waitingPupils={waitingPupils} picked={picked} onPick={setPicked} />)}</div>
        {!allGroups && gradeGroups.length > GROUPS_SHOWN && <button type="button" className="ghost" onClick={() => setAllGroups(true)}>Xem thêm {gradeGroups.length - GROUPS_SHOWN} lớp</button>}
        <div className={`pickline adm-pick ${pick ? 'on' : ''}`} aria-live="polite">{pick ? <>
          <span className="adm-pick__t"><b>{pick.name}</b><small>{pick.groupLabel} · {pickRow ? `${vnNumber(pickRow.score)} điểm, ${examName(pickRow)}` : 'chưa thấy bài nộp'}{waitingPupils.has(pick.key) ? ' · có bài viết chờ chấm' : ''}</small></span>
          <Link className="ghost" to={pupilPath(pick.key)}>Mở trang</Link>
        </> : 'Cô bấm vào một quả châu để xem bạn đó.'}</div>
      </div>
      <div className="adm-side">
        {low.length > 0 && <section>
          <h2>Dưới 5 điểm ở bài gần nhất</h2>
          <div className="rowlist">{low.slice(0, 4).map(({ pupil, row }) => <Link key={pupil.key} to={pupilPath(pupil.key)}>
            <ScoreBall score={row.score} /><span className="grow"><b>{pupil.name}</b><small>{pupil.groupLabel} · {examName(row)}</small></span><ChevronRight className="ico" aria-hidden />
          </Link>)}</div>
          {low.length > 4 && <Link className="txt adm-more" to="/admin/students?loc=duoi5">Xem cả {low.length} bạn</Link>}
        </section>}
        {hard.length > 0 && <section>
          <h2>Câu cả nhóm hay sai<small>14 ngày qua</small></h2>
          <div className="rowlist">{hard.slice(0, 4).map(q => <button key={q.key} type="button" onClick={() => setQuestion(q)}>
            <span className="grow"><b>Câu {q.number} · {examName(q)}</b><small>Khối {q.grade}{q.skill ? ` · ${SKILL_LABEL[q.skill]}` : ''} · {q.correct}/{q.total} bạn làm đúng</small></span><ChevronRight className="ico" aria-hidden />
          </button>)}</div>
        </section>}
        {quiet.length > 0 && <section>
          <h2>Chưa thấy lượt nộp 7 ngày qua</h2>
          <div className="rowlist"><Link to="/admin/students?loc=vang"><span className="grow"><b>{quiet.length} bạn</b><small>{quiet.slice(0, 4).map(p => p.name).join(', ')}{quiet.length > 4 ? '…' : ''}</small></span><ChevronRight className="ico" aria-hidden /></Link></div>
        </section>}
        {!low.length && !hard.length && !quiet.length && <section><h2>Mọi thứ đều ổn</h2><p className="nx-lead">Chưa có bạn nào hay câu nào cần cô để ý.</p></section>}
      </div>
    </div>
    <DataNote />
    {noting && <NoteSheet grade={grade ?? 6} open onOpenChange={setNoting} />}
    <QuestionSheet question={question} onClose={() => setQuestion(null)} />
  </>;
}

/** Nội dung câu nhiều bạn sai: đề hỏi gì, đáp án, các bạn hay trả lời gì. Chỉ hiện chữ, không chạy HTML. */
function QuestionSheet({ question, onClose }: { question: HardQuestion | null; onClose: () => void }) {
  const { data, isLoading } = useQuery({
    queryKey: ['teacher-submission', question?.sampleId], enabled: !!question, staleTime: Infinity, retry: 1, refetchOnWindowFocus: false,
    queryFn: () => loadSubmission(question!.sampleId),
  });
  const full = data?.questions.find(q => q.id === question?.questionId);
  return <Sheet open={!!question} onOpenChange={open => { if (!open) onClose(); }} title={question ? `Câu ${question.number} · ${examName(question)}` : 'Câu hỏi'}>
    {question && <div className="adm-sheet">
      <p className="dim adm-strong">Khối {question.grade} · {question.correct}/{question.total} bạn làm đúng trong 14 ngày qua</p>
      {isLoading ? <p className="dim mt-4">Đang mở câu hỏi…</p> : full && <>
        {full.context && <details className="adm-ctx"><summary>Đoạn đọc, hướng dẫn</summary><p className="adm-pre">{full.context}</p></details>}
        <p className="adm-pre adm-q">{full.prompt}</p>
        {full.options.some(o => o.length > 2) && <p className="adm-pre dim">{full.options.join('\n')}</p>}
        {full.expected.length > 0 && <p className="mt-3"><b>Đáp án:</b> {full.expected.join(' / ')}</p>}
      </>}
      {question.wrong.length > 0 && <p className="mt-3"><b>Các bạn hay trả lời:</b> {question.wrong.map(([answer, n]) => `${answer || 'để trống'} (${n} bạn)`).join(', ')}</p>}
    </div>}
  </Sheet>;
}
