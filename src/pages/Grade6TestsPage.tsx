import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Check, ChevronLeft, ClipboardCheck, Headphones, Zap } from 'lucide-react';
import PageShell from '@/components/PageShell';
import ExamStudentStart from '@/components/ExamStudentStart';
import StudentExamPlayer from '@/components/exam/StudentExamPlayer';
import { paperState, readAttempt } from '@/components/exam/examAttempt';
import { ORN_COLORS, Waiting, orn } from '@/noel/ui';
import { EXAM_COLLECTIONS, isValidCollectionExamId, type ExamCollectionId, type ExamGrade, type ExamMode, type ExamSummary, type Grade6Exam } from '@/lib/grade6Exam';
import { readStudentIdentity, type StudentIdentity } from '@/lib/examSubmissions';
import './grade6-tests.css';

const LOAD_FAILED = 'Không tải được đề. Em hãy thử lại.';
async function getData<T,>(collection: ExamCollectionId, grade: ExamGrade, path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(`/data/${EXAM_COLLECTIONS[collection].folder(grade)}/${path}`, { signal, cache: 'no-cache' });
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw new Error(LOAD_FAILED);
  return response.json();
}

const MODES = [
  { id: 'practice', title: 'Luyện tập', detail: 'Chọn xong là biết đúng sai ngay.', icon: Zap },
  { id: 'test', title: 'Làm bài kiểm tra', detail: 'Làm cả đề rồi nộp cho cô, xem đáp án sau.', icon: ClipboardCheck },
] as const;
function ModePicker({ mode, onChange }: { mode: ExamMode; onChange: (mode: ExamMode) => void }) {
  return <fieldset className="ex-modes">
    <legend className="sr-only">Em muốn học theo cách nào?</legend>
    <div className="ex-modes__r">{MODES.map(item => <label key={item.id} className={`ghost ${mode === item.id ? 'on' : ''}`}>
      <input type="radio" name="exam-mode" value={item.id} checked={mode === item.id} onChange={() => onChange(item.id)} className="sr-only" />
      <item.icon aria-hidden />{item.title}
    </label>)}</div>
    <p className="dim">{MODES.find(item => item.id === mode)!.detail}</p>
  </fieldset>;
}

const Failed = ({ error, onRetry }: { error: string; onRetry: () => void }) => <div role="alert" className="ex-failed"><p>{error}</p><button type="button" className="ghost" onClick={onRetry}>Thử lại</button></div>;

function ExamCatalog({ grade, collection }: { grade: ExamGrade; collection: ExamCollectionId }) {
  const config = EXAM_COLLECTIONS[collection];
  const count = config.counts[grade] ?? 0;
  const [exams, setExams] = useState<ExamSummary[]>([]);
  const [mode, setMode] = useState<ExamMode>('practice');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [identity] = useState(readStudentIdentity);
  useEffect(() => {
    const controller = new AbortController(); setError('');
    getData<ExamSummary[]>(collection, grade, 'index.json', controller.signal).then(setExams).catch(() => { if (!controller.signal.aborted) setError(LOAD_FAILED); });
    return () => controller.abort();
  }, [collection, grade, retry]);
  const lesson = config.noun === 'bài';
  return <PageShell><main className="nx-wrap nx-wrap--wide ex-cat">
    <Link to={`/grade/${grade}`} className="nx-back"><ChevronLeft aria-hidden /> Lớp {grade}</Link>
    <h1 className="nx-title">{config.heading}</h1>
    <p className="nx-lead">Lớp {grade} · {count} {config.noun}{config.hasAudio ? ' · có bài nghe' : ''} · có đáp án{collection !== 'midterm' ? ' và giải thích' : ''}</p>
    <ModePicker mode={mode} onChange={setMode} />
    {error ? <Failed error={error} onRetry={() => setRetry(x => x + 1)} /> : !exams.length ? <Waiting>Đang tải danh sách {config.noun}…</Waiting> : <ul className={`ex-orns ${lesson ? 'ex-orns--wide' : ''}`}>
      {exams.map((exam, i) => {
        const state = paperState(exam.id, identity);
        return <li key={exam.id} style={{ paddingTop: Math.round(26 + 18 * Math.sin(i * 1.25)) }}>
          <Link to={`/grade/${grade}/${config.segment}/${exam.id}?mode=${mode}`}>
            <span className={orn(ORN_COLORS[i % ORN_COLORS.length])} aria-hidden="true">{exam.number}{state === 'done' && <i className="ex-orns__ok"><Check /></i>}</span>
            <span className="ex-orns__c">
              <b>{exam.title}</b>
              {lesson && exam.subtitle && <span className="ex-orns__s" lang="en">{exam.subtitle}</span>}
              <small>{exam.questionCount} câu{exam.audioCount > 0 && <><Headphones aria-hidden /><span className="sr-only">, có bài nghe</span></>}</small>
            </span>
            {state && <em className={state === 'done' ? 'is-done' : ''}>{state === 'done' ? 'đã nộp' : 'làm dở'}</em>}
          </Link>
        </li>;
      })}
    </ul>}
  </main></PageShell>;
}

