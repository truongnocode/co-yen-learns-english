import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { isDraftSubmission, watchSubmission, loadSubmissionPage, loadTeacherReview, saveTeacherReview, type SubmissionRecord, type TeacherReview } from '@/lib/examSubmissions';
import { publicExamResult, type LeaderboardEntry } from '@/lib/examLeaderboard';
import { hideResult, isHiddenResult, showResult } from '@/lib/examLeaderboardStore';
import { classLabel, examName, pupilKey } from '@/lib/teacherData';
import { announceReview } from '@/components/admin/teacherContext';
import { saveProblem, within } from '@/lib/within';
import { ScoreBall, TeacherBar } from '@/components/admin/teacherUi';
import { modeText, whenText } from '@/components/admin/teacherFormat';
import { vnNumber } from '@/noel/ui';
import type { QueryDocumentSnapshot } from 'firebase/firestore';

const normalize = (value: string) => value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
const duration = (start: number, end: number) => `${Math.max(1, Math.round((end - start) / 60000))} phút`;

export default function StudentResults() {
  const [rows, setRows] = useState<SubmissionRecord[]>([]);
  const [cursor, setCursor] = useState<QueryDocumentSnapshot>();
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [grade, setGrade] = useState('');
  const [search, setSearch] = useState('');
  const [mode, setMode] = useState('');
  const [state, setState] = useState('');
  async function load(more = false) {
    setLoading(true); setError('');
    try {
      const page = await loadSubmissionPage(more ? cursor : undefined);
      setRows(previous => more ? [...previous, ...page.rows] : page.rows);
      setCursor(page.cursor); setHasMore(page.hasMore);
    } catch { setError('Không tải được kết quả. Kiểm tra kết nối và quyền giáo viên rồi thử lại.'); }
    finally { setLoading(false); }
  }
  // Initial fetch deliberately has no cursor; later pages use the explicit button.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void load(); }, []);
  const filtered = rows.filter(row => (!grade || String(row.grade) === grade) && (!mode || row.mode === mode) && (!state || (isDraftSubmission(row) ? 'in_progress' : 'submitted') === state) && normalize(`${row.studentName} ${row.className} ${row.examTitle} ${row.examId}`).includes(normalize(search.trim())));
  return <>
    <TeacherBar title="Tất cả bài nộp"><button type="button" className="ghost adm-btn" disabled={loading} onClick={() => void load()}>Làm mới</button></TeacherBar>
    <input type="text" className="adm-search" aria-label="Tìm học sinh, lớp hoặc đề" value={search} onChange={e => setSearch(e.target.value)} placeholder="Tìm tên, lớp hoặc đề…" />
    <div className="adm-filters">
      <span className="adm-select"><select aria-label="Khối lớp" value={grade} onChange={e => setGrade(e.target.value)}><option value="">Tất cả khối</option>{[3, 4, 5, 6, 7, 8, 9, 10].map(g => <option key={g} value={g}>Khối {g}</option>)}</select></span>
      <span className="adm-select"><select aria-label="Chế độ làm bài" value={mode} onChange={e => setMode(e.target.value)}><option value="">Kiểm tra và luyện tập</option><option value="test">Kiểm tra</option><option value="practice">Luyện tập</option></select></span>
      <span className="adm-select"><select aria-label="Trạng thái bài" value={state} onChange={e => setState(e.target.value)}><option value="">Đã nộp và làm dở</option><option value="in_progress">Đang làm dở</option><option value="submitted">Đã nộp</option></select></span>
    </div>
    {error && <p role="alert" className="adm-alert">{error}</p>}
    <p role="status" className="dim adm-strong mt-2">{loading ? 'Đang tải kết quả…' : `${filtered.length} bài phù hợp trong ${rows.length} bài đã tải`}</p>
    <div className="rowlist mt-2">{filtered.map(row => {
      const draft = isDraftSubmission(row);
      return <Link key={row.id} to={`/admin/results/${row.id}`}>
        <ScoreBall score={draft || !row.total ? null : row.score} />
        <span className="grow"><b>{row.studentName}</b><small>{classLabel(row.className, row.grade)} · {examName(row)} · {draft ? `đang làm dở ${row.answered ?? 0}/${row.questions.length} câu` : `${modeText(row.mode)} · đúng ${row.correct}/${row.total}`} · {whenText(row.finishedAt)}{!draft && row.manual > 0 ? ` · ${row.manual} câu cần cô xem` : ''}</small></span>
        <ChevronRight className="ico" aria-hidden />
      </Link>;
    })}</div>
    {!loading && !error && !filtered.length && <p className="nx-lead">Chưa có bài phù hợp.</p>}
    {hasMore && <button type="button" className="ghost mt-6" disabled={loading} onClick={() => void load(true)}>Tải thêm bài cũ hơn</button>}
    <details className="fold"><summary>Điểm này tính thế nào?</summary><p className="dim">Điểm do máy chấm theo đáp án, các câu cùng trọng số. Tên và lớp do học sinh tự ghi. Bài luyện tập đã cho xem đáp án ngay sau từng câu. Bài làm dở xuất hiện khi máy học sinh có mạng.</p></details>
  </>;
}

