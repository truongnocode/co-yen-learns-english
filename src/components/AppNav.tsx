import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, ClipboardCheck, LogOut, Phone, Snowflake } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getProgress, calcXP, isOnboarded } from '@/lib/progress';
import { HUBS, activeHubKey } from '@/data/nav';
import { routes } from '@/data/routes';
import { TEACHER } from '@/data/teacher';
import { isChristmasSeason } from '@/lib/season';
import { Emo, Pic, Sheet } from '@/noel/ui';
import { setSnow, useSnow } from './Snow';

/**
 * Thanh điều hướng duy nhất của học sinh: góc trên (em là ai · chuỗi ngày · điểm · tuyết) và thanh dưới 4 khu.
 * Cấu hình ở src/data/nav.ts. Xem docs/DESIGN-SYSTEM.md.
 */
const AppNav = () => {
  const { pathname } = useLocation();
  const { user, profile, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const snow = useSnow();
  const onboarded = isOnboarded(profile);
  const active = activeHubKey(pathname);
  const isGuest = user?.isAnonymous ?? true;

  const { data: progress } = useQuery({
    queryKey: ['progress', user?.uid],
    queryFn: () => getProgress(user!.uid),
    enabled: !!user && onboarded,
    staleTime: 60_000,
  });
  const streak = progress?.dailyStreak ?? 0;
  const xp = progress ? calcXP(progress) : 0;
  const grade = profile?.grade;
  const name = (profile?.studentName || user?.displayName || '').trim().split(/\s+/).pop();
  const close = () => setOpen(false);

  return <>
    <div className="hud">
      <button type="button" className="me" onClick={() => setOpen(true)} aria-label="Thông tin của em">
        <Emo name="bear" />
        <span>{onboarded && name ? name : 'Chào em'}<small>{grade ? `Lớp ${grade}` : 'Cô Yến'}</small></span>
      </button>
      <div className="hud__r">
        {onboarded && <>
          <Link to={routes.progress} className="chip" aria-label={`Chuỗi ${streak} ngày học`}><Pic name="flame" />{streak}</Link>
          <Link to={routes.leaderboard + (grade ? `?grade=${grade}` : '')} className="chip" aria-label={`${xp} điểm. Xem bảng xếp hạng`}><Emo name="trophy" />{xp}</Link>
        </>}
        {isChristmasSeason() && <button type="button" className={`round snowbtn ${snow ? 'on' : ''}`} aria-pressed={snow} aria-label="Tuyết rơi" onClick={() => setSnow(!snow)}><Snowflake className="h-5 w-5" aria-hidden /></button>}
      </div>
    </div>

    <nav className="dock dock--s" aria-label="Điều hướng chính">
      {HUBS.map(h => <Link key={h.key} to={h.key === 'sach' && grade ? routes.grade(grade) : h.to} className={active === h.key ? 'on' : ''} aria-current={active === h.key ? 'page' : undefined}>
        {h.noel ? <Pic name={h.noel} /> : <Emo name={h.emoji!} />}{h.label}
      </Link>)}
    </nav>

    <Sheet open={open} onOpenChange={setOpen} title={onboarded ? profile!.studentName! : 'Học cùng cô Yến'}>
      {grade && <p className="dim font-semibold">Đang học lớp {grade}</p>}
      <div className="rowlist mt-3">
        {!onboarded && <Link to="/onboarding" onClick={close}><Emo name="pencil" className="h-9 w-9" /><span className="grow"><b>Ghi tên của em</b><small>Để cô lưu bài và lộ trình học</small></span><ChevronRight className="ico" /></Link>}
        <Link to="/grades?change=1" onClick={close}><Pic name="bell" className="h-9 w-9" /><span className="grow"><b>Đổi sang lớp khác</b></span><ChevronRight className="ico" /></Link>
        <Link to={routes.leaderboard + (grade ? `?grade=${grade}` : '')} onClick={close}><Emo name="trophy" className="h-9 w-9" /><span className="grow"><b>Bảng xếp hạng</b></span><ChevronRight className="ico" /></Link>
        {isChristmasSeason() && <button type="button" onClick={() => setSnow(!snow)} aria-pressed={snow}><Snowflake className="h-9 w-9 p-1" aria-hidden /><span className="grow"><b>Tuyết rơi: {snow ? 'bật' : 'tắt'}</b></span></button>}
        <Link to="/admin" onClick={close}><ClipboardCheck className="h-9 w-9 p-1" aria-hidden /><span className="grow"><b>Phần của cô giáo</b></span><ChevronRight className="ico" /></Link>
        <a href={`tel:${TEACHER.tel}`}><Phone className="h-9 w-9 p-1" aria-hidden /><span className="grow"><b>{TEACHER.name} · {TEACHER.phone}</b><small>{TEACHER.address}</small></span></a>
        {user && !isGuest && <button type="button" onClick={() => { close(); void logout(); }}><LogOut className="h-9 w-9 p-1" aria-hidden /><span className="grow"><b>Đăng xuất</b><small>{user.email}</small></span></button>}
      </div>
    </Sheet>
  </>;
};

export default AppNav;
