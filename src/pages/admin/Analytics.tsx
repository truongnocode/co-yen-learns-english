/**
 * Thống kê bài luyện trong sách (từ vựng, ngữ pháp, bài tập), không phải đề thi.
 * Số liệu tính ở `lib/analytics.ts` từ `users/*` và `progress/*`.
 */

import { Fragment, useEffect, useMemo, useState } from "react";
import Papa from "papaparse";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { TeacherBar } from "@/components/admin/teacherUi";
import { Waiting } from "@/noel/ui";
import { useToast } from "@/hooks/use-toast";
import {
  loadAnalytics,
  type AnalyticsBundle,
  type AttemptRow,
  type StudentSummary,
} from "@/lib/analytics";

// recharts needs it to exist. iPadOS before 13.4 has none: the charts then keep their first size.
if (!("ResizeObserver" in window)) Object.assign(window, { ResizeObserver: class { observe() {} unobserve() {} disconnect() {} } });

export default function AnalyticsPage() {
  const { toast } = useToast();
  const [bundle, setBundle] = useState<AnalyticsBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [allUnits, setAllUnits] = useState(false);
  const [allStudents, setAllStudents] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const b = await loadAnalytics();
        setBundle(b);
      } catch {
        toast({
          variant: "destructive",
          title: "Không tải được số liệu",
          description: "Kiểm tra mạng rồi mở lại trang nhé.",
        });
      } finally {
        setLoading(false);
      }
    })();
  }, [toast]);

  const filteredStudents = useMemo(() => {
    if (!bundle) return [];
    if (!filter) return bundle.students;
    const q = filter.toLowerCase();
    return bundle.students.filter(
      (s) =>
        s.displayName.toLowerCase().includes(q) ||
        String(s.grade ?? "").includes(q),
    );
  }, [bundle, filter]);

  const selectedStudent = useMemo<StudentSummary | null>(() => {
    if (!bundle || !selectedUid) return null;
    return bundle.students.find((s) => s.uid === selectedUid) ?? null;
  }, [bundle, selectedUid]);

  const selectedAttempts = useMemo<AttemptRow[]>(() => {
    if (!bundle || !selectedUid) return [];
    return bundle.attempts
      .filter((a) => a.uid === selectedUid)
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [bundle, selectedUid]);

  function exportCsv() {
    if (!bundle) return;
    const csv = Papa.unparse(
      bundle.attempts.map((a) => ({
        uid: a.uid,
        student: a.displayName,
        studentGrade: a.grade ?? "",
        date: a.date,
        examGrade: a.entryGrade,
        unit: a.unit,
        score: a.score,
        total: a.total,
        percent: a.percent,
      })),
    );
    const today = new Date().toISOString().slice(0, 10);
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `co-yen-attempts-${today}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  const bar = (
    <TeacherBar title="Thống kê" sub="bài luyện trong sách">
      {bundle && <button type="button" className="ghost adm-btn" onClick={exportCsv}>Tải về Excel</button>}
    </TeacherBar>
  );
  if (loading) return <>{bar}<Waiting>Đang tải số liệu…</Waiting></>;
  if (!bundle) return <>{bar}<p className="t-say">Chưa tải được số liệu.</p><button type="button" className="go mt-6" onClick={() => window.location.reload()}>Thử lại</button></>;

  const learners = bundle.students.filter((s) => s.attempts > 0).length;
  return (
    <>
      {bar}
      <p className="t-say">
        {learners > 0 ? (
          <>
            <span className="tok">{learners} bạn</span> đã làm bài luyện, <span className="tok tok--cool">{bundle.activeWeek} bạn</span> học trong 7 ngày qua. Trung bình đúng {bundle.classAvgPercent}%.
          </>
        ) : (
          "Chưa thấy bạn nào làm bài luyện trong sách."
        )}
      </p>

      <div className="adm-page mt-8">
        <section>
          <h2>30 ngày qua</h2>
          {bundle.daily.every((d) => d.attempts === 0) ? (
            <p className="nx-lead">Chưa thấy lượt làm bài nào trong 30 ngày qua.</p>
          ) : (
            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={bundle.daily} margin={{ left: -18, right: -14 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,.14)" />
                  <XAxis dataKey="date" tickFormatter={(d: string) => `${d.slice(8)}/${d.slice(5, 7)}`} tick={TICK} stroke={AXIS} />
                  <YAxis yAxisId="left" allowDecimals={false} tick={TICK} stroke={AXIS} />
                  <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tick={TICK} stroke={AXIS} />
                  <Tooltip contentStyle={TIP} />
                  <Legend />
                  <Line yAxisId="left" type="monotone" dataKey="attempts" name="Số lượt" stroke="#FFC83D" strokeWidth={2} dot={false} />
                  <Line yAxisId="right" type="monotone" dataKey="avgPercent" name="Đúng trung bình (%)" stroke="#7FE3FF" strokeWidth={2} strokeDasharray="6 4" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {bundle.units.length > 0 && (
          <section>
            <h2>Bài nhiều bạn làm sai<small>kém nhất trước</small></h2>
            <div className="mt-4 h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={bundle.units.slice(0, 10)} margin={{ left: -18 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,.14)" vertical={false} />
                  <XAxis dataKey="unit" tick={TICK} stroke={AXIS} tickFormatter={(u: string) => (u.length > 14 ? u.slice(0, 12) + "…" : u)} />
                  <YAxis domain={[0, 100]} tick={TICK} stroke={AXIS} />
                  <Tooltip contentStyle={TIP} cursor={{ fill: "rgba(255,255,255,.08)" }} />
                  <Bar dataKey="avgPercent" name="Đúng trung bình (%)" fill="#7FE3FF" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="adm-table mt-4" tabIndex={0} role="region" aria-label="Bài nhiều bạn làm sai">
              <table>
                <thead><tr><th>Bài</th><th>Lớp</th><th>Số lượt</th><th>Đúng</th><th>Thấp nhất</th></tr></thead>
                <tbody>
                  {(allUnits ? bundle.units : bundle.units.slice(0, 8)).map((u) => (
                    <tr key={u.key}>
                      <td><b>{u.unit}</b></td><td>{u.grade}</td><td>{u.attempts}</td><td><Percent value={u.avgPercent} /></td>
                      <td className="dim">{u.worst ? `${u.worst.percent}%, ngày ${shortDate(u.worst.date)}` : "–"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!allUnits && bundle.units.length > 8 && <button type="button" className="ghost mt-4" onClick={() => setAllUnits(true)}>Xem hết {bundle.units.length} bài</button>}
          </section>
        )}

        <section>
          <h2>Học sinh<small>{bundle.totalStudents} tài khoản</small></h2>
          <input type="search" className="adm-search mt-3" aria-label="Tìm học sinh" placeholder="Tìm theo tên hoặc lớp…" value={filter} onChange={(e) => setFilter(e.target.value)} />
          <div className="adm-table mt-2" tabIndex={0} role="region" aria-label="Học sinh luyện bài trong sách">
            <table>
              <thead><tr><th>Tên</th><th>Lớp</th><th>Lượt</th><th>Đúng</th><th>Điểm thưởng</th><th>Gần nhất</th><th><span className="sr-only">Chi tiết</span></th></tr></thead>
              <tbody>
                {(allStudents || filter ? filteredStudents : filteredStudents.slice(0, 20)).map((s) => (
                  <Fragment key={s.uid}>
                    <tr>
                      <td><b>{s.displayName}</b></td><td>{s.grade ?? "–"}</td><td>{s.attempts}</td><td>{s.attempts > 0 ? <Percent value={s.avgPercent} /> : "–"}</td><td>{s.totalXp}</td>
                      <td className="dim">{s.lastActive ? shortDate(s.lastActive) : "chưa thấy"}</td>
                      <td>{s.attempts > 0 && <button type="button" className="ghost adm-btn" aria-expanded={selectedUid === s.uid} onClick={() => setSelectedUid(selectedUid === s.uid ? null : s.uid)}>{selectedUid === s.uid ? "Đóng" : "Chi tiết"}</button>}</td>
                    </tr>
                    {selectedStudent && selectedUid === s.uid && (
                      <tr><td colSpan={7}>
                        <ul className="dim">{selectedAttempts.map((a, i) => <li key={i} style={{ padding: "4px 0" }}>{shortDate(a.date)} · lớp {a.entryGrade} · {a.unit} · {a.score}/{a.total} · <Percent value={a.percent} /></li>)}</ul>
                      </td></tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
          {!allStudents && !filter && filteredStudents.length > 20 && <button type="button" className="ghost mt-4" onClick={() => setAllStudents(true)}>Xem hết {filteredStudents.length} bạn</button>}
          {filteredStudents.length === 0 && <p className="nx-lead">Không có học sinh nào khớp.</p>}
        </section>
      </div>
    </>
  );
}

const TICK = { fill: "#BCC5F4", fontSize: 14 };
const AXIS = "rgba(255,255,255,.3)";
const TIP = { backgroundColor: "#171F78", borderColor: "rgba(255,255,255,.3)", borderRadius: 14, color: "#fff" };
const shortDate = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;

function Percent({ value }: { value: number }) {
  return <span className={value < 50 ? "st-no" : value < 70 ? "st-me" : "st-ok"}>{value}%</span>;
}