/** Gỡ một kết quả khỏi bảng xếp hạng công khai (tên giả, tên xúc phạm), hoặc cho hiện lại. */
function RankingSwitch({ id, entry }: { id: string; entry: LeaderboardEntry }) {
  const { user } = useAuth();
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const key = ['leaderboard-hidden', id];
  // Không đọc được (luật mới chưa đăng, mất mạng) thì coi như chưa gỡ: gỡ thêm lần nữa vẫn đúng.
  const { data: hidden = false, isFetching } = useQuery({ queryKey: key, queryFn: () => within(isHiddenResult(id)), retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false });
  async function change() {
    setBusy(true); setFailure('');
    const work = hidden ? showResult(id, entry) : hideResult(id, user?.email ?? '');
    // Xong muộn thì nút vẫn đổi theo. Bỏ bản đã nhớ của bảng xếp hạng để cô mở ra là thấy ngay.
    try { await within(work.then(() => { setFailure(''); client.setQueryData(key, !hidden); client.removeQueries({ queryKey: ['exam-leaderboard', entry.grade] }); })); }
    catch (error) { setFailure(`${hidden ? 'Chưa cho hiện lại được.' : 'Chưa gỡ được.'} ${saveProblem(error)}`); }
    finally { setBusy(false); }
  }
  return <div className="mt-4">
    <button type="button" className="ghost" disabled={busy || isFetching} onClick={() => void change()}>{hidden ? 'Cho hiện lại trên bảng xếp hạng' : 'Gỡ khỏi bảng xếp hạng'}</button>
    {hidden && <p role="status" className="dim adm-words">Các bạn không còn thấy kết quả này trên bảng xếp hạng.</p>}
    {failure && <p role="alert" className="adm-alert">{failure}</p>}
  </div>;
}

