import { useMemo, useState, type CSSProperties } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import PageShell from '@/components/PageShell';
import { PET_SPECIES } from '@/data/pets';
import { loadExamLeaderboard } from '@/lib/examLeaderboardStore';
import { rankExamStudents, searchLeaderboardText } from '@/lib/examLeaderboard';
import { readStudentIdentity } from '@/lib/examSubmissions';
import { Emo, ORN_COLORS, Pic, Waiting, orn, ornSize, vnNumber } from '@/noel/ui';

const GRADES = [3, 4, 5, 6, 7, 8, 9, 10];
/** Con vật đại diện: tính từ tên nên lần nào cũng giống nhau. */
const runner = (key: string) => { let n = 0; for (const c of key) n = (n * 31 + c.charCodeAt(0)) >>> 0; return PET_SPECIES[n % PET_SPECIES.length].img; };

/** «Đường đua»: bảng xếp hạng công khai theo lớp, cộng điểm cao nhất của mỗi đề. */
export default function LeaderboardPage() {
  const [params, setParams] = useSearchParams();
  const grade = GRADES.includes(Number(params.get('grade'))) ? Number(params.get('grade')) : 6;
  const mode = params.get('mode') === 'practice' ? 'practice' : 'test';
  const exam = params.get('exam') || '';
  const [search, setSearch] = useState('');
  const [shown, setShown] = useState(30);
  const { data = [], isLoading, isFetching, error, refetch } = useQuery({ queryKey: ['exam-leaderboard', grade], queryFn: () => loadExamLeaderboard(grade), staleTime: 30_000 });
  function select(values: Record<string, string>) { setParams({ grade: String(grade), mode, ...values }); setShown(30); setSearch(''); }
  const papers = useMemo(() => [...new Map(data.filter(r => r.mode === mode).map(r => [r.examId, r.examTitle])).entries()].sort((a, b) => a[1].localeCompare(b[1], 'vi', { numeric: true })), [data, mode]);
  const ranked = useMemo(() => rankExamStudents(data, grade, mode, exam), [data, grade, mode, exam]);
  const filtered = ranked.filter(row => searchLeaderboardText(`${row.studentName} ${row.className}`).includes(searchLeaderboardText(search)));
  const best = ranked[0]?.points || 1;
  const me = readStudentIdentity();
  const isMe = (row: { studentName: string; className: string }) => !!me.studentName && searchLeaderboardText(row.studentName) === searchLeaderboardText(me.studentName) && searchLeaderboardText(row.className) === searchLeaderboardText(me.className);

  return <PageShell><main className="nx-top">
    <div className="head">
      <h1>Đường đua {grade === 10 ? 'vào 10' : `lớp ${grade}`}</h1>
      <p>Cộng điểm cao nhất của mỗi đề. Ai tới cây thông trước?</p>
      <div className="onb__g onb__g--sm" aria-label="Chọn khối lớp">{GRADES.map((g, i) => <button key={g} type="button" aria-pressed={grade === g} aria-label={`Lớp ${g}`} onClick={() => select({ grade: String(g), exam: '' })} className={orn(ORN_COLORS[i % ORN_COLORS.length], grade === g ? 'on' : '')} style={ornSize(52)}><b>{g}</b></button>)}</div>
      <div className="pills" aria-label="Chọn chế độ">{(['test', 'practice'] as const).map(m => <button key={m} type="button" aria-pressed={mode === m} onClick={() => select({ mode: m, exam: '' })} className={`pill ${mode === m ? 'on' : ''}`}>{m === 'test' ? 'Kiểm tra' : 'Luyện tập'}</button>)}</div>
    </div>
    {isLoading ? <Waiting>Các bạn đang chạy ra vạch…</Waiting> : <div className="racewrap">
      {filtered.length > 0 && <div className="finish"><Pic name="tree" /></div>}
      <div className="race">
        {data.length > 0 && <div className="race__f">
          <input aria-label="Tìm học sinh hoặc lớp" value={search} onChange={e => { setSearch(e.target.value); setShown(30); }} placeholder="Tìm tên hoặc lớp…" />
          <select aria-label="Lọc theo đề" value={exam} onChange={e => select({ exam: e.target.value })}><option value="">Tất cả đề</option>{papers.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
          <button type="button" className="round" aria-label="Làm mới" onClick={() => void refetch()} disabled={isFetching}><RefreshCw className="h-5 w-5" aria-hidden /></button>
        </div>}
        {error && <p role="alert" className="dim font-semibold">Chưa tải được bảng xếp hạng. <button type="button" className="txt" onClick={() => void refetch()}>Thử lại</button></p>}
        {filtered.length > 0 ? <div role="table" aria-label={`Xếp hạng lớp ${grade}, ${mode === 'test' ? 'kiểm tra' : 'luyện tập'}`}>
          {filtered.slice(0, shown).map((row, i) => <div role="row" key={row.key} className={`lane ${isMe(row) ? 'lane--me' : ''}`} style={{ '--dl': `${Math.min(i, 12) * 0.04}s` } as CSSProperties}>
            <span role="cell" className="lane__r num">{row.rank}</span>
            <div role="cell" className="lane__m"><div className="lane__n"><b>{row.studentName}</b><small>{row.className} · {row.papers} đề · TB {vnNumber(row.average)}</small></div><div className="track" style={{ '--p': `${Math.max(6, row.points / best * 92)}%`, '--c': `var(--${ORN_COLORS[i % ORN_COLORS.length]})` } as CSSProperties}><u /><img src={runner(row.key)} alt="" loading="lazy" /></div></div>
            <span role="cell" className="lane__s num">{vnNumber(row.points)}</span>
          </div>)}
        </div> : !error && <div className="nx-wait"><Emo name="trophy" /><p>{search ? 'Chưa tìm thấy bạn này' : 'Chưa có kết quả ở mục này'}</p>{!search && <Link to={`/grade/${grade}/${grade < 6 ? 'cki-ninh-binh' : 'tests'}`} className="go mt-5">Làm đề đầu tiên</Link>}</div>}
        {filtered.length > shown && <button type="button" className="ghost w-full" onClick={() => setShown(n => n + 30)}>Xem thêm</button>}
        <details className="race__how"><summary>Cách tính điểm</summary><p>Mỗi đề lấy lần cao nhất (thang 10) rồi cộng lại. Làm lại cùng đề không cộng thêm. Bằng tổng điểm thì xét điểm trung bình.</p><p>Chỉ tính phần máy chấm. Tên và lớp do học sinh tự ghi.</p></details>
      </div>
    </div>}
  </main></PageShell>;
}
