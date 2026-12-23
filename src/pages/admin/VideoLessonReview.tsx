import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ChevronLeft, Trash2 } from "lucide-react";
import { TeacherBar } from "@/components/admin/teacherUi";
import { useToast } from "@/hooks/use-toast";
import {
  getVideoLesson,
  saveVideoLessonReview,
  type VideoLesson,
  type VideoLessonLine,
  type VideoLessonRhythmBoundary,
  type VideoLessonRhythmChunk,
} from "@/lib/videoLessons";
import { saveProblem, within } from "@/lib/within";

export default function VideoLessonReviewPage() {
  const { lessonId } = useParams<{ lessonId: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [lesson, setLesson] = useState<VideoLesson | null>(null);
  const [lines, setLines] = useState<VideoLessonLine[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedLines, setSavedLines] = useState(lines);
  const dirty = lines !== savedLines;

  useEffect(() => {
    if (!lessonId) return;
    setLoading(true);
    getVideoLesson(lessonId)
      .then((row) => {
        setLesson(row);
        const loaded = row?.lines.map(cloneLine) ?? [];
        setLines(loaded);
        setSavedLines(loaded);
      })
      .catch((error) => {
        toast({
          variant: "destructive",
          title: "Không tải được bài video",
          description: (error as Error).message,
        });
      })
      .finally(() => setLoading(false));
  }, [lessonId, toast]);

  const stats = useMemo(() => {
    const boundaries = lines.flatMap((line) =>
      (line.rhythmChunks ?? []).map((chunk) => chunk.boundaryAfter).filter(Boolean) as VideoLessonRhythmBoundary[],
    );
    return {
      lines: lines.length,
      chunks: lines.reduce((sum, line) => sum + (line.rhythmChunks?.length ?? 0), 0),
      boundaries: boundaries.length,
      lowConfidence: boundaries.filter((boundary) => boundary.confidence < 0.5).length,
      major: boundaries.filter((boundary) => boundary.type === "major").length,
    };
  }, [lines]);

  const updateLine = (lineIndex: number, updater: (line: VideoLessonLine) => VideoLessonLine) => {
    setLines((current) => current.map((line, index) => (index === lineIndex ? updater(cloneLine(line)) : line)));
  };

  const toggleBoundary = (lineIndex: number, chunkIndex: number) => {
    updateLine(lineIndex, (line) => {
      const chunks = line.rhythmChunks?.map(cloneChunk) ?? [];
      const current = chunks[chunkIndex];
      const next = chunks[chunkIndex + 1];
      if (!current || !next) return line;

      const boundary = current.boundaryAfter ?? createBoundary(current, next);
      current.boundaryAfter = {
        ...boundary,
        type: boundary.type === "major" ? "minor" : "major",
        confidence: Math.max(boundary.confidence ?? 0, 0.95),
      };
      return { ...line, rhythmChunks: chunks };
    });
  };

  const removeBoundary = (lineIndex: number, chunkIndex: number) => {
    updateLine(lineIndex, (line) => {
      const chunks = line.rhythmChunks?.map(cloneChunk) ?? [];
      const current = chunks[chunkIndex];
      const next = chunks[chunkIndex + 1];
      if (!current || !next) return line;

      const merged: VideoLessonRhythmChunk = {
        text: normalizeText(`${current.text} ${next.text}`),
        start: current.start,
        end: next.end,
        boundaryAfter: next.boundaryAfter,
      };
      chunks.splice(chunkIndex, 2, merged);
      return { ...line, rhythmChunks: chunks.length > 1 ? chunks : undefined };
    });
  };

  const save = async () => {
    if (!lessonId || !lesson) return;
    setSaving(true);
    try {
      await within(saveVideoLessonReview({
        lessonId,
        lines,
        rhythmSource: lesson.rhythmSource,
      }).then(() => setSavedLines(lines)));
      toast({
        title: "Đã lưu",
        description: `${lines.length} câu đã được cập nhật.`,
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Chưa lưu được",
        description: saveProblem(error),
      });
    } finally {
      setSaving(false);
    }
  };

  const bar = <TeacherBar heading={false} title={<button type="button" className="nx-back" onClick={() => navigate("/admin/video-lessons")}><ChevronLeft aria-hidden />Video bài học</button>} />;
  if (loading) return <>{bar}<p className="nx-lead" role="status">Đang tải bài video…</p></>;
  if (!lesson) return <>{bar}<p className="t-say">Không tìm thấy bài video.</p></>;

  return (
    <>
      {bar}
      <h1 className="t-name">{lesson.title}</h1>
      <p className="nx-lead">
        {stats.lines} câu · {stats.boundaries} chỗ ngắt ({stats.major} ngắt dài){stats.lowConfidence > 0 ? ` · ${stats.lowConfidence} chỗ máy chưa chắc, viền đỏ` : ""}
      </p>
      <p className="nx-lead">Bấm «/» để đổi thành ngắt dài «//», bấm thùng rác để nối liền hai cụm.</p>

      <div className="mt-4">
        {lines.map((line, lineIndex) => (
          <section key={line.id} className="adm-q1" aria-label={`Câu ${lineIndex + 1}`}>
            <div className="adm-q1__h"><strong>Câu {lineIndex + 1}</strong><span className="dim">{formatTime(line.start)} – {formatTime(line.end)}</span></div>
            <p>
              {(line.rhythmChunks && line.rhythmChunks.length > 1 ? line.rhythmChunks : [{ text: line.text, start: line.start, end: line.end } as VideoLessonRhythmChunk]).map(
                (chunk, chunkIndex, chunks) => (
                  <span key={`${line.id}-${chunkIndex}`}>
                    <span className="adm-chunk">{chunk.text}</span>
                    {chunkIndex < chunks.length - 1 && (
                      <>
                        <button
                          type="button"
                          className={`adm-cut ${chunk.boundaryAfter?.type === "major" ? "long" : ""} ${chunk.boundaryAfter && chunk.boundaryAfter.confidence < 0.5 ? "unsure" : ""}`}
                          onClick={() => toggleBoundary(lineIndex, chunkIndex)}
                          aria-label={chunk.boundaryAfter?.type === "major" ? "Đang ngắt dài, bấm để ngắt ngắn" : "Đang ngắt ngắn, bấm để ngắt dài"}
                          title={boundaryTitle(chunk.boundaryAfter)}
                        >
                          {chunk.boundaryAfter?.type === "major" ? "//" : "/"}
                        </button>
                        <button type="button" className="adm-cut" onClick={() => removeBoundary(lineIndex, chunkIndex)} aria-label="Xóa chỗ ngắt này" title="Xóa chỗ ngắt này">
                          <Trash2 aria-hidden />
                        </button>
                      </>
                    )}
                  </span>
                ),
              )}
            </p>
          </section>
        ))}
      </div>

      <div className="adm-save">
        <button type="button" className="go" onClick={save} disabled={saving || !dirty}>
          {saving ? "Đang lưu…" : dirty ? "Lưu thay đổi" : "Đã lưu"}
        </button>
      </div>
    </>
  );
}

function cloneLine(line: VideoLessonLine): VideoLessonLine {
  return {
    ...line,
    rhythmChunks: line.rhythmChunks?.map(cloneChunk),
  };
}

function cloneChunk(chunk: VideoLessonRhythmChunk): VideoLessonRhythmChunk {
  return {
    ...chunk,
    boundaryAfter: chunk.boundaryAfter
      ? {
          ...chunk.boundaryAfter,
          sources: [...chunk.boundaryAfter.sources],
        }
      : undefined,
  };
}

function createBoundary(current: VideoLessonRhythmChunk, next: VideoLessonRhythmChunk): VideoLessonRhythmBoundary {
  return {
    type: "minor",
    pauseMs: Math.max(0, Math.round((next.start - current.end) * 1000)),
    confidence: 0.95,
    sources: ["syntax"],
  };
}

function boundaryTitle(boundary?: VideoLessonRhythmBoundary): string {
  if (!boundary) return "Chưa có số liệu";
  return `${boundary.type === "major" ? "Ngắt dài" : "Ngắt ngắn"} · nghỉ ${(boundary.pauseMs / 1000).toLocaleString("vi-VN", { maximumFractionDigits: 2 })} giây · máy chắc ${Math.round(boundary.confidence * 100)}%`;
}

function formatTime(value: number): string {
  const safe = Math.max(0, Number(value) || 0);
  const minutes = Math.floor(safe / 60);
  const seconds = safe - minutes * 60;
  return `${String(minutes).padStart(2, "0")}:${seconds.toFixed(2).padStart(5, "0")}`;
}

function normalizeText(text: string): string {
  return text.replace(/\s+/g, " ").replace(/\s+([,.;:!?])/g, "$1").trim();
}
