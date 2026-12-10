import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, ChevronRight, Eye, FilePlus2, FileText, Inbox, LogOut, Medal, MoreHorizontal, Video } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Sheet, vnNumber } from '@/noel/ui';
import { levelOf, MAX_ROWS } from '@/lib/teacherData';
import { clearTeacherCache } from '@/lib/teacherCache';
import { useTeacher } from './teacherContext';
import { timeText } from './teacherFormat';

/** Dòng đầu của mọi màn: tên màn, một câu phụ, nút riêng của màn và nút «Thêm». */
export function TeacherBar({ title, sub, children, heading = true }: { title: ReactNode; sub?: ReactNode; children?: ReactNode; heading?: boolean }) {
  return <div className="t-bar adm-bar">
    <div className="adm-bar__l">{heading ? <h1>{title}</h1> : title}{sub && <span>{sub}</span>}</div>
    <div className="adm-bar__r">{children}<MoreMenu /></div>
  </div>;
}

function MoreMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const go = (to: string, icon: ReactNode, label: string, note?: string) => <Link to={to} onClick={close}>{icon}<span className="grow"><b>{label}</b>{note && <small>{note}</small>}</span><ChevronRight className="ico" aria-hidden /></Link>;
  return <>
    <button type="button" className="round" aria-label="Mở thêm mục khác" onClick={() => setOpen(true)}><MoreHorizontal className="h-5 w-5" aria-hidden /></button>
    <Sheet open={open} onOpenChange={setOpen} title="Mục khác">
      <div className="rowlist adm-menu mt-3">
        {go('/dashboard', <Eye aria-hidden />, 'Xem như học sinh')}
        {go('/admin/results', <Inbox aria-hidden />, 'Tất cả bài nộp', 'Cả bài đang làm dở')}
        {go('/leaderboard', <Medal aria-hidden />, 'Bảng xếp hạng', 'Trang các bạn cùng xem')}
        {go('/admin/import', <FilePlus2 aria-hidden />, 'Thêm đề', 'Từ file PDF hoặc Word')}
        {go('/admin/exams', <FileText aria-hidden />, 'Đề đã thêm')}
        {go('/admin/video-lessons', <Video aria-hidden />, 'Video bài học')}
        {go('/admin/analytics', <BarChart3 aria-hidden />, 'Thống kê', 'Bài luyện trong sách')}
        <button type="button" onClick={() => { close(); void clearTeacherCache(); void logout(); }}><LogOut aria-hidden /><span className="grow"><b>Đăng xuất</b>{user?.email && <small>{user.email}</small>}</span></button>
      </div>
    </Sheet>
  </>;
}

/** Một điểm số trên quả châu nhỏ. Màu luôn đi kèm con số. */
export function ScoreBall({ score, className = '', title }: { score: number | null | undefined; className?: string; title?: string }) {
  return <span className={`bb adm-ball ${levelOf(score)} ${className}`} title={title}>{score === null || score === undefined ? '–' : vnNumber(score)}</span>;
}

export function Legend({ waiting = false, doing = false, empty = 'chưa thấy bài nộp' }: { waiting?: boolean; doing?: boolean; empty?: string }) {
  return <div className="legend">
    <span><i className="lv-a" />từ 8 điểm</span><span><i className="lv-b" />6,5 đến dưới 8</span><span><i className="lv-c" />5 đến dưới 6,5</span><span><i className="lv-d" />dưới 5</span>
    <span><i className="adm-lg0" />{empty}</span>
    {doing && <span><i className="adm-lgdo" />đang làm dở</span>}
    {waiting && <span><i className="adm-lgwait" />có bài viết chờ cô chấm</span>}
  </div>;
}

/** Công tắc: điểm tính trên mọi bài nộp hay chỉ bài kiểm tra. */
export function BasisPills() {
  const { basis, setBasis } = useTeacher();
  return <div className="pills adm-pills adm-basis" role="group" aria-label="Tính điểm từ">
    <button type="button" className={`pill ${basis === 'all' ? 'on' : ''}`} aria-pressed={basis === 'all'} onClick={() => setBasis('all')}>Cả luyện tập</button>
    <button type="button" className={`pill ${basis === 'test' ? 'on' : ''}`} aria-pressed={basis === 'test'} onClick={() => setBasis('test')}>Chỉ bài kiểm tra</button>
  </div>;
}

/** Cuối trang: số liệu lấy lúc nào, đã đủ chưa, nút làm mới. */
export function DataNote() {
  const { fetching, error, truncated, rows, loadedAt, refresh } = useTeacher();
  return <div className="adm-note">
    <p role="status">{error ? 'Chưa tải được hết bài nộp. Cô kiểm tra mạng rồi thử lại.' : fetching ? `Đang tải bài nộp… đã có ${vnNumber(rows.length, 0)} bài.` : `${vnNumber(rows.length, 0)} bài, cập nhật lúc ${loadedAt ? timeText(loadedAt) : '…'}.${truncated ? ` Chỉ tính ${vnNumber(MAX_ROWS, 0)} bài mới nhất.` : ''}`}</p>
    <button type="button" className="txt" disabled={fetching} onClick={refresh}>{error ? 'Thử lại' : 'Làm mới'}</button>
  </div>;
}
