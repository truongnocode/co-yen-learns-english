import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { announceReview, useTeacher } from '@/components/admin/teacherContext';
import { DataNote, TeacherBar } from '@/components/admin/teacherUi';
import { modeText, whenText } from '@/components/admin/teacherFormat';
import { classLabel, examName, pupilKey, SKILL_LABEL, skillOf, type TeacherRow } from '@/lib/teacherData';
import { loadSubmission, saveTeacherReview } from '@/lib/examSubmissions';
import { saveProblem, within } from '@/lib/within';
import { Waiting, vnNumber } from '@/noel/ui';

interface Draft { score: number | null; half: boolean; comment: string }
const BLANK: Draft = { score: null, half: false, comment: '' };
const QUICK = ['Ý rõ ràng', 'Nhớ thêm -s cho ngôi thứ ba', 'Xem lại thì của động từ', 'Chú ý lỗi chính tả', 'Viết dài hơn một chút', 'Làm tốt lắm'];
const wordCount = (text: string) => (text.trim() ? text.trim().split(/\s+/).length : 0);

/** Hàng chờ chấm: từng bài một. */
export default function TeacherGrading() {
  const { waiting, loading, fetching, checking, checkError, error, refresh, unchecked, checkMore, gradePractice, setGradePractice } = useTeacher();
  const [params, setParams] = useSearchParams();
  const wanted = params.get('bai');
  const [skipped, setSkipped] = useState<string[]>([]);
  const [done, setDone] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const latest = useRef(drafts);
  useEffect(() => { latest.current = drafts; }, [drafts]);
  const [currentId, setCurrentId] = useState('');

  // Bài được mở đích danh đứng đầu; bài «Để sau» xuống cuối hàng.
  const queue = [...waiting.filter(r => !skipped.includes(r.id)), ...skipped.map(id => waiting.find(r => r.id === id)).filter((r): r is TeacherRow => !!r)];
  const first = wanted ? queue.findIndex(r => r.id === wanted) : -1;
  if (first > 0) queue.unshift(...queue.splice(first, 1));
  // Giữ nguyên bài đang chấm khi hàng chờ dài thêm do tải tiếp.
  const current = queue.find(r => r.id === currentId) ?? queue[0];
  useEffect(() => { if (current && current.id !== currentId) setCurrentId(current.id); }, [current, currentId]);

  const total = done + queue.length;
  const busy = loading || fetching || checking;
  const next = () => {
    setCurrentId('');
    if (wanted) setParams({}, { replace: true });
    window.scrollTo(0, 0);
  };
  const bar = <TeacherBar heading={!current} title={current ? <b>Hàng chờ chấm</b> : 'Hàng chờ chấm'} sub={current ? `Bài ${done + 1} trên ${total}` : undefined}>
    {current && total > 1 && total <= 10 && <span className="qdots" aria-hidden>{Array.from({ length: total }, (_, i) => <i key={i} className={i < done ? 'ok' : i === done ? 'on' : ''} />)}</span>}
  </TeacherBar>;
  const practice = <button type="button" className="ghost adm-btn" onClick={() => { setGradePractice(!gradePractice); setDone(0); setSkipped([]); }}>{gradePractice ? 'Chỉ chấm bài kiểm tra' : 'Chấm cả bài luyện tập'}</button>;

  if (!current) return <>
    {bar}
    {busy ? <Waiting>Đang tìm bài viết chờ chấm…</Waiting> : <>
      <p className="t-say">{error || checkError ? 'Chưa kiểm tra được hết bài viết.' : done ? `Cô đã chấm xong ${done} bài. Hết hàng chờ rồi!` : gradePractice ? 'Không có bài viết nào chờ cô chấm.' : 'Không có bài kiểm tra nào chờ cô chấm.'}</p>
      <div className="t-acts adm-acts">
        {error || checkError ? <button type="button" className="go" onClick={refresh}>Thử lại</button> : <Link className="go" to="/admin">Về Hôm nay</Link>}
        {unchecked > 0 && <button type="button" className="ghost" onClick={checkMore}>Tìm bài cũ hơn</button>}
        {practice}
      </div>
    </>}
    <DataNote />
  </>;

  return <>
    {bar}
    <GradeOne key={current.id} row={current} draft={drafts[current.id] ?? BLANK} last={queue.length === 1} unchanged={draft => (latest.current[current.id] ?? BLANK) === draft} onDraft={value => setDrafts(old => ({ ...old, [current.id]: value }))}
      onSkip={() => { setSkipped(old => [...old.filter(id => id !== current.id), current.id]); next(); }}
      onSaved={() => { setDone(n => n + 1); next(); }} />
    <div className="adm-foot">{practice}{unchecked > 0 && <button type="button" className="txt" onClick={checkMore}>Tìm thêm bài cũ hơn</button>}</div>
  </>;
}

