import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, Upload } from "lucide-react";
import { TeacherBar } from "@/components/admin/teacherUi";
import { useToast } from "@/hooks/use-toast";
import { importVideoLesson, listVideoLessons, type VideoLesson } from "@/lib/videoLessons";
import { NoAnswerError, saveProblem, within } from "@/lib/within";

function sourceLabel(source: VideoLesson["source"]) {
  if (source === "caption") return "Phụ đề chuẩn";
  if (source === "auto_caption") return "Phụ đề tự động";
  return "Máy nghe và chép";
}

export default function VideoLessonsAdminPage() {
  const { toast } = useToast();
  const [lessons, setLessons] = useState<VideoLesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [lastCreatedId, setLastCreatedId] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  const refresh = async () => {
    setLoading(true);
    try {
      setLessons(await listVideoLessons());
    } catch {
      toast({
        variant: "destructive",
        title: "Không tải được bài video",
        description: "Kiểm tra mạng rồi mở lại trang nhé.",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    setImporting(true);
    setLastCreatedId(null);
    try {
      const parsed = JSON.parse(await file.text());
      // Chấp nhận 1 bài (object) HOẶC nhiều bài (mảng) — nhập cả playlist trong 1 lần.
      const lessons: Array<{ videoId?: string; title?: string; lines?: unknown[] }> = Array.isArray(parsed) ? parsed : [parsed];
      let okCount = 0;
      let lastId: string | null = null;
      const errors: string[] = [];
      let offline = false;
      for (const lesson of lessons) {
        try {
          lastId = await within(importVideoLesson(lesson as Parameters<typeof importVideoLesson>[0]));
          okCount++;
        } catch (e) {
          errors.push(`${lesson?.videoId ?? lesson?.title ?? "?"}: ${saveProblem(e)}`);
          offline = e instanceof NoAnswerError;
          if (offline) break; // các bài sau cũng sẽ phải chờ
        }
      }
      setLastCreatedId(lastId);
      if (okCount > 0) {
        if (!offline) await refresh(); // mất mạng thì danh sách tải về thiếu bài
        toast({
          title: `Đã nhập ${okCount}/${lessons.length} bài học`,
          description: errors.length ? `Lỗi ${errors.length} bài: ${errors.slice(0, 2).join("; ")}` : "Tất cả bài đã sẵn sàng cho học sinh.",
          variant: errors.length ? "destructive" : undefined,
        });
      } else {
        toast({ variant: "destructive", title: "Chưa nhập được bài nào", description: errors.slice(0, 3).join("; ") });
      }
    } catch (e) {
      toast({
        variant: "destructive",
        title: "Chưa đọc được file",
        description: (e as Error).message,
      });
    } finally {
      setImporting(false);
      if (importInputRef.current) importInputRef.current.value = "";
    }
  };

  return (
    <>
      <TeacherBar title="Video bài học" sub={loading ? undefined : `${lessons.length} bài`}>
        <button type="button" className="ghost adm-btn" onClick={refresh} disabled={loading}>Tải lại</button>
      </TeacherBar>
      <div className="adm-page">
        <div>
          <input ref={importInputRef} type="file" accept="application/json,.json" className="hidden" aria-label="File bài video" onChange={(e) => handleImportFile(e.target.files?.[0])} />
          <button type="button" className="go" disabled={importing} onClick={() => importInputRef.current?.click()}>
            {importing ? <Loader2 className="animate-spin" aria-hidden /> : <Upload aria-hidden />}
            {importing ? "Đang thêm…" : "Thêm bài từ file"}
          </button>
          <details className="adm-ctx">
            <summary>File lấy ở đâu?</summary>
            <p>
              File nhịp đọc (.json) của video YouTube, tạo bằng lệnh <span className="font-mono">node scripts/rhythm-from-captions.mjs &lt;url&gt; --grade N --out bai.json</span>. Một file chứa được một bài hoặc nhiều bài. Bài trùng video thì bản mới thay bản cũ.
            </p>
          </details>
          {lastCreatedId && <p className="st-ok" role="status">Bài đã sẵn sàng cho các bạn học.</p>}
        </div>

        {loading ? (
          <p className="nx-lead" role="status">Đang tải…</p>
        ) : lessons.length === 0 ? (
          <p className="nx-lead">Chưa có bài video nào.</p>
        ) : (
          <div className="rowlist">
            {lessons.map((lesson) => (
              <div key={lesson.id} className="adm-video">
                <span className="grow">
                  <b>{lesson.title}</b>
                  <small>
                    {lesson.lines?.length ?? 0} câu · {lesson.grade ? `Lớp ${lesson.grade}` : "Chưa gắn lớp"}
                    {lesson.topic ? ` · ${lesson.topic}` : ""} · {sourceLabel(lesson.source)}
                  </small>
                </span>
                <Link className="ghost adm-btn" to={`/admin/video-lessons/${lesson.id}`}>Sửa nhịp đọc</Link>
                <a className="txt adm-see" href={`/video-lessons/${lesson.id}`} target="_blank" rel="noreferrer">Xem bài</a>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