function ExamPlayer(props: { exam: Grade6Exam; mode: ExamMode; grade: ExamGrade; collection: ExamCollectionId; back: React.ReactNode }) {
  const { exam, mode, grade, collection, back } = props;
  const [student, setStudent] = useState<{ identity: StudentIdentity; resumeUnnamed: boolean; restart: boolean } | null>(null);
  if (student) return <StudentExamPlayer exam={exam} mode={mode} grade={grade} collection={collection} student={student.identity} resumeUnnamed={student.resumeUnnamed} restart={student.restart} onChangeStudent={() => setStudent(null)} />;
  const legacy = readAttempt(exam, mode);
  return <PageShell><main className="nx-wrap">
    {back}
    <ExamStudentStart title={`${exam.title} · ${EXAM_COLLECTIONS[collection].term} · Lớp ${grade} · ${mode === 'test' ? 'Kiểm tra' : 'Luyện tập'}`} hasUnnamed={!!legacy && !legacy.identity && !legacy.submitted} saved={identity => { const value = readAttempt(exam, mode, identity); return value ? { answered: Object.values(value.answers).filter(a => a.trim()).length, submitted: value.submitted } : null; }} onStart={(identity, resumeUnnamed, restart) => { setStudent({ identity, resumeUnnamed, restart }); window.scrollTo(0, 0); }} />
  </main></PageShell>;
}

function ExamDetail({ examId, grade, collection }: { examId: string; grade: ExamGrade; collection: ExamCollectionId }) {
  const config = EXAM_COLLECTIONS[collection];
  const [exam, setExam] = useState<Grade6Exam | null>(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [params, setParams] = useSearchParams();
  const selected = params.get('mode');
  const mode = selected === 'test' ? 'test' : 'practice';
  const [setupMode, setSetupMode] = useState<ExamMode>('practice');
  useEffect(() => {
    const controller = new AbortController(); setExam(null); setError('');
    if (!isValidCollectionExamId(collection, grade, examId)) { setError(`Không tìm thấy ${EXAM_COLLECTIONS[collection].noun} này.`); return; }
    getData<Grade6Exam>(collection, grade, examId + '.json', controller.signal).then(setExam).catch(() => { if (!controller.signal.aborted) setError(LOAD_FAILED); });
    return () => controller.abort();
  }, [collection, examId, grade, retry]);
  const back = <Link to={`/grade/${grade}/${config.segment}`} className="nx-back"><ChevronLeft aria-hidden /> Chọn {config.noun} khác</Link>;
  if (exam && !error && (selected === 'practice' || selected === 'test')) return <ExamPlayer key={exam.id + mode} exam={exam} mode={mode} grade={grade} collection={collection} back={back} />;
  return <PageShell><main className="nx-wrap">
    {back}
    {error ? <Failed error={error} onRetry={() => setRetry(x => x + 1)} /> : !exam ? <Waiting>Đang mở {config.noun}…</Waiting> : <>
      <h1 className="nx-title">{exam.title} · {config.term} · Lớp {grade}</h1>
      <ModePicker mode={setupMode} onChange={setSetupMode} />
      <button type="button" className="go" onClick={() => setParams({ mode: setupMode })}>Bắt đầu làm bài</button>
    </>}
  </main></PageShell>;
}

export default function Grade6TestsPage({ grade = 6, collection = 'midterm' }: { grade?: ExamGrade; collection?: ExamCollectionId }) {
  const { examId } = useParams();
  return examId ? <ExamDetail key={collection + grade + examId} examId={examId} grade={grade} collection={collection} /> : <ExamCatalog key={collection + grade} grade={grade} collection={collection} />;
}
