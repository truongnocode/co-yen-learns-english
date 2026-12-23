import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { isRefusal, queueExamProgress, sendExamProgress, type ExamSubmission, type StudentIdentity } from '@/lib/examSubmissions';

export default function ExamProgressSync({ id, value, identity }: { id: string; value: Omit<ExamSubmission, 'uid' | 'studentName' | 'className'>; identity: StudentIdentity }) {
  const { user, loading } = useAuth();
  const [status, setStatus] = useState<'waiting' | 'saved' | 'error' | 'refused' | 'conflict'>('waiting');
  const [retry, setRetry] = useState(0);
  const revision = useRef(value.revision); revision.current = value.revision;
  useEffect(() => {
    if (!user) return;
    let active = true; setStatus(now => now === 'refused' ? now : 'waiting');
    const snapshot: ExamSubmission = { ...value, ...identity, uid: user.uid, state: 'in_progress' };
    queueExamProgress(id, snapshot);
    const timer = window.setTimeout(() => { void sendExamProgress(id, snapshot).catch(error => { if (active) setStatus(isRefusal(error) ? 'refused' : 'error'); }); }, 1200);
    const receive = (event: Event) => { const detail = (event as CustomEvent).detail; if (detail.id === id && detail.revision === revision.current && active) setStatus(detail.outdated ? 'conflict' : 'saved'); };
    window.addEventListener('exam-progress-saved', receive);
    return () => { active = false; window.clearTimeout(timer); window.removeEventListener('exam-progress-saved', receive); };
  }, [id, value, identity, user, retry]);
  return <span className="ex-sync" role="status">{!user && !loading ? 'Chưa kết nối được nên cô chưa thấy tiến trình. Em cứ làm tiếp như thường.' : status === 'saved' ? '✓ Cô đã nhận tiến trình mới nhất' : status === 'conflict' ? 'Có phiên mới hơn hoặc bài đã nộp. Em hãy mở lại đề để kiểm tra.' : status === 'refused' ? 'Cô chưa xem được tiến trình bài này. Em cứ làm tiếp rồi nộp bài như thường.' : status === 'error' ? <>Chưa gửi được cho cô. <button type="button" onClick={() => setRetry(x => x + 1)} className="txt">Thử lại</button></> : 'Đang gửi tiến trình cho cô…'}</span>;
}
