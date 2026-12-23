import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import PageShell from '@/components/PageShell';
import PageBack from '@/components/PageBack';
import PetPicker from '@/components/PetPicker';
import { useAuth } from '@/contexts/AuthContext';
import { getSpecies } from '@/data/pets';
import { PET_STAGES, changePetSpecies, createPet, getNextStage, getPetData, getStageLabel } from '@/lib/pet';
import { within } from '@/lib/within';
import { ORN_COLORS, Say, Waiting, orn, ornSize } from '@/noel/ui';

const SAYS = ['Em làm bài đúng là mình lớn thêm đó!', 'Học càng chăm, mình càng vui.', 'Mỗi từ mới là một bữa ngon.', 'Hôm nay mình ôn từ nhé!', 'Cùng đi hết đường đèn nào!'];

/** Bạn đồng hành: chọn bạn, đặt tên, xem bạn lớn lên. */
export default function VirtualPetPage() {
  const { user, loading: authLoading } = useAuth();
  const client = useQueryClient();
  const key = ['pet', user?.uid];
  const { data: pet, isLoading, isError, refetch } = useQuery({ queryKey: key, queryFn: () => getPetData(user!.uid), enabled: !!user });
  const [selected, setSelected] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [changing, setChanging] = useState(false);
  const [error, setError] = useState('');
  const [say, setSay] = useState(0);
  useEffect(() => { const timer = setInterval(() => setSay(n => (n + 1) % SAYS.length), 8000); return () => clearInterval(timer); }, []);

  if (!user && !authLoading) return <PageShell><div className="nx-wait"><p role="alert">Chưa kết nối được. Em kiểm tra mạng rồi tải lại trang nhé.</p><button type="button" className="go mt-5" onClick={() => window.location.reload()}>Tải lại</button></div></PageShell>;
  if (isLoading || !user) return <PageShell><Waiting>Đang gọi bạn nhỏ…</Waiting></PageShell>;
  // Lỗi tải thì không cho nhận nuôi mới, tránh ghi đè bạn đồng hành đang có.
  if (isError && pet === undefined) return <PageShell><div className="nx-wait"><p>Chưa gọi được bạn nhỏ.</p><button type="button" className="go mt-5" onClick={() => void refetch()}>Thử lại</button></div></PageShell>;
  const run = async (work: () => Promise<unknown>) => {
    setBusy(true); setError('');
    try { const value = await within(work()); if (value) client.setQueryData(key, value); setChanging(false); setSelected(null); } catch { setError('Chưa lưu được. Em thử lại nhé.'); } finally { setBusy(false); }
  };
  if (!pet || changing) {
    const picked = selected ?? pet?.type ?? null;
    return <PageShell><main className="nx-wrap">
      <PageBack />
      <h1 className="nx-title">{pet ? 'Đổi bạn đồng hành' : 'Chọn bạn đồng hành'}</h1>
      <p className="nx-lead">{pet ? 'Năng lượng em đã tích vẫn giữ nguyên.' : 'Bạn nhỏ lớn lên mỗi khi em làm bài đúng.'}</p>
      <div className="mt-6"><PetPicker selected={picked} onSelect={id => { if (!pet && (!name.trim() || (selected && name === getSpecies(selected).name))) setName(getSpecies(id).name); setSelected(id); }} /></div>
      {!pet && <label className="field">Đặt tên cho bạn nhỏ<input value={name} onChange={e => setName(e.target.value)} maxLength={20} placeholder="Ví dụ: Bông" /></label>}
      <p className="onb__err" role="alert">{error}</p>
      <div className="onb__acts">
        {pet && <button type="button" className="ghost" onClick={() => { setChanging(false); setSelected(null); }}>Thôi</button>}
        {pet
          ? <button type="button" className="go" disabled={busy || !selected || selected === pet.type} onClick={() => void run(() => changePetSpecies(user.uid, selected!))}>Chọn bạn này</button>
          : <button type="button" className="go" disabled={busy || !selected || !name.trim()} onClick={() => void run(() => createPet(user.uid, selected!, name.trim()))}>Nhận nuôi</button>}
      </div>
    </main></PageShell>;
  }
  const next = getNextStage(pet.stage);
  const index = PET_STAGES.findIndex(s => s.stage === pet.stage);
  const from = PET_STAGES[index].threshold;
  return <PageShell><main className="nx-wrap">
    <PageBack />
    <div className="petpage__me">
      <Say>{SAYS[say]}</Say>
      <img src={getSpecies(pet.type).img} alt={getSpecies(pet.type).name} />
      <h1 className="nx-title">{pet.name}</h1>
      <p className="nx-lead">{getSpecies(pet.type).name} · {getStageLabel(pet.stage)}</p>
      <div className="bar"><i style={{ width: `${next ? Math.min(100, (pet.energy - from) / (next.threshold - from) * 100) : 100}%` }} /></div>
      <p className="nx-lead">{next ? `Thêm ${next.threshold - pet.energy} năng lượng nữa là thành ${getStageLabel(next.stage)}` : `${pet.energy} năng lượng · cấp cao nhất`}</p>
    </div>
    <ol className="petpage__st">{PET_STAGES.map((s, i) => <li key={s.stage} className={i <= index ? 'on' : ''}><span className={i <= index ? orn(ORN_COLORS[i]) : 'bb bb--glass'} style={ornSize(i === index ? 62 : 48)}>{s.threshold}</span>{s.label}</li>)}</ol>
    <div className="extras"><button type="button" className="ghost" onClick={() => setChanging(true)}><RefreshCw aria-hidden /> Đổi bạn đồng hành</button></div>
  </main></PageShell>;
}
