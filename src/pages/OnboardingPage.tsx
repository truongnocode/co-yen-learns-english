import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { SUPPORTED_GRADES } from '@/data/types';
import { useAuth } from '@/contexts/AuthContext';
import { normalizeVnMobile } from '@/lib/phone';
import { createPet } from '@/lib/pet';
import { getSpecies } from '@/data/pets';
import PetPicker from '@/components/PetPicker';
import PageShell from '@/components/PageShell';
import { Bear, ORN_COLORS, Say, orn, ornSize } from '@/noel/ui';

const SAYS = ['Em tên gì, học lớp mấy?', 'Nhờ ba mẹ điền giúp em nhé!', 'Em muốn đi cùng bạn nào?'];

/**
 * Ghi tên bắt buộc (3 bước): Tên + Lớp → SĐT phụ huynh → Bạn đồng hành.
 * SĐT chỉ kiểm ĐỊNH DẠNG VN (chưa OTP). Bạn đồng hành là tuỳ chọn (đổi được sau).
 * /onboarding?lop=6 = đã chạm quả châu lớp 6 ở cổng vào.
 */
const OnboardingPage = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user, profile, completeOnboarding } = useAuth();
  const asked = Number(params.get('lop'));
  const [step, setStep] = useState(1);
  const [name, setName] = useState(profile?.studentName || '');
  const [grade, setGrade] = useState<number | null>(SUPPORTED_GRADES.some(g => g === asked) ? asked : profile?.grade ?? null);
  const [phone, setPhone] = useState(profile?.phone || '');
  const [consent, setConsent] = useState(false);
  const [pet, setPet] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const go = (n: number) => { setError(''); setStep(n); window.scrollTo(0, 0); };

  const finish = async () => {
    const normalized = normalizeVnMobile(phone);
    if (!normalized || !grade) { setError('Còn thiếu thông tin.'); setStep(2); return; }
    setSaving(true);
    try {
      await completeOnboarding({ studentName: name.trim(), grade, phone: normalized });
      // Không chờ: bạn đồng hành chọn lại được sau, còn đường đi thì mở ngay.
      if (user && pet) void createPet(user.uid, pet, getSpecies(pet).name).catch(() => {});
      navigate('/dashboard', { replace: true });
    } catch {
      setError('Chưa lưu được. Em kiểm tra mạng rồi bấm lại nhé.');
      setSaving(false);
    }
  };
  const next = (event: FormEvent) => {
    event.preventDefault();
    if (step === 1) {
      if (!name.trim()) { setError('Em ghi tên nhé.'); return; }
      if (grade === null) { setError('Em chọn lớp nhé.'); return; }
      go(2);
    } else if (step === 2) {
      if (!normalizeVnMobile(phone)) { setError('Số điện thoại chưa đúng. Ví dụ: 0987 654 321'); return; }
      if (!consent) { setError('Ba mẹ đánh dấu đồng ý giúp em nhé.'); return; }
      go(3);
    } else void finish();
  };

  return <PageShell withNavbar={false}>
    <main className="nx-wrap onb">
      <div className="guide"><Bear /><Say>{SAYS[step - 1]}</Say></div>
      <div className="onb__dots" role="img" aria-label={`Bước ${step} trên 3`}>{[1, 2, 3].map(n => <i key={n} className={step >= n ? 'on' : ''} />)}</div>
      <form onSubmit={next} noValidate>
        {step === 1 && <>
          <label className="field">Tên của em<input value={name} onChange={e => setName(e.target.value)} type="text" autoComplete="name" autoCapitalize="words" placeholder="Ví dụ: Nguyễn Gia Bảo" maxLength={100} /></label>
          <fieldset><legend className="part">Lớp của em</legend>
            <div className="onb__g">{SUPPORTED_GRADES.map((g, i) => <button key={g} type="button" aria-pressed={grade === g} aria-label={g === 10 ? 'Ôn thi vào 10' : `Lớp ${g}`} onClick={() => { setGrade(g); setError(''); }} className={orn(ORN_COLORS[i % ORN_COLORS.length], grade === g ? 'on' : '')} style={ornSize(70)}><b>{g}</b></button>)}</div>
          </fieldset>
        </>}
        {step === 2 && <>
          <label className="field">Số điện thoại của ba hoặc mẹ<input value={phone} onChange={e => setPhone(e.target.value)} type="tel" inputMode="tel" autoComplete="tel" placeholder="0987 654 321" maxLength={20} /></label>
          <p className="dim mt-2 font-semibold">Cô dùng số này để báo việc học của con, không gửi quảng cáo.</p>
          <label className="onb__ok"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /><span>Tôi là phụ huynh, đồng ý cho con học trên trang này.</span></label>
        </>}
        {step === 3 && <PetPicker selected={pet} onSelect={setPet} />}
        <p className="onb__err" role="alert">{error}</p>
        <div className="onb__acts">
          {step > 1 && <button type="button" className="ghost" onClick={() => go(step - 1)}>Quay lại</button>}
          <button type="submit" className="go" disabled={saving}>{saving ? 'Đang lưu…' : step < 3 ? 'Tiếp tục' : 'Bắt đầu học'}</button>
        </div>
      </form>
    </main>
  </PageShell>;
};

export default OnboardingPage;
