import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Download } from 'lucide-react';
import { useTeacher } from '@/components/admin/teacherContext';
import { BasisPills, DataNote, Legend, TeacherBar } from '@/components/admin/teacherUi';
import { dayText, downloadText, modeText } from '@/components/admin/teacherFormat';
import { groupSets, levelOf, scoreCsv, scoreTable, type ScoreCell } from '@/lib/teacherData';
import { Waiting, vnNumber } from '@/noel/ui';

const one = (value: number | null) => (value === null ? '–' : value.toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
const pupilPath = (key: string) => `/admin/students/${encodeURIComponent(key)}`;

/** Bảng điểm: học sinh × đề, mỗi ô là điểm cao nhất. Điện thoại: danh sách. */
export default function TeacherScores() {
  const { groups, loading, error, refresh, basis, waitingIds } = useTeacher();
  const [params, setParams] = useSearchParams();
  // Chưa chọn gì thì mở lớp đông bạn nhất.
  const biggest = useMemo(() => groups.reduce((best, g) => (!best || g.pupils.length > best.pupils.length ? g : best), groups[0]), [groups]);
  const group = groups.find(g => g.key === params.get('nhom')) ?? biggest;
  const grades = [...new Set(groups.map(g => g.grade))];
  const sets = useMemo(() => (group ? groupSets(group.pupils) : []), [group]);
  const set = sets.find(s => s.id === params.get('tap')) ?? sets[0];
  const table = useMemo(() => (group && set ? scoreTable(group.pupils, set.id, basis) : null), [group, set, basis]);
  const choose = (name: string, value: string) => setParams(old => { const q = new URLSearchParams(old); q.set(name, value); return q; }, { replace: true });

  if (loading) return <><TeacherBar title="Bảng điểm" /><Waiting>Đang mở bảng điểm…</Waiting></>;
  if (!group || !set || !table) return <>
    <TeacherBar title="Bảng điểm" />
    <p className="t-say">{error ? 'Chưa tải được bảng điểm.' : 'Chưa thấy bạn nào nộp bài.'}</p>
    {error && <button type="button" className="go mt-6" onClick={refresh}>Thử lại</button>}
  </>;

  const save = () => {
    const comma = new Intl.NumberFormat(navigator.language).format(1.5).includes(',');
    downloadText(`Bảng điểm ${group.label} - ${set.label}.csv`.replace(/[\\/:*?"<>|·]/g, '-'), scoreCsv(table, comma ? ',' : '.'));
  };
  const cellTitle = (name: string, exam: string, cell: ScoreCell) => `${name} · ${exam} · ${cell.draft ? 'đang làm dở' : `${vnNumber(cell.score!)} điểm`} · ${modeText(cell.practice ? 'practice' : 'test')} ${dayText(cell.at)}${waitingIds.has(cell.resultId) ? ' · bài viết chờ cô chấm' : ''}`;
  const lines = table.lines.filter(line => line.cells.some(Boolean));
  const missing = table.lines.length - lines.length;
  const gradeGroups = groups.filter(g => g.grade === group.grade);

  return <>
    <TeacherBar title="Bảng điểm" sub={`${group.label} · ${group.pupils.length} bạn`}>
      <button type="button" className="ghost adm-btn" onClick={save} disabled={!lines.length}><Download aria-hidden />Tải về Excel</button>
    </TeacherBar>
    <div className="adm-filters">
      {grades.length > 1 && <div className="pills adm-pills" role="group" aria-label="Chọn khối">
        {grades.map(g => <button key={g} type="button" className={`pill ${g === group.grade ? 'on' : ''}`} aria-pressed={g === group.grade} onClick={() => choose('nhom', groups.filter(x => x.grade === g).reduce((a, b) => (b.pupils.length > a.pupils.length ? b : a)).key)}>Khối {g}</button>)}
      </div>}
      <label className="adm-select"><span>Lớp</span><select value={group.key} onChange={e => choose('nhom', e.target.value)}>{gradeGroups.map(g => <option key={g.key} value={g.key}>{g.label} ({g.pupils.length} bạn)</option>)}</select></label>
      <label className="adm-select"><span>Tập đề</span><select value={set.id} onChange={e => choose('tap', e.target.value)}>{sets.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}</select></label>
      <BasisPills />
    </div>
    <Legend waiting doing empty={basis === 'test' ? 'chưa thấy bài kiểm tra' : 'chưa thấy bài nộp'} />
    {!lines.length ? <p className="t-say">{basis === 'test' ? 'Lớp này chưa thấy bài kiểm tra nào trong tập đề này.' : 'Lớp này chưa thấy bài nộp trong tập đề này.'}</p> : <>
      <div className="heat" tabIndex={0} role="region" aria-label={`Bảng điểm ${group.label}`}>
        <table>
          <thead><tr><th className="nm" scope="col">Học sinh</th><th scope="col">TB</th>{table.columns.map(c => <th key={c.key} scope="col" title={c.info.name}>{c.info.short}</th>)}</tr></thead>
          <tbody>{lines.map(({ pupil, cells, average }) => <tr key={pupil.key}>
            <th className="nm" scope="row"><Link to={pupilPath(pupil.key)}>{pupil.name}{pupil.rows.some(r => waitingIds.has(r.id)) && <small>có bài chờ chấm</small>}</Link></th>
            <td className="avg num">{one(average)}</td>
            {cells.map((cell, i) => {
              const column = table.columns[i];
              if (!cell) return <td key={column.key}><span className="bb lv-0" title={`${pupil.name} · ${column.info.name} · chưa thấy bài nộp`}><span className="sr-only">chưa thấy bài nộp</span></span></td>;
              const title = cellTitle(pupil.name, column.info.name, cell);
              return <td key={column.key}><Link to={`/admin/results/${cell.resultId}`} className={`bb ${cell.draft ? 'doing' : levelOf(cell.score)} ${waitingIds.has(cell.resultId) ? 'need' : ''}`} title={title} aria-label={title}>{cell.draft ? 'dở' : vnNumber(cell.score!)}</Link></td>;
            })}
          </tr>)}</tbody>
          <tfoot><tr><th className="nm" scope="row">Trung bình</th><td />{table.columns.map(c => <td key={c.key} className="num">{one(c.average)}</td>)}</tr></tfoot>
        </table>
      </div>
      <div className="stu-list rowlist">{lines.map(({ pupil, cells, average }) => <Link key={pupil.key} to={pupilPath(pupil.key)}>
        <span className="grow"><b>{pupil.name}</b>{pupil.rows.some(r => waitingIds.has(r.id)) && <small className="adm-wait">có bài chờ chấm</small>}
          <span className="cells adm-cells">{cells.map((cell, i) => cell && <span key={table.columns[i].key}><i className={cell.draft ? 'adm-lgdo' : levelOf(cell.score)} />{table.columns[i].info.short}<em>{cell.draft ? 'dở' : vnNumber(cell.score!)}</em></span>)}</span>
        </span>
        <span className="bigsc num">{one(average)}<small className="dim">TB</small></span>
      </Link>)}</div>
      {missing > 0 && <p className="nx-lead">Còn {missing} bạn chưa thấy bài trong tập này.</p>}
    </>}
    <DataNote />
  </>;
}
