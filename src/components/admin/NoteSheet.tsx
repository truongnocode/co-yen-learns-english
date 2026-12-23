import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { SUPPORTED_GRADES } from '@/data/types';
import { NOTE_MAX, freshNote, loadTeacherNote, saveTeacherNote } from '@/lib/teacherNotes';
import { NoAnswerError, within } from '@/lib/within';
import { Sheet } from '@/noel/ui';

/** Cô dặn cả khối: lời dặn hiện ngay đầu «Đường đi» của học sinh khối đó trong 14 ngày. */
export default function NoteSheet({ grade: first, open, onOpenChange }: { grade: number; open: boolean; onOpenChange: (open: boolean) => void }) {
  const client = useQueryClient();
  const [grade, setGrade] = useState(first);
  const [typed, setTyped] = useState<string | null>(null);
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'late' | 'error'>('idle');
  const note = useQuery({ queryKey: ['teacher-note', grade], queryFn: () => loadTeacherNote(grade), enabled: open, retry: 1, refetchOnWindowFocus: false, refetchOnReconnect: false });
  // Chữ cô đang gõ luôn được giữ, kể cả khi lời dặn cũ tải về muộn.
  const text = typed ?? freshNote(note.data);
  const save = async (event: FormEvent) => {
    event.preventDefault();
    setState('saving');
    try {
      await within(saveTeacherNote(grade, text).then(() => {
        client.setQueryData(['teacher-note', grade], { text: text.trim(), updatedAt: Date.now() });
        // 'idle': cô đã gõ tiếp hoặc chọn khối khác sau lúc bấm gửi.
        setState(now => now === 'idle' ? now : 'saved');
      }));
    } catch (error) { setState(error instanceof NoAnswerError ? 'late' : 'error'); }
  };
  return <Sheet open={open} onOpenChange={onOpenChange} title="Dặn học sinh">
    <form onSubmit={save}>
      <div className="pills adm-pills mt-3" role="group" aria-label="Dặn khối nào">{SUPPORTED_GRADES.map(g => <button key={g} type="button" aria-pressed={g === grade} disabled={state === 'saving'} className={`pill ${g === grade ? 'on' : ''}`} onClick={() => { setGrade(g); setTyped(null); setState('idle'); }}>{g === 10 ? 'Vào 10' : `Lớp ${g}`}</button>)}</div>
      <label className="field">Lời cô dặn<textarea className="memo" value={text} disabled={note.isLoading || state === 'saving'} maxLength={NOTE_MAX} placeholder="Ví dụ: Tuần này cả lớp làm Đề 07 trước thứ Bảy nhé." onChange={e => { setTyped(e.target.value); setState('idle'); }} /></label>
      <p className="dim font-semibold mt-2" role="status">{state === 'saved' ? (text.trim() ? 'Đã gửi. Các em mở trang là thấy.' : 'Đã xóa lời dặn.') : state === 'late' ? 'Chưa gửi được vì mạng yếu. Cô cứ để trang mở, có mạng là máy tự gửi.' : state === 'error' ? 'Chưa gửi được. Cô thử lại sau nhé.' : 'Hiện trên đầu trang của các em trong 14 ngày. Để trống là không dặn.'}</p>
      <div className="sheet__acts"><button type="submit" className="go go--wide" disabled={state === 'saving' || note.isLoading}>{state === 'saving' ? 'Đang gửi…' : `Gửi ${grade === 10 ? 'nhóm vào 10' : `lớp ${grade}`}`}</button></div>
    </form>
  </Sheet>;
}
