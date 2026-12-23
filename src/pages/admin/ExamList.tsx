/**
 * Đề cô đã thêm từ file, lưu ở Firestore (`exams/{grade}/tests/{examId}`).
 * Chỉ xem. Muốn sửa thì tải file lên lại ở trang «Thêm đề».
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { collection, getDocsFromServer } from "firebase/firestore";
import { SUPPORTED_GRADES } from "@/data/types";
import { db } from "@/lib/firebase";
import { TeacherBar } from "@/components/admin/teacherUi";
import { useToast } from "@/hooks/use-toast";

interface ExamRow {
  path: string;
  id: string;
  title: string;
  grade: number;
  updatedAt: Date | null;
  partACount: number;
}

export default function ExamListPage() {
  const { toast } = useToast();
  const [rows, setRows] = useState<ExamRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      // One grade at a time: firestore.rules opens `exams/{grade}/tests`, not a collection group.
      // FromServer: offline, getDocs would answer with empty lists instead of an error.
      const snaps = await Promise.all(SUPPORTED_GRADES.map((grade) => getDocsFromServer(collection(db, `exams/grade${grade}/tests`))));
      const parsed: ExamRow[] = snaps.flatMap((snap) => snap.docs).map((d) => {
        const data = d.data() as {
          title?: string;
          grade?: number;
          updatedAt?: { toDate?: () => Date } | Date;
          partA?: { questions?: unknown[] };
        };
        const ua = data.updatedAt;
        const date =
          ua && typeof ua === "object" && "toDate" in ua && typeof ua.toDate === "function"
            ? ua.toDate()
            : ua instanceof Date
              ? ua
              : null;
        return {
          path: d.ref.path,
          id: d.id,
          title: data.title ?? "(chưa có tên)",
          grade: data.grade ?? 0,
          updatedAt: date,
          partACount: data.partA?.questions?.length ?? 0,
        };
      });
      setRows(parsed.sort((a, b) => (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0)));
    } catch {
      setFailed(true);
      toast({ variant: "destructive", title: "Không tải được danh sách", description: "Kiểm tra mạng rồi mở lại trang nhé." });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    if (!filter) return rows;
    const q = filter.toLowerCase();
    return rows.filter((r) => r.title.toLowerCase().includes(q) || r.id.toLowerCase().includes(q) || String(r.grade).includes(q));
  }, [rows, filter]);

  return (
    <>
      <TeacherBar title="Đề đã thêm" sub={loading || failed ? undefined : `${rows.length} đề`}>
        <button type="button" className="ghost adm-btn" onClick={() => void load()} disabled={loading}>
          Tải lại
        </button>
      </TeacherBar>
      {loading ? (
        <p className="nx-lead" role="status">Đang tải…</p>
      ) : failed ? (
        <p className="t-say">Chưa tải được danh sách đề.</p>
      ) : rows.length === 0 ? (
        <>
          <p className="t-say">Cô chưa thêm đề nào từ file.</p>
          <Link className="go mt-6" to="/admin/import">Thêm đề</Link>
        </>
      ) : (
        <>
          <input type="search" aria-label="Tìm đề" className="adm-search" placeholder="Tìm theo tên hoặc lớp…" value={filter} onChange={(e) => setFilter(e.target.value)} />
          <div className="rowlist mt-4">
            {filtered.map((r) => (
              <div key={r.path}>
                <span className="grow">
                  <b>{r.title}</b>
                  <small>
                    {r.grade ? `Khối ${r.grade}` : "Chưa ghi lớp"} · {r.partACount} câu trắc nghiệm{r.updatedAt ? ` · cập nhật ${r.updatedAt.toLocaleDateString("vi-VN")}` : ""}
                  </small>
                </span>
              </div>
            ))}
          </div>
          {filtered.length === 0 && <p className="nx-lead">Không có đề nào khớp.</p>}
        </>
      )}
    </>
  );
}
