import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { hasSubmissionReceipt, keepExamSubmission, readStudentIdentity, rememberStudentIdentity, resendPendingSubmissions, sendExamSubmission, sentIdentity, validIdentity, type ExamSubmission as Submission, type StudentIdentity } from '@/lib/examSubmissions';
import { saveProblem } from '@/lib/within';
import '@/pages/grade6-tests.css';

const isConnectionProblem = (error: unknown) => !navigator.onLine || ['unavailable', 'deadline-exceeded', 'auth/network-request-failed'].includes((error as { code?: string }).code ?? '');

export function StudentIdentityFields({ value, onChange }: { value: StudentIdentity; onChange: (value: StudentIdentity) => void }) {
  return <div className="ex-fields">
    <label className="ex-field">Họ và tên học sinh<input required autoComplete="name" maxLength={100} value={value.studentName} onChange={e => onChange({ ...value, studentName: e.target.value })} placeholder="Ví dụ: Nguyễn Minh Anh" /></label>
    <label className="ex-field">Lớp / nhóm học<input required maxLength={60} value={value.className} onChange={e => onChange({ ...value, className: e.target.value })} placeholder="Ví dụ: 6A1 hoặc nhóm cô Yến" /></label>
  </div>;
}

export function PendingExamSubmissions() {
  const { user } = useAuth();
  useEffect(() => {
    if (!user) return;
    const sync = () => { void resendPendingSubmissions(user.uid, user.isAnonymous); };
    sync(); window.addEventListener('online', sync); window.addEventListener('pagehide', sync);
    const interval = window.setInterval(sync, 15000);
    return () => { window.clearInterval(interval); window.removeEventListener('online', sync); window.removeEventListener('pagehide', sync); };
  }, [user]);
  return null;
}

export default function ExamSubmission({ id, value, identity: initialIdentity, autoSend = false }: { id: string; value: Omit<Submission, 'uid' | 'studentName' | 'className'>; identity?: StudentIdentity; autoSend?: boolean }) {
  const { user, profile, loading } = useAuth();
  const [identity, setIdentity] = useState<StudentIdentity>(() => initialIdentity ?? { ...readStudentIdentity(), studentName: readStudentIdentity().studentName || profile?.studentName || '' });
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>(() => user && hasSubmissionReceipt(user.uid, id) ? 'sent' : 'idle');
  const autoStarted = useRef(false);
  const [error, setError] = useState('');
  const send = useCallback(async () => {
    if (!user || !validIdentity(identity)) return;
    setStatus('sending'); setError('');
    const clean = { studentName: identity.studentName.trim(), className: identity.className.trim() };
    rememberStudentIdentity(clean);
    try { await sendExamSubmission(id, { ...value, ...clean, uid: user.uid }, user.isAnonymous); setStatus('sent'); }
    catch (reason) { setStatus('error'); setError(`Chưa gửi được cho cô. ${isConnectionProblem(reason) ? 'Kiểm tra kết nối rồi bấm Gửi lại.' : saveProblem(reason)} Bài làm vẫn ở trên thiết bị này.`); }
  }, [id, value, identity, user]);
  useEffect(() => {
    if (autoSend && !autoStarted.current && user && validIdentity(identity) && status !== 'sent') { autoStarted.current = true; void send(); }
  }, [autoSend, identity, user, send, status]);
  useEffect(() => {
    if (autoSend && !loading && !user && validIdentity(identity)) keepExamSubmission(id, { ...value, studentName: identity.studentName.trim(), className: identity.className.trim() });
  }, [autoSend, loading, user, identity, id, value]);
  useEffect(() => {
    const receive = (event: Event) => { if ((event as CustomEvent).detail === id) setStatus('sent'); };
    window.addEventListener('exam-submission-sent', receive);
    return () => window.removeEventListener('exam-submission-sent', receive);
  }, [id]);
  // Bài tự gửi: học sinh đã khai tên từ đầu, nên lúc chờ chỉ cần một dòng, có lỗi mới hiện nút.
  const automatic = autoSend && !!initialIdentity && validIdentity(initialIdentity);
  const waiting = automatic && status !== 'error' && (loading || !!user);
  const sentAs = status === 'sent' ? sentIdentity(id) ?? identity : identity;
  return <section className="ex-send" aria-label="Gửi kết quả cho giáo viên">
    {status === 'sent' ? <p role="status" className="ex-send__ok">✓ Đã gửi kết quả cho cô · {sentAs.studentName} · {sentAs.className}</p> : waiting ? <p>Đang gửi kết quả cho cô…</p> : <>
      {!automatic && <><h3>Nộp kết quả cho cô</h3>
      <p>Cô sẽ xem được điểm, từng câu trả lời và phần viết của em.</p>
      <fieldset disabled={status === 'sending'}><StudentIdentityFields value={identity} onChange={setIdentity} /></fieldset></>}
      {error && <p role="alert" className="ex-bad">{error}</p>}
      {!loading && !user && <p role="alert" className="ex-bad">Chưa kết nối được nên cô chưa nhận được bài. Khi có mạng, em tải lại trang để gửi nhé.</p>}
      <button type="button" onClick={() => void send()} disabled={loading || !user || !validIdentity(identity) || status === 'sending'} className={automatic ? 'ghost' : 'go'}>{status === 'sending' ? 'Đang gửi…' : status === 'error' ? 'Gửi lại kết quả' : 'Gửi kết quả cho cô'}</button>
      {automatic && <details className="ex-more"><summary>Sửa tên hoặc lớp</summary><StudentIdentityFields value={identity} onChange={setIdentity} /></details>}
      <p>Chỉ khi hiện “Đã gửi kết quả cho cô” thì cô mới nhận được bài.</p>
    </>}
  </section>;
}
