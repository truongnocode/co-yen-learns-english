import { useState } from 'react';
import { Link } from 'react-router-dom';
import PageShell from '@/components/PageShell';
import { useAuth } from '@/contexts/AuthContext';

/** Thay cho trang cần hồ sơ của em khi chưa đọc được hồ sơ. Có mạng lại thì AuthContext tự thử lại. */
export default function ProfileError({ withNavbar = true }: { withNavbar?: boolean }) {
  const { refreshProfile } = useAuth();
  const [busy, setBusy] = useState(false);
  const retry = async () => { setBusy(true); await refreshProfile(); setBusy(false); };
  return <PageShell withNavbar={withNavbar}><main className="nx-wait">
    <p role="alert">Chưa mở được đường đi của em. Em kiểm tra mạng rồi thử lại nhé.</p>
    <button type="button" className="go mt-5" disabled={busy} onClick={() => void retry()}>{busy ? 'Đang thử lại…' : 'Thử lại'}</button>
    <Link className="nx-back mt-3" to="/?cong=1">Chọn lớp và làm đề ngay</Link>
  </main></PageShell>;
}
