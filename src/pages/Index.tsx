import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Play } from 'lucide-react';
import PageShell from '@/components/PageShell';
import GradeTree from '@/components/GradeTree';
import ExamCollections from '@/components/ExamCollections';
import ProfileError from '@/components/ProfileError';
import { TEACHER } from '@/data/teacher';
import { useAuth } from '@/contexts/AuthContext';
import { isOnboarded } from '@/lib/progress';
import { Bear, Sheet, Waiting } from '@/noel/ui';

/**
 * Cổng vào: chọn lớp trên cây thông. Chạm một lớp mở ngăn kéo: vào «Đường đi» của em, hoặc vào thẳng bộ đề
 * (bộ đề mở được ngay, không cần ghi tên — cô gửi link cho lớp).
 * `change` = màn «Đổi lớp» (/grades): em đã ghi tên thì chọn lớp mới là lưu luôn.
 */
export default function Index({ change = false }: { change?: boolean }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user, profile, selectGrade, loading, profileError } = useAuth();
  const onboarded = isOnboarded(profile);
  const [grade, setGrade] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  // Em đã ghi tên mở trang chủ thì vào thẳng «Đường đi»; /?cong=1 để xem lại cổng.
  useEffect(() => { if (!change && onboarded && !params.get('cong')) navigate('/dashboard', { replace: true }); }, [change, onboarded, params, navigate]);

  // Máy đã có em học: đừng nháy cổng vào trong lúc tải hồ sơ.
  const known = useState(() => { try { return localStorage.getItem('coyen:onboarded') === '1'; } catch { return false; } })[0];
  useEffect(() => { if (loading || profileError) return; try { if (onboarded) localStorage.setItem('coyen:onboarded', '1'); else localStorage.removeItem('coyen:onboarded'); } catch { /* chỉ để khỏi nháy */ } }, [loading, profileError, onboarded]);

  const enter = async () => {
    if (!grade) return;
    if (!onboarded) { navigate(`/onboarding?lop=${grade}`); return; }
    if (user && profile?.grade !== grade) {
      setSaving(true); setFailed(false);
      try { await selectGrade(grade); } catch { setFailed(true); return; } finally { setSaving(false); }
    }
    navigate('/dashboard');
  };
  if (!change && !params.get('cong') && known && profileError) return <ProfileError withNavbar={false} />;
  if (!change && !params.get('cong') && (onboarded || (loading && known))) return <PageShell withNavbar={false}><Waiting>Đang mở đường đi của em…</Waiting></PageShell>;
  return <PageShell withNavbar={change && onboarded} scene="full">
    <main className={`page gate ${change && onboarded ? 'nx-top' : ''}`}>
      <div className="gate__l">
        <div className="guide"><Bear /><div className="say">{change ? 'Em muốn sang lớp nào?' : 'Em học lớp mấy?'}<br />Chạm quả châu nhé!</div></div>
        <h1>Học cùng <span className="shine">cô Yến</span></h1>
      </div>
      <GradeTree onPick={setGrade} />
      <footer className="gate__foot">
        <p>{TEACHER.name}</p>
        <p className="gate__addr">{TEACHER.address} · <a href={`tel:${TEACHER.tel}`}>{TEACHER.phone}</a></p>
        <Link to="/admin" className="txt inline-flex items-center">Cô giáo vào đây</Link>
      </footer>
    </main>
    <Sheet open={grade !== null} onOpenChange={open => { if (!open) { setGrade(null); setFailed(false); } }} title={grade === 10 ? 'Ôn thi vào 10' : `Lớp ${grade ?? ''}`}>
      <div className="sheet__acts"><button type="button" className="go go--wide" disabled={saving} onClick={() => void enter()}><Play aria-hidden /> {saving ? 'Đang đổi lớp…' : onboarded ? 'Vào đường đi của em' : 'Bắt đầu học'}</button></div>
      {failed && <p className="onb__err" role="alert">Chưa đổi được lớp. Em kiểm tra mạng rồi bấm lại nhé.</p>}
      <p className="part">Hoặc làm đề ngay</p>
      {grade !== null && <ExamCollections grade={grade} />}
      {grade !== null && <Link className="nx-back" to={`/leaderboard?grade=${grade}`}>Xem bảng xếp hạng</Link>}
    </Sheet>
  </PageShell>;
}
