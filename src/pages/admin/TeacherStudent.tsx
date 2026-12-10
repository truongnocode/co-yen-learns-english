import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { useTeacher } from '@/components/admin/teacherContext';
import { BasisPills, DataNote, TeacherBar } from '@/components/admin/teacherUi';
import { dayText, modeText, whenText } from '@/components/admin/teacherFormat';
import { average, examInfo, examName, givenName, levelOf, scoredRows, SKILL_LABEL, skillStats, trendText, type TeacherRow } from '@/lib/teacherData';
import { Waiting, vnNumber } from '@/noel/ui';
import type { CSSProperties } from 'react';

const LEVEL_COLOR = { 'lv-a': 'var(--pine)', 'lv-b': 'var(--ice)', 'lv-c': 'var(--gold)', 'lv-d': 'var(--red)', 'lv-0': 'rgba(255,255,255,.35)' };
const LOG = 12;

/** Một học sinh: một câu tóm tắt, đường điểm, kỹ năng, nhật ký bài làm. */
export default function TeacherStudent() {
  const { key = '' } = useParams();
  const navigate = useNavigate();
  const { pupils, loading, fetching, basis, waitingIds } = useTeacher();
  const [limit, setLimit] = useState(LOG);
  const pupil = pupils.find(p => p.key === key);
  const back = () => { if ((window.history.state?.idx ?? 0) > 0) navigate(-1); else navigate('/admin/students'); };
  const bar = <TeacherBar heading={false} title={<button type="button" className="nx-back" onClick={back}><ChevronLeft aria-hidden />Quay lại</button>} />;
  if (!pupil) return <>{bar}{loading || fetching ? <Waiting>Đang tìm bạn này…</Waiting> : <><h1 className="t-name">Không thấy bạn này</h1><p className="nx-lead">Có thể tên hoặc lớp đã được ghi khác đi. <Link className="txt" to="/admin/students">Xem danh sách học sinh</Link></p></>}</>;

  const scored = scoredRows(pupil.rows, basis);
  const recent = scored.slice(0, 8).reverse();
  const papers = new Set(scored.map(r => `${r.grade}|${r.examId}`)).size;
  const mean = average(scored.map(r => r.score));
  const trend = trendText(recent.map(r => r.score));
  const skills = skillStats(pupil.rows, basis);
  const weak = skills.length > 1 ? skills.reduce((a, b) => (b.percent < a.percent ? b : a)) : null;
  const waits = pupil.rows.filter(r => waitingIds.has(r.id));
  return <>
    {bar}
    <p className="dim adm-strong">{pupil.groupLabel}</p>
    <h1 className="t-name">{pupil.name}</h1>
    <p className="t-say" style={{ marginTop: 14 }}>
      {scored.length ? <>{givenName(pupil.name)} đã làm <span className="tok">{papers} đề</span>, trung bình <span className={`tok ${mean! < 5 ? 'tok--hot' : 'tok--cool'}`}>{vnNumber(mean!)} điểm</span>{trend ? <>, {trend}</> : ''}.{weak && weak.percent < 80 ? <> Yếu nhất là phần <span className="tok">{SKILL_LABEL[weak.skill]}</span>.</> : ''}</>
        : <>{givenName(pupil.name)} chưa có {basis === 'test' ? 'bài kiểm tra' : 'bài'} nào có điểm.</>}
    </p>
    {waits.length > 0 && <Link className="go" to={`/admin/grading?bai=${waits[0].id}`}>Chấm bài viết của {givenName(pupil.name)}</Link>}
    <div className="adm-filters"><BasisPills /></div>
    <div className="t-two adm-two">
      <div>
        {recent.length > 1 && <><h2>Điểm {recent.length} bài gần nhất</h2><ScoreChart rows={recent} name={pupil.name} /></>}
        {skills.length > 0 && <section className="mt-8"><h2>Tỉ lệ làm đúng theo kỹ năng</h2>
          <div className="mt-2">{skills.map(s => <div key={s.skill} className={`skill adm-skill ${s.percent < 50 ? 'low' : ''}`}><span>{SKILL_LABEL[s.skill]}</span><i aria-hidden><u style={{ '--p': `${s.percent}%` } as CSSProperties} /></i><span>{s.percent}% đúng</span></div>)}</div>
        </section>}
        {recent.length <= 1 && skills.length === 0 && <p className="nx-lead">Làm thêm vài bài nữa là có đường điểm ở đây.</p>}
      </div>
      <div>
        <h2>Nhật ký<small>{pupil.rows.length} lượt</small></h2>
        <div className="tl" style={{ marginTop: 14 }}>{pupil.rows.slice(0, limit).map(row => <Link key={row.id} to={`/admin/results/${row.id}`} className="tl__i adm-log" style={{ '--c': LEVEL_COLOR[row.draft || !row.total ? 'lv-0' : levelOf(row.score)] } as CSSProperties}>
          {!row.draft && row.total > 0 && <span className="sc num">{vnNumber(row.score)}</span>}<b>{examName(row)}</b>
          <small>{whenText(row.at)} · {row.draft ? `đang làm dở ${row.answered}/${row.count} câu` : `${modeText(row.mode)} · đúng ${row.correct}/${row.total}\u00a0câu`}{waitingIds.has(row.id) ? ' · chờ cô chấm bài viết' : ''}</small>
        </Link>)}</div>
        {pupil.rows.length > limit && <button type="button" className="ghost" onClick={() => setLimit(n => n + 30)}>Xem thêm {pupil.rows.length - limit} lượt</button>}
      </div>
    </div>
    <DataNote />
  </>;
}

/** Đường điểm các bài gần nhất, cũ bên trái. */
function ScoreChart({ rows, name }: { rows: TeacherRow[]; name: string }) {
  const step = 290 / Math.max(1, rows.length - 1);
  const points = rows.map((row, i) => ({ row, x: 52 + i * step, y: 170 - row.score * 15, label: examInfo(row.grade, row.examId, row.examTitle).short }));
  return <>
    <svg className="chart adm-chart" viewBox="0 0 370 214" aria-hidden="true" focusable="false">
      <path d="M30 20H364M30 95H364M30 170H364" stroke="rgba(255,255,255,.16)" strokeWidth="1" fill="none" />
      <text x="24" y="25" textAnchor="end">10</text><text x="24" y="100" textAnchor="end">5</text><text x="24" y="175" textAnchor="end">0</text>
      <path d={points.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join('')} fill="none" stroke="#7FE3FF" strokeWidth="2.5" strokeLinejoin="round" />
      {points.map(p => <g key={p.row.id}><circle cx={p.x} cy={p.y} r="6.5" fill="#7FE3FF" stroke="#0A1158" strokeWidth="2.5" /><text className="v" x={p.x} y={p.y - 14} textAnchor="middle">{vnNumber(p.row.score)}</text><text x={p.x} y="198" textAnchor="middle">{p.label}</text></g>)}
    </svg>
    <table className="sr-only"><caption>Điểm các bài gần nhất của {name}</caption><thead><tr><th>Đề</th><th>Ngày</th><th>Điểm</th></tr></thead><tbody>{rows.map(row => <tr key={row.id}><td>{examName(row)}</td><td>{dayText(row.at)}</td><td>{vnNumber(row.score)}</td></tr>)}</tbody></table>
  </>;
}
