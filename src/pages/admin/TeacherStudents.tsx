import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronRight, Link2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useTeacher } from '@/components/admin/teacherContext';
import { BasisPills, DataNote, ScoreBall, TeacherBar } from '@/components/admin/teacherUi';
import { copyText, dayText } from '@/components/admin/teacherFormat';
import { buildGroups, DAY, latestScore, pupilKey, quietPupils, underFive } from '@/lib/teacherData';
import { searchLeaderboardText } from '@/lib/examLeaderboard';
import { Waiting } from '@/noel/ui';

const FILTERS = [['', 'Tất cả'], ['duoi5', 'Dưới 5 điểm'], ['cho', 'Chờ chấm'], ['vang', 'Chưa thấy nộp 7 ngày']] as const;
const PAGE = 60;

/** Danh sách học sinh, xếp theo lớp, tìm theo tên. */
export default function TeacherStudents() {
  const { pupils, waiting, loading, error, refresh, basis } = useTeacher();
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();
  const [now] = useState(Date.now);
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const filter = params.get('loc') ?? '';
  const grade = Number(params.get('khoi')) || 0;
  const set = (name: string, value: string) => { setLimit(PAGE); setParams(old => { const q = new URLSearchParams(old); if (value) q.set(name, value); else q.delete(name); return q; }, { replace: true }); };

  const grades = useMemo(() => [...new Set(pupils.map(p => p.grade))].sort((a, b) => a - b), [pupils]);
  const list = useMemo(() => {
    const waitingKeys = new Set(waiting.map(pupilKey));
    const base = filter === 'duoi5' ? underFive(pupils, basis, now).map(x => x.pupil)
      : filter === 'cho' ? pupils.filter(p => waitingKeys.has(p.key))
        : filter === 'vang' ? quietPupils(pupils, now).filter(p => p.lastAt > now - 45 * DAY) : pupils;
    const words = searchLeaderboardText(search).split(' ').filter(Boolean);
    return base.filter(p => (!grade || p.grade === grade) && words.every(w => searchLeaderboardText(`${p.name} ${p.className} ${p.groupLabel}`).includes(w)));
  }, [pupils, waiting, filter, basis, now, grade, search]);

  if (loading) return <><TeacherBar title="Học sinh" /><Waiting>Đang mở danh sách…</Waiting></>;
  const flat = buildGroups(list).flatMap(g => g.pupils.map((pupil, i) => ({ pupil, head: i === 0 ? g : null })));
  const shown = flat.slice(0, limit);
  const copy = async () => {
    const text = buildGroups(list).map(g => `${g.label}: ${g.pupils.map(p => p.name).join(', ')}`).join('\n');
    toast(await copyText(text) ? { title: `Đã chép danh sách ${list.length} bạn` } : { variant: 'destructive', title: 'Máy này không cho chép' });
  };
  return <>
    <TeacherBar title="Học sinh" sub={`${list.length} bạn`}>{list.length > 0 && filter && <button type="button" className="ghost adm-btn" onClick={() => void copy()}><Link2 aria-hidden />Chép danh sách</button>}</TeacherBar>
    <input type="search" className="adm-search" aria-label="Tìm học sinh" placeholder="Tìm tên hoặc lớp…" value={search} onChange={e => { setSearch(e.target.value); setLimit(PAGE); }} />
    <div className="adm-filters">
      <div className="pills adm-pills" role="group" aria-label="Lọc học sinh">{FILTERS.map(([key, label]) => <button key={key} type="button" className={`pill ${filter === key ? 'on' : ''}`} aria-pressed={filter === key} onClick={() => set('loc', key)}>{label}</button>)}</div>
      {grades.length > 1 && <label className="adm-select"><span>Khối</span><select value={grade || ''} onChange={e => set('khoi', e.target.value)}><option value="">Tất cả</option>{grades.map(g => <option key={g} value={g}>Khối {g}</option>)}</select></label>}
      <BasisPills />
    </div>
    {!list.length ? <p className="nx-lead mt-6">{error && !pupils.length ? <>Chưa tải được danh sách. <button type="button" className="txt" onClick={refresh}>Thử lại</button></> : pupils.length ? 'Không có bạn nào khớp.' : 'Chưa thấy bạn nào nộp bài.'}</p> : <div className="adm-people">
      {shown.map(({ pupil, head }) => {
        const row = latestScore(pupil, basis);
        const sent = pupil.rows.filter(r => !r.draft).length;
        return <div key={pupil.key}>
          {head && <h2>{head.label}<small>{head.pupils.length} bạn</small></h2>}
          <Link className="adm-person" to={`/admin/students/${encodeURIComponent(pupil.key)}`}>
            <ScoreBall score={row?.score} /><span className="grow"><b>{pupil.name}</b><small>{sent} bài đã nộp · gần nhất {dayText(pupil.lastAt)}</small></span><ChevronRight className="ico" aria-hidden />
          </Link>
        </div>;
      })}
      {flat.length > limit && <button type="button" className="ghost mt-6" onClick={() => setLimit(n => n + PAGE)}>Xem thêm {flat.length - limit} bạn</button>}
    </div>}
    <DataNote />
  </>;
}
