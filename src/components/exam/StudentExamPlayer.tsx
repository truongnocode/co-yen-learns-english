import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronLeft, ChevronRight, Flag, Grip, Lightbulb, RotateCcw, X } from 'lucide-react';
import PageShell from '@/components/PageShell';
import ExamProgressSync from '@/components/ExamProgressSync';
import { Emo, Pic, Sheet } from '@/noel/ui';
import { EXAM_COLLECTIONS, attemptKey, examResult, isAutoScored, isCorrectExamAnswer, newAttempt, type ExamAttempt, type ExamCollectionId, type ExamGrade, type ExamMode, type ExamSection, type Grade6Exam } from '@/lib/grade6Exam';
import { compactExamHtml, compactExamInstruction } from '@/lib/compactExamContent';
import { nextExamRevision, plainExamText, studentAttemptKey, type StudentIdentity } from '@/lib/examSubmissions';
import ConfirmSheet from './ConfirmSheet';
import ExamAudio from './ExamAudio';
import ExamQuestionView from './ExamQuestionView';
import ExamResultScreen from './ExamResultScreen';
import { IntroLead, Passage } from './ExamSectionIntro';
import { buildFlow, itemState, sectionIntro, trackFor, transcriptOpen, type FlowItem } from './examFlow';
import { readAttempt } from './examAttempt';

const LAMP = 'coyen:lamp';
const readLamp = () => { try { return localStorage.getItem(LAMP) !== '0'; } catch { return true; } };
const STATE_LABEL = { right: 'đúng', wrong: 'sai', wait: 'cô chấm' } as const;
const dot = (color: string) => ({ '--c': color }) as CSSProperties;

