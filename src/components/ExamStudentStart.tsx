import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { StudentIdentityFields } from './ExamSubmission';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { readStudentIdentity, rememberStudentIdentity, validIdentity, type StudentIdentity } from '@/lib/examSubmissions';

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
  return <form className="exam-start-card mx-auto my-6 max-w-xl rounded-3xl border border-border bg-card p-5 shadow-1 sm:p-7" aria-label="Thông tin trước khi làm bài" onSubmit={event => { event.preventDefault(); start(false); }}>
    <p className="text-sm font-bold text-primary">{title}</p><h1 className="mb-4 mt-2 font-display text-2xl font-extrabold">Em là học sinh nào?</h1>
    <StudentIdentityFields value={identity} onChange={value => { setIdentity(value); setResumeUnnamed(false); }} />
    <p className="mt-3 text-sm text-muted-foreground">Kiểm tra đúng tên và lớp trước khi bắt đầu. Bài được lưu riêng cho em trên máy này và đồng bộ cho cô khi có mạng.</p>
    <p className="mt-2 text-xs text-muted-foreground">Tên, lớp và điểm bài đã nộp được hiển thị trên bảng xếp hạng công khai.</p>
    {previous && <p role="status" className="mt-3 rounded-xl bg-primary/5 p-3 text-sm font-bold">{previous.submitted ? 'Có bài đã nộp của em trên máy này. Em có thể xem lại hoặc làm lại từ đầu.' : `Có bài đang làm: đã trả lời ${previous.answered} câu. Em có thể tiếp tục hoặc làm lại từ đầu.`}</p>}
    {hasUnnamed && !previous && <label className="mt-3 flex items-start gap-2 text-sm"><input type="checkbox" checked={resumeUnnamed} onChange={e => setResumeUnnamed(e.target.checked)} className="mt-1" /><span>Tiếp tục bài cũ chưa ghi tên trên máy này. Chỉ chọn nếu đó là bài của em.</span></label>}
    <button type="submit" disabled={!validIdentity(identity)} className="mt-5 min-h-11 w-full rounded-xl bg-primary px-5 py-3 font-bold text-primary-foreground disabled:opacity-50">{previous?.submitted ? 'Xem bài đã nộp' : previous || resumeUnnamed ? 'Tiếp tục làm bài' : 'Bắt đầu làm bài'}</button>
    {previous && <button type="button" onClick={() => setConfirmRestart(true)} className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border-2 border-primary/30 bg-card px-5 py-3 font-bold text-primary hover:bg-primary/5"><RotateCcw className="h-4 w-4" /> Làm lại từ đầu</button>}
    <AlertDialog open={confirmRestart} onOpenChange={setConfirmRestart}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Làm lại từ đầu?</AlertDialogTitle><AlertDialogDescription>{previous?.submitted ? 'Bài đã nộp vẫn được giữ ở chỗ cô. Em sẽ bắt đầu một lượt làm mới, các câu trả lời cũ trên máy này được xoá.' : `${previous?.answered ?? 0} câu đã trả lời sẽ được xoá để em làm lại từ câu đầu tiên.`}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Quay lại</AlertDialogCancel><AlertDialogAction onClick={() => { setConfirmRestart(false); start(true); }}>Làm lại từ đầu</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </form>;
}