export function StudentResultDetail() {
  const { resultId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [row, setRow] = useState<SubmissionRecord | null>(null);
  const [review, setReview] = useState<TeacherReview>({ comment: '', writingScore: null, reviewedBy: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedReview, setSavedReview] = useState<TeacherReview | null>(null);
  const saved = savedReview === review;
  const [failure, setFailure] = useState('');
  const [retry, setRetry] = useState(0);
  const [onlyWrong, setOnlyWrong] = useState(false);
  useEffect(() => {
    let active = true; setLoading(true); setError('');
    const unsubscribe = watchSubmission(resultId!, data => { if (active) { setRow(data); setLoading(false); } }, () => { if (active) { setError('Không tải được bài làm. Hãy thử lại.'); setLoading(false); } });
    loadTeacherReview(resultId!).then(feedback => { if (active && feedback) setReview(feedback); }).catch(() => { if (active) setError('Chưa tải được nhận xét.'); });
    return () => { active = false; unsubscribe(); };
  }, [resultId, retry]);
  const badScore = review.writingScore !== null && (!Number.isFinite(review.writingScore) || review.writingScore < 0 || review.writingScore > 10);
  async function save() {
    if (!resultId || !user || !row || isDraftSubmission(row) || badScore) return;
    setSaving(true); setSavedReview(null); setFailure('');
    // Lưu xong muộn cũng báo «Đã lưu», trừ khi cô đã sửa thêm.
    try { await within(saveTeacherReview(resultId, { ...review, reviewedBy: user.email || user.uid }).then(() => { setSavedReview(review); announceReview(resultId); })); }
    catch (error) { setFailure(saveProblem(error)); }
    finally { setSaving(false); }
  }
  const draft = !!row && isDraftSubmission(row);
  const ranked = row && publicExamResult(row);
  const questions = row ? row.questions.filter(q => !onlyWrong || q.status === 'incorrect') : [];
  const back = () => { if ((window.history.state?.idx ?? 0) > 0) navigate(-1); else navigate('/admin/results'); };
  return <>
    <TeacherBar heading={false} title={<button type="button" className="nx-back" onClick={back}><ChevronLeft aria-hidden />Quay lại</button>} />
    {error && <p role="alert" className="adm-alert">{error} <button type="button" onClick={() => setRetry(x => x + 1)} className="txt">Tải lại</button></p>}
    {loading ? <p role="status" className="nx-lead">Đang tải bài làm…</p> : !row ? <p className="nx-lead">Không tìm thấy bài nộp.</p> : <>
      <p className="dim adm-strong">{classLabel(row.className, row.grade)} · {examName(row)}</p>
      <h1 className="t-name"><Link className="adm-plain" to={`/admin/students/${encodeURIComponent(pupilKey(row))}`}>{row.studentName}</Link></h1>
      <p className="t-say" style={{ fontSize: '1.4rem', marginTop: 10 }}>{draft ? 'Điểm tạm tính' : 'Điểm tự động'}: {vnNumber(row.score)}/10 · Đúng {row.correct}/{row.total}</p>
      <p className="dim adm-strong mt-2"><b className={draft ? 'st-me' : 'st-ok'}>{draft ? `Đang làm dở · ${row.answered ?? 0}/${row.questions.length} câu / bài` : 'Đã nộp'}</b> · {whenText(row.finishedAt)} · {duration(row.startedAt, row.finishedAt)} · {row.mode === 'test' ? 'Kiểm tra' : 'Luyện tập, xem đáp án ngay'}</p>
      {ranked && <RankingSwitch key={row.id} id={row.id} entry={ranked} />}
      <div className="t-two">
        <div>
          <h2>Bài làm<small>{row.questions.length} câu</small></h2>
          <div className="pills adm-pills mt-3" role="group" aria-label="Chọn câu hiện ra">
            <button type="button" className={`pill ${onlyWrong ? '' : 'on'}`} aria-pressed={!onlyWrong} onClick={() => setOnlyWrong(false)}>Tất cả</button>
            <button type="button" className={`pill ${onlyWrong ? 'on' : ''}`} aria-pressed={onlyWrong} onClick={() => setOnlyWrong(true)}>Chỉ câu sai ({row.total - row.correct})</button>
          </div>
          <div className="mt-4">{questions.length ? questions.map((q, i) => <article key={`${q.id}-${i}`} className="adm-q1" aria-label={`Câu ${q.number}`}>
            <div className="adm-q1__h"><strong>Câu {q.number}</strong><span className={q.status === 'correct' ? 'st-ok' : q.status === 'manual' ? 'st-me' : 'st-no'}>{q.status === 'correct' ? '✓ Đúng' : q.status === 'manual' ? 'Cần cô xem' : q.answer.trim() ? '✗ Chưa đúng' : '✗ Chưa trả lời'}</span></div>
            {q.section && <p className="dim">{q.section}</p>}
            {q.context && <details className="adm-ctx"><summary>Đoạn đọc, hướng dẫn</summary><p className="adm-pre">{q.context}</p></details>}
            <p className="adm-pre mt-1">{q.prompt}</p>
            {q.options.some(option => option.length > 2) && <p className="dim adm-pre mt-1">{q.options.join('\n')}</p>}
            <div className={`adm-ans ${q.status === 'correct' ? 'ok' : q.status === 'manual' ? 'me' : 'no'}`}><small className="dim">Học sinh trả lời</small><p className="adm-pre" lang="en">{q.answer || '(để trống)'}</p></div>
            {q.expected.length > 0 && q.status !== 'correct' && <p className="adm-pre mt-2"><strong>Đáp án{q.status === 'manual' ? ' tham khảo' : ''}:</strong> {q.expected.join(' / ')}</p>}
          </article>) : <p className="nx-lead">Không có câu nào sai.</p>}</div>
        </div>
        <section aria-label="Nhận xét của giáo viên">
          <h2>Lời cô</h2>
          {draft && <p className="nx-lead">Bạn đang làm, chưa nộp. Trang này tự cập nhật. Cô chấm sau khi bạn nộp bài.</p>}
          <fieldset disabled={draft} className="mt-4">
            <label className="adm-field">Điểm phần cô chấm (0–10, có thể để trống)<input type="number" inputMode="decimal" min="0" max="10" step="0.1" value={review.writingScore ?? ''} onChange={e => setReview({ ...review, writingScore: e.target.value === '' ? null : Number(e.target.value) })} className="adm-input" style={{ width: 140 }} /></label>
            <label className="adm-field mt-4">Nhận xét<textarea maxLength={5000} rows={4} value={review.comment} onChange={e => setReview({ ...review, comment: e.target.value })} className="adm-input" /></label>
            <button type="button" onClick={() => void save()} disabled={saving || badScore} className="go mt-5">{saving ? 'Đang lưu…' : 'Lưu nhận xét'}</button>
            {saved && <p role="status" className="st-ok mt-3">Đã lưu nhận xét.</p>}
            {failure && !saved && <p role="alert" className="adm-alert">Chưa lưu được nhận xét. {failure}</p>}
          </fieldset>
          <p className="dim adm-words">Điểm này lưu riêng, không cộng vào điểm máy chấm.</p>
        </section>
      </div>
    </>}
  </>;
}