/** Làm bài: mỗi màn một câu. Cũng dùng để xem lại sau khi nộp. */
export default function StudentExamPlayer({ exam, mode, grade, collection, student, resumeUnnamed, restart, onChangeStudent }: { exam: Grade6Exam; mode: ExamMode; grade: ExamGrade; collection: ExamCollectionId; student: StudentIdentity; resumeUnnamed: boolean; restart: boolean; onChangeStudent: () => void }) {
  const config = EXAM_COLLECTIONS[collection];
  const { items, parts } = useMemo(() => buildFlow(exam), [exam]);
  const questions = useMemo(() => items.map(i => i.question), [items]);
  const storageKey = studentAttemptKey(attemptKey(exam.id, mode), student);
  const [attempt, setAttempt] = useState<ExamAttempt>(() => {
    const saved = restart ? newAttempt() : readAttempt(exam, mode, student) ?? (resumeUnnamed ? readAttempt(exam, mode) : null) ?? newAttempt();
    return { ...saved, identity: saved.identity ?? student };
  });
  const identity = attempt.identity!;
  const [storageError, setStorageError] = useState(false);
  const [confirm, setConfirm] = useState<'submit' | 'reset' | null>(null);
  const resultFocusTimer = useRef<number>();
  useEffect(() => () => {
    if (resultFocusTimer.current !== undefined) window.clearTimeout(resultFocusTimer.current);
  }, []);
  const answered = questions.filter(q => !!attempt.answers[q.id]?.trim()).length;
  const unanswered = questions.length - answered;
  const questionSources = useMemo(() => exam.sections.flatMap(section => section.questions.map(q => ({ id: q.id, number: q.number, section: compactExamInstruction(section.title), context: plainExamText(compactExamHtml(section.introHtml)), prompt: plainExamText(compactExamHtml(q.html, { questionNumber: q.number, manual: q.kind === 'manual' })), options: q.options ?? [], expected: q.answers }))), [exam]);
  const submissionValue = useMemo(() => ({ version: 1 as const, grade, examId: exam.id, examTitle: config.titlePrefix + exam.title, mode, startedAt: attempt.startedAt, finishedAt: attempt.finishedAt ?? Math.max(attempt.startedAt, attempt.revision ?? attempt.startedAt), state: attempt.submitted ? 'submitted' as const : 'in_progress' as const, revision: attempt.revision, answered, ...examResult(questions, attempt.answers), questions: questionSources.map((source, i) => ({ ...source, answer: attempt.answers[source.id] ?? '', status: !isAutoScored(questions[i]) ? 'manual' as const : isCorrectExamAnswer(questions[i], attempt.answers[source.id] ?? '') ? 'correct' as const : 'incorrect' as const })) }), [grade, exam.id, exam.title, config.titlePrefix, mode, attempt, answered, questionSources, questions]);
  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(attempt)); setStorageError(false); } catch { setStorageError(true); }
  }, [attempt, storageKey]);
  useEffect(() => {
    const guard = (event: BeforeUnloadEvent) => {
      // Flush the latest attempt even when navigation happens before the debounce.
      try { localStorage.setItem(storageKey, JSON.stringify(attempt)); } catch { if (!attempt.submitted && answered) { event.preventDefault(); event.returnValue = ''; } }
    };
    window.addEventListener('beforeunload', guard); return () => window.removeEventListener('beforeunload', guard);
  }, [attempt, answered, storageKey]);
  const onAnswer = (id: string, answer: string) => setAttempt(current => {
    if (current.submitted || mode === 'practice' && current.checked.includes(id) && isAutoScored(questions.find(q => q.id === id)!)) return current;
    return { ...current, revision: nextExamRevision(current.revision), answers: { ...current.answers, [id]: answer }, checked: mode === 'practice' && questions.find(q => q.id === id)?.options ? [...new Set([...current.checked, id])] : current.checked };
  });
  const onCheck = (id: string) => setAttempt(current => ({ ...current, checked: [...new Set([...current.checked, id])] }));

  /* ── Đang ở màn nào, câu nào ── */
  const [screen, setScreen] = useState<'question' | 'all' | 'result'>(attempt.submitted ? 'result' : 'question');
  const [wrongOnly, setWrongOnly] = useState(false);
  const [at, setAt] = useState(() => answered ? Math.max(0, items.findIndex(i => !attempt.answers[i.question.id]?.trim())) : 0);
  const [flags, setFlags] = useState<string[]>([]);
  const [sheet, setSheet] = useState<'map' | 'exit' | null>(null);
  const [lamp, setLamp] = useState(readLamp);
  const list = useMemo(() => wrongOnly && attempt.submitted ? items.filter(i => itemState(i.question, attempt) === 'wrong') : items, [wrongOnly, attempt, items]);
  const index = Math.min(at, list.length - 1);
  const item = list[index] as FlowItem | undefined;
  const last = index >= list.length - 1;
  const backTo = `/grade/${grade}/${config.segment}`;
  const go = (to: number) => setAt(Math.max(0, Math.min(list.length - 1, to)));
  const openQuestion = (no: number) => { setWrongOnly(false); setAt(no - 1); setScreen('question'); setSheet(null); };
  const toggleLamp = () => { setLamp(!lamp); try { localStorage.setItem(LAMP, lamp ? '0' : '1'); } catch { /* Chỉ là màu nền. */ } };

  const moved = useRef(false);
  useEffect(() => { if (moved.current) window.scrollTo(0, 0); moved.current = true; }, [item?.question.id, screen]);
  const onKey = useRef<(event: KeyboardEvent) => void>();
  onKey.current = event => {
    if (screen !== 'question' || sheet || confirm || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target instanceof Element && event.target.closest('input,textarea,select,[contenteditable]')) return;
    if (event.key === 'ArrowLeft') go(index - 1);
    if (event.key === 'ArrowRight') go(index + 1);
  };
  useEffect(() => {
    const key = (event: KeyboardEvent) => onKey.current?.(event);
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, []);
  // Câu ngắn nằm giữa màn. Chỉ tính khi mở câu hoặc xoay máy, để bấm đáp án không làm bố cục nhảy.
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    let width = -1;
    const place = () => {
      if (!box.current || window.innerWidth === width) return;
      width = window.innerWidth;
      box.current.style.marginTop = '0px';
      box.current.style.marginTop = `${Math.max(0, Math.min(150, Math.round((window.innerHeight - 190 - box.current.offsetHeight) * .4)))}px`;
    };
    place(); window.addEventListener('resize', place); return () => window.removeEventListener('resize', place);
  }, [item?.question.id, screen]);

  const intro = useMemo(() => item ? sectionIntro(exam, item.section) : null, [exam, item]);
  const audioFor = (section: ExamSection) => {
    const track = trackFor(exam, section);
    if (!track) return null;
    const used = items.filter(i => i.section === section);
    // Khóa theo file nghe: đổi câu, hay sang mục khác cùng file, thì thẻ <audio> vẫn là một.
    return <div key={track.src} role="region" aria-label={`Bài nghe cho ${section.title}`} className="ex-audio">
      <ExamAudio track={track} sectionId={section.id} startAt={section.audioStart} hint={used.length > 1 ? `Dùng cho câu ${used[0].no}–${used[used.length - 1].no}.` : undefined} />
      {transcriptOpen(exam, section, track, attempt, mode) && <details className="ex-more"><summary>Xem lời bài nghe</summary><p className="ex-transcript" lang="en">{track.transcript}</p></details>}
    </div>;
  };
  const question = (i: FlowItem, narrow: boolean) => <ExamQuestionView key={i.question.id} question={i.question} attempt={attempt} mode={mode} onAnswer={onAnswer} onCheck={onCheck} narrow={narrow} />;
  const count = `Đã làm ${answered}/${questions.length} câu / bài`;
  const saved = !attempt.submitted && <span className="saved">{storageError ? <span className="ex-bad">Không lưu được trên thiết bị này</span> : <><Check className="ico" aria-hidden />Đã lưu trên máy</>}<ExamProgressSync id={attempt.submissionId!} value={submissionValue} identity={identity} /></span>;

  const dialogs = <>
    <Sheet open={sheet === 'map'} onOpenChange={on => setSheet(on ? 'map' : null)} title="Bản đồ câu hỏi">
      <p className="dim ex-sheet-p">{attempt.submitted ? 'Chạm một câu để xem lại.' : count}</p>
      {parts.map((part, p) => <div key={part.key}><p className="part">Phần {p + 1} · {part.label}</p><div className="dots">{part.items.map(i => {
        const now = screen === 'question' && i === item;
        const state = attempt.submitted ? itemState(i.question, attempt) : null;
        const done = !!attempt.answers[i.question.id]?.trim();
        const flag = !state && flags.includes(i.question.id);
        const look = state === 'wrong' ? 'ex-wrong' : state === 'wait' ? 'ex-wait' : state === 'right' || done ? 'done' : '';
        return <button key={i.question.id} type="button" aria-label={`Câu ${i.no}, ${state ? STATE_LABEL[state] : flag ? 'để sau' : done ? 'đã làm' : 'chưa làm'}`} aria-current={now ? 'true' : undefined} className={`${look} ${flag ? 'flag' : ''} ${now ? 'now' : ''}`} onClick={() => openQuestion(i.no)}>{i.no}</button>;
      })}</div></div>)}
      <div className="legend">{attempt.submitted
        ? <><span><i style={dot('var(--gold)')} />đúng</span><span><i style={dot('var(--red)')} />sai</span><span><i className="ex-dash" />cô chấm</span></>
        : <><span><i style={dot('var(--gold)')} />đã làm</span>{mode === 'test' && <span><i className="ex-dash ex-dash--pink" />để sau</span>}<span><i />chưa làm</span></>}</div>
      <div className="sheet__acts">
        {attempt.submitted ? <button type="button" className="go go--wide" onClick={() => { setSheet(null); setScreen('result'); }}>Xem kết quả</button> : <button type="button" className="go go--wide" onClick={() => { setSheet(null); setConfirm('submit'); }}>Nộp bài</button>}
        <button type="button" className="ghost" onClick={() => { setSheet(null); setWrongOnly(false); setScreen(screen === 'all' ? 'question' : 'all'); }}>{screen === 'all' ? 'Từng câu một' : 'Xem cả đề'}</button>
      </div>
    </Sheet>
    <Sheet open={sheet === 'exit'} onOpenChange={on => setSheet(on ? 'exit' : null)} title="Bài chưa xong">
      <p className="dim ex-sheet-p">Bài đã được lưu trên máy này. Lần sau vào là làm tiếp được ngay.</p>
      <div className="who-line"><Emo name="bear" /><div><b>{identity.studentName}</b><small>{identity.className}</small></div><button type="button" className="txt" onClick={onChangeStudent}>Đổi học sinh</button></div>
      <p className="dim ex-sheet-p">{exam.title} · {mode === 'practice' ? 'Luyện tập' : 'Kiểm tra'}</p>
      <p className="dim ex-sheet-p">{exam.subtitle}</p>
      {exam.scopeHtml && <details className="ex-more"><summary>{config.noun === 'bài' ? 'Nội dung ôn tập của bài' : 'Nội dung kiểm tra của đề'}</summary><div className="exam-explanation" lang="vi" dangerouslySetInnerHTML={{ __html: exam.scopeHtml }} /></details>}
      <div className="sheet__acts">
        <button type="button" className="go go--wide" onClick={() => setSheet(null)}>Làm tiếp</button>
        <Link to={backTo} className="ghost">Chọn {config.noun} khác</Link>
        <button type="button" className="ghost" onClick={() => { setSheet(null); setConfirm('reset'); }}><RotateCcw aria-hidden /> Làm lại từ đầu</button>
      </div>
    </Sheet>
    <ConfirmSheet open={confirm !== null} onOpenChange={on => { if (!on) setConfirm(null); }} title={confirm === 'reset' ? 'Làm lại từ đầu?' : 'Nộp bài cho cô nhé?'} action={confirm === 'reset' ? 'Làm lại từ đầu' : 'Nộp bài'}
      description={confirm === 'reset' ? attempt.submitted ? 'Bài đã nộp vẫn được giữ ở chỗ cô. Em sẽ bắt đầu một lượt làm mới, các câu trả lời cũ trên máy này được xoá.' : 'Các câu đã trả lời sẽ được xoá để em làm lại từ câu đầu tiên.'
        : <><b>{identity.studentName} · {identity.className}</b>{unanswered ? `Còn ${unanswered} câu / bài chưa trả lời${flags.length ? `, ${flags.length} câu em để sau` : ''}. Câu chấm tự động bỏ trống tính là chưa đúng.` : 'Em đã làm hết. Nộp xong em xem được kết quả và đáp án.'}</>}
      onConfirm={() => {
        const action = confirm; setConfirm(null);
        if (action === 'reset') { setAttempt({ ...newAttempt(), identity }); setFlags([]); setWrongOnly(false); setAt(0); setScreen('question'); }
        else { setAttempt(current => ({ ...current, submitted: true, finishedAt: Math.max(Date.now(), current.revision ?? 0), revision: nextExamRevision(current.revision), identity })); setScreen('result'); resultFocusTimer.current = window.setTimeout(() => { document.getElementById('exam-result')?.focus({ preventScroll: true }); }, 50); }
      }} />
  </>;

  if (screen === 'result' && attempt.submitted) return <PageShell>
    <main className="nx-wrap"><ExamResultScreen attempt={attempt} items={items} parts={parts} value={submissionValue} noun={config.noun} backTo={backTo}
      onReview={(wrong, no) => { setWrongOnly(wrong); setAt(no ? no - 1 : 0); setScreen('question'); }} onReset={() => setConfirm('reset')} onChangeStudent={onChangeStudent} /></main>
    {dialogs}
  </PageShell>;

  return <PageShell withNavbar={false} scene="none">
    <div className={`play exam ${lamp ? 'play--light nx-light' : ''}`}>
      <h1 className="sr-only">{exam.title} · {config.term}</h1>
      <div className="play__top">
        <button type="button" className="round" aria-label={attempt.submitted ? 'Về kết quả' : 'Thoát, bài đã được lưu'} onClick={() => attempt.submitted ? setScreen('result') : setSheet('exit')}><X className="ico" aria-hidden /></button>
        <nav className="segs" aria-label="Các phần trong đề">{parts.map((part, p) => {
          const done = part.items.filter(i => !!attempt.answers[i.question.id]?.trim()).length;
          return <button key={part.key} type="button" className={`qseg ${screen === 'question' && item?.part === p ? 'on' : ''}`} style={{ '--w': part.items.length } as CSSProperties} aria-label={`Phần ${part.label}: đã làm ${done}/${part.items.length} câu`} onClick={() => openQuestion((part.items.find(i => !attempt.answers[i.question.id]?.trim()) ?? part.items[0]).no)}><i><u style={{ width: `${Math.round(done / part.items.length * 100)}%` }} /></i><span>{part.label}</span></button>;
        })}</nav>
        <button type="button" className={`round ${lamp ? 'on' : ''}`} aria-pressed={lamp} aria-label="Nền sáng" onClick={toggleLamp}><Lightbulb className="ico" aria-hidden /></button>
      </div>
      {screen === 'all' || !item || !intro ? <main className="ex-all">
        <div className="kick"><span>{exam.title} · {count}</span>{saved}</div>
        {exam.sections.map(section => {
          const own = sectionIntro(exam, section, false);
          return <section key={section.id} id={section.id}>
            <IntroLead intro={own} big />
            {section.questions.length > 0 && audioFor(section)}
            {own.passages.length > 0 && <Passage intro={own} full />}
            {items.filter(i => i.section === section).map(i => <div key={i.question.id} className="ex-all__q"><span className="ex-all__n num" aria-hidden="true">{i.no}</span>{question(i, false)}</div>)}
          </section>;
        })}
      </main> : <main className={`stage ${intro.passages.length ? 'stage--read' : ''}`}>
        <div ref={box}>
          <div className="kick"><span>{wrongOnly && attempt.submitted ? `Câu sai ${index + 1}/${list.length}` : `Phần ${item.part + 1}`} · {parts[item.part].label} · Câu {item.no}/{items.length}{mode === 'practice' && !attempt.submitted ? ' · Luyện tập' : ''}</span>{saved}</div>
          {audioFor(item.section)}
          <div key={item.section.id} className={intro.passages.length ? 'read' : ''}>
            {intro.passages.length > 0 && <Passage intro={intro} />}
            <div className="ex-col">
              <IntroLead intro={intro} />
              {question(item, intro.passages.length > 0)}
            </div>
          </div>
        </div>
      </main>}
      {screen !== 'all' && <div className="play__deco" aria-hidden="true"><Pic name="tree" /><Pic name="snowman" /></div>}
      <div className="play__bot">
        {screen === 'all' ? <>
          <button type="button" className="ghost" onClick={() => setScreen('question')}>Từng câu một</button>
          {attempt.submitted ? <button type="button" className="go" onClick={() => setScreen('result')}>Xem kết quả</button> : <button type="button" className="go" onClick={() => setConfirm('submit')}>Nộp bài</button>}
        </> : <>
          <button type="button" className="round" aria-label="Câu trước" disabled={index <= 0} onClick={() => go(index - 1)}><ChevronLeft className="ico" aria-hidden /></button>
          {mode === 'test' && !attempt.submitted && item && <button type="button" className={`ghost ex-flag ${flags.includes(item.question.id) ? 'on' : ''}`} aria-pressed={flags.includes(item.question.id)} onClick={() => setFlags(now => now.includes(item.question.id) ? now.filter(id => id !== item.question.id) : [...now, item.question.id])}><Flag aria-hidden />Để sau</button>}
          {!last ? <button type="button" className="go" onClick={() => go(index + 1)}>Câu tiếp<ChevronRight aria-hidden /></button>
            : attempt.submitted ? <button type="button" className="go" onClick={() => setScreen('result')}>Xem kết quả</button> : <button type="button" className="go" onClick={() => setConfirm('submit')}>Nộp bài</button>}
        </>}
        <button type="button" className="round" aria-label="Bản đồ câu hỏi" onClick={() => setSheet('map')}><Grip className="ico" aria-hidden /></button>
      </div>
    </div>
    {dialogs}
  </PageShell>;
}