function GradeOne({ row, draft, last, unchanged, onDraft, onSkip, onSaved }: { row: TeacherRow; draft: Draft; last: boolean; unchanged: (draft: Draft) => boolean; onDraft: (draft: Draft) => void; onSkip: () => void; onSaved: () => void }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState('');
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['teacher-submission', row.id], queryFn: () => loadSubmission(row.id), staleTime: Infinity, retry: 1, refetchOnWindowFocus: false });
  const value = draft.score === null ? null : draft.score + (draft.half && draft.score < 10 ? 0.5 : 0);
  const manual = data?.questions.filter(q => q.status === 'manual') ?? [];
  const written = manual.filter(q => q.answer.trim());
  const blank = manual.filter(q => !q.answer.trim());
  const wrong = data?.questions.filter(q => q.status === 'incorrect') ?? [];
  const ready = !!data && (value !== null || !!draft.comment.trim());

  async function save() {
    if (!user || !ready || saving) return;
    setSaving(true); setFailure('');
    try {
      // Lưu xong muộn thì bài vẫn rời hàng chờ. Cô đã sửa thêm sau lúc bấm lưu thì giữ bài lại.
      const finished = await within(saveTeacherReview(row.id, { comment: draft.comment.trim(), writingScore: value, reviewedBy: user.email || user.uid }).then(() => {
        toast({ title: `Đã lưu bài của ${row.studentName}` });
        const same = unchanged(draft);
        if (same) announceReview(row.id);
        return same;
      }));
      if (finished) onSaved(); else setSaving(false);
    } catch (error) { setFailure(saveProblem(error)); setSaving(false); }
  }
  const addQuick = (quick: string) => {
    const before = draft.comment.trim();
    onDraft({ ...draft, comment: `${before ? `${before}${/[.!?]$/.test(before) ? '' : '.'} ` : ''}${quick}.` });
  };
  return <div className="t-two" style={{ marginTop: 0 }}>
    <div>
      <p className="dim adm-strong">{classLabel(row.className, row.grade)} · {examName(row)} · nộp lúc {whenText(row.at)}{row.mode === 'practice' ? ` · ${modeText(row.mode)}` : ''}</p>
      <h1 className="t-name"><Link to={`/admin/students/${encodeURIComponent(pupilKey(row))}`} className="adm-plain">{row.studentName}</Link></h1>
      {isLoading ? <p className="prompt" role="status">Đang mở bài làm…</p> : isError || !data ? <p className="prompt" role="alert">Chưa mở được bài làm. <button type="button" className="txt" onClick={() => void refetch()}>Thử lại</button></p> : <>
        {written.map(q => <section key={q.id} className="adm-write" aria-label={`Câu ${q.number}`}>
          <p className="prompt adm-pre">Câu {q.number}. {q.prompt || q.section}</p>
          {q.context && <details className="adm-ctx"><summary>Xem đề bài đầy đủ</summary><p className="adm-pre">{q.context}</p></details>}
          <p className="essay adm-pre" lang="en">{q.answer}</p>
          <p className="dim adm-words">{wordCount(q.answer)} từ</p>
          {q.expected.length > 0 && <details className="adm-ctx"><summary>Đáp án tham khảo</summary><p className="adm-pre">{q.expected.join('\n')}</p></details>}
        </section>)}
        {blank.length > 0 && <p className="dim adm-words">Còn để trống: câu {blank.map(q => q.number).join(', ')}.</p>}
        {row.total > 0 && <details className="fold"><summary>Phần máy chấm: đúng {row.correct}/{row.total} câu, {vnNumber(row.score)} điểm</summary>
          <div className="rowlist">{wrong.length ? wrong.map(q => {
            const skill = skillOf(q.section);
            return <div key={q.id}><span className="grow"><b>Câu {q.number}{skill ? ` · ${SKILL_LABEL[skill]}` : ''}</b><small>{q.answer.trim() ? `trả lời «${q.answer.trim()}»` : 'để trống'}{q.expected.length ? `, đáp án «${q.expected.join(' / ')}»` : ''}</small></span></div>;
          }) : <div><span className="grow"><b>Đúng hết, không sai câu nào</b></span></div>}</div>
        </details>}
      </>}
    </div>
    <div>
      <h2 id="adm-score">Điểm phần viết</h2>
      <div className="readout num" aria-live="polite">{value === null ? <span className="adm-none">–</span> : vnNumber(value)}<small>/10</small></div>
      <div className="pad" role="group" aria-labelledby="adm-score">
        {Array.from({ length: 11 }, (_, i) => <button key={i} type="button" className={draft.score === i ? 'on' : ''} aria-pressed={draft.score === i} onClick={() => onDraft({ ...draft, score: draft.score === i ? null : i, half: i === 10 ? false : draft.half })}>{i}</button>)}
        <button type="button" className={`half ${draft.half ? 'on' : ''}`} aria-pressed={draft.half} disabled={draft.score === null || draft.score === 10} onClick={() => onDraft({ ...draft, half: !draft.half })}>+ nửa điểm</button>
      </div>
      <h2 style={{ marginTop: 26 }}><label htmlFor="adm-comment">Lời cô</label></h2>
      <div className="quick">{QUICK.map(quick => <button key={quick} type="button" onClick={() => addQuick(quick)}>+ {quick}</button>)}</div>
      <textarea id="adm-comment" className="memo" maxLength={5000} value={draft.comment} placeholder="Cô nhắn gì cho bạn?" onChange={e => onDraft({ ...draft, comment: e.target.value })} />
      {failure && <p role="alert" className="adm-alert">Chưa lưu được. {failure}</p>}
      <div className="t-acts">
        <button type="button" className="go" disabled={!ready || saving} onClick={() => void save()}>{saving ? 'Đang lưu…' : last ? 'Lưu bài này' : 'Lưu, sang bài tiếp'}{!saving && !last && <ArrowRight aria-hidden />}</button>
        {!last && <button type="button" className="ghost" disabled={saving} onClick={onSkip}>Để sau</button>}
      </div>
      <p className="dim adm-words">Điểm này lưu riêng, không cộng vào điểm máy chấm.</p>
    </div>
  </div>;
}
