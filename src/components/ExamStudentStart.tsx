import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { Bear } from '@/noel/ui';
import { StudentIdentityFields } from './ExamSubmission';
import ConfirmSheet from './exam/ConfirmSheet';
import { readStudentIdentity, rememberStudentIdentity, validIdentity, type StudentIdentity } from '@/lib/examSubmissions';
import '@/pages/grade6-tests.css';

/**
 * Asks who is doing the paper. When this student already has a saved attempt on this device, the student can
 * continue it or start over («Làm lại từ đầu»): `onStart(identity, resumeUnnamed, true)` asks the player for a fresh attempt.
 * A paper already submitted stays with the teacher; starting over only replaces the copy saved on this device.
 */
export default function ExamStudentStart({ title, saved, onStart, hasUnnamed = false }: { title: string; saved: (identity: StudentIdentity) => { answered: number; submitted: boolean } | null; onStart: (identity: StudentIdentity, resumeUnnamed: boolean, restart: boolean) => void; hasUnnamed?: boolean }) {
  const [identity, setIdentity] = useState(readStudentIdentity);
  const [resumeUnnamed, setResumeUnnamed] = useState(false);
  const [confirmRestart, setConfirmRestart] = useState(false);
  const previous = validIdentity(identity) ? saved(identity) : null;
  const start = (restart: boolean) => {
    if (!validIdentity(identity)) return;
    const clean = { studentName: identity.studentName.trim(), className: identity.className.trim() };
    rememberStudentIdentity(clean); onStart(clean, restart ? false : resumeUnnamed, restart);
  };
  return <form className="ex-start" aria-label="Thông tin trước khi làm bài" onSubmit={event => { event.preventDefault(); start(false); }}>
    <div className="ex-start__head"><Bear /><div><p className="dim">{title}</p><h1>Em là học sinh nào?</h1></div></div>
    <StudentIdentityFields value={identity} onChange={value => { setIdentity(value); setResumeUnnamed(false); }} />
    {previous && <p role="status" className="ex-start__old">{previous.submitted ? 'Có bài đã nộp của em trên máy này. Em có thể xem lại hoặc làm lại từ đầu.' : `Có bài đang làm: đã trả lời ${previous.answered} câu. Em có thể tiếp tục hoặc làm lại từ đầu.`}</p>}
    {hasUnnamed && !previous && <label className="ex-start__check"><input type="checkbox" checked={resumeUnnamed} onChange={e => setResumeUnnamed(e.target.checked)} /><span>Tiếp tục bài cũ chưa ghi tên trên máy này. Chỉ chọn nếu đó là bài của em.</span></label>}
    <div className="sheet__acts">
      <button type="submit" disabled={!validIdentity(identity)} className="go go--wide">{previous?.submitted ? 'Xem bài đã nộp' : previous || resumeUnnamed ? 'Tiếp tục làm bài' : 'Bắt đầu làm bài'}</button>
      {previous && <button type="button" onClick={() => setConfirmRestart(true)} className="ghost"><RotateCcw aria-hidden /> Làm lại từ đầu</button>}
    </div>
    <p className="ex-start__note">Bài lưu riêng cho em trên máy này và gửi cho cô. Tên, lớp và điểm bài đã nộp hiện trên bảng xếp hạng công khai.</p>
    <ConfirmSheet open={confirmRestart} onOpenChange={setConfirmRestart} title="Làm lại từ đầu?" description={previous?.submitted ? 'Bài đã nộp vẫn được giữ ở chỗ cô. Em sẽ bắt đầu một lượt làm mới, các câu trả lời cũ trên máy này được xoá.' : `${previous?.answered ?? 0} câu đã trả lời sẽ được xoá để em làm lại từ câu đầu tiên.`} action="Làm lại từ đầu" onConfirm={() => { setConfirmRestart(false); start(true); }} />
  </form>;
}
