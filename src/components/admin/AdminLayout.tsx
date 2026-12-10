import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { FolderOpen, Inbox, Sun, Table2, Users } from 'lucide-react';
import TeacherProvider from './TeacherProvider';
import { useTeacher } from './teacherContext';
import '@/pages/admin/admin.css';

type Screen = 'homnay' | 'cham' | 'bangdiem' | 'hocsinh' | 'khode';
const DOCK: { key: Screen; to: string; label: string; icon: typeof Sun }[] = [
  { key: 'homnay', to: '/admin', label: 'Hôm nay', icon: Sun },
  { key: 'cham', to: '/admin/grading', label: 'Chấm bài', icon: Inbox },
  { key: 'bangdiem', to: '/admin/scores', label: 'Bảng điểm', icon: Table2 },
  { key: 'hocsinh', to: '/admin/students', label: 'Học sinh', icon: Users },
  { key: 'khode', to: '/admin/library', label: 'Kho đề', icon: FolderOpen },
];
/** Mỗi đường dẫn thuộc khu nào trên thanh điều hướng. */
function screenOf(pathname: string): Screen {
  const part = pathname.replace(/^\/admin\/?/, '').split('/')[0];
  if (!part) return 'homnay';
  if (part === 'grading') return 'cham';
  if (part === 'scores' || part === 'results') return 'bangdiem';
  if (part === 'students') return 'hocsinh';
  return 'khode';
}
const DATA_PAGES = ['', 'grading', 'scores', 'students', 'library'];

export function AdminLayout() {
  const { pathname } = useLocation();
  const screen = screenOf(pathname);
  const part = pathname.replace(/^\/admin\/?/, '').split('/')[0];
  return <TeacherProvider active={DATA_PAGES.includes(part)}>
    <div className="nx nx-page" data-role="gv" data-scene="none" data-screen={screen}>
      <main className="t"><div className="t-wrap"><Outlet /></div></main>
      <TeacherDock screen={screen} />
    </div>
  </TeacherProvider>;
}

function TeacherDock({ screen }: { screen: Screen }) {
  const { waiting } = useTeacher();
  const count = waiting.length;
  return <nav className="dock dock--t" aria-label="Chuyển khu của cô">
    {DOCK.map(({ key, to, label, icon: Icon }) => <NavLink key={key} to={to} end className={screen === key ? 'on' : ''} aria-current={screen === key ? 'page' : undefined} aria-label={key === 'cham' && count ? `${label}, ${count} bài đang chờ` : undefined}>
      <Icon aria-hidden />{label}{key === 'cham' && count > 0 && <span className="dot num" aria-hidden>{count > 99 ? '99+' : count}</span>}
    </NavLink>)}
  </nav>;
}
