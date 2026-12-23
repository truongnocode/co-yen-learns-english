import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, PlayCircle } from "lucide-react";
import PageShell from "@/components/PageShell";
import PageBack from "@/components/PageBack";
import { useAuth } from "@/contexts/AuthContext";
import {
  getVideoLessonProgress,
  listVideoLessons,
  type VideoLesson,
  type VideoLessonProgress,
} from "@/lib/videoLessons";
import { Bear, Waiting } from "@/noel/ui";
import "./learn.css";

const Thumb = ({ videoId }: { videoId: string }) => (
  <span className="lp-thumb"><img src={`https://img.youtube.com/vi/${videoId}/mqdefault.jpg`} alt="" loading="lazy" /><PlayCircle aria-hidden /></span>
);
const Ring = ({ pct }: { pct: number }) => <span className="pring" style={{ "--p": pct } as CSSProperties}>{pct}%</span>;

const VideoLessonsPage = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, loading: authLoading, profile } = useAuth();
  const [lessons, setLessons] = useState<VideoLesson[]>([]);
  const [progressMap, setProgressMap] = useState<Record<string, VideoLessonProgress>>({});
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    (async () => {
      const rows = await listVideoLessons();
      if (cancelled) return;
      setLessons(rows);
      if (user) {
        const pairs = await Promise.all(
          rows.map(async (lesson) => [lesson.id, await getVideoLessonProgress(user.uid, lesson.id)] as const),
        ).catch(() => []); // Vẫn mở được bài, chỉ thiếu vòng tiến độ.
        if (!cancelled) setProgressMap(Object.fromEntries(pairs));
      } else {
        setProgressMap({});
      }
      setLoading(false);
    })().catch(() => { if (!cancelled) { setFailed(true); setLoading(false); } });
    return () => {
      cancelled = true;
    };
  }, [user, authLoading]);

  const visibleLessons = useMemo(() => {
    if (!profile?.grade) return lessons;
    const exact = lessons.filter((lesson) => !lesson.grade || lesson.grade === profile.grade);
    return exact.length > 0 ? exact : lessons;
  }, [lessons, profile?.grade]);

  // Group by series (lesson.topic) and order by episode number from the title, so
  // each playlist shows its episodes 1, 2, 3 ... in order instead of newest-first.
  const groups = useMemo(() => {
    const episodeOf = (title: string) => {
      const m = String(title).match(/\b(\d+)\b/);
      return m ? Number(m[1]) : Number.POSITIVE_INFINITY;
    };
    const bySeries = new Map<string, VideoLesson[]>();
    for (const lesson of visibleLessons) {
      const key = (lesson.topic || "").trim() || "Khác";
      if (!bySeries.has(key)) bySeries.set(key, []);
      bySeries.get(key)!.push(lesson);
    }
    return [...bySeries.entries()]
      .map(([series, items]) => ({
        series,
        items: [...items].sort((a, b) => episodeOf(a.title) - episodeOf(b.title) || a.title.localeCompare(b.title)),
      }))
      .sort((a, b) => a.series.localeCompare(b.series, "vi"));
  }, [visibleLessons]);

  // Two-level view: pick a topic first, then see its lessons. Driven by ?topic=
  // so the browser back button and shared links work.
  const selectedTopic = searchParams.get("topic");
  const selectedGroup = useMemo(
    () => (selectedTopic ? groups.find((group) => group.series === selectedTopic) ?? null : null),
    [groups, selectedTopic],
  );

  const lessonStats = (lesson: VideoLesson) => {
    const total = lesson.lines?.length ?? 0;
    const done = progressMap[lesson.id]?.completedLineIds?.length ?? 0;
    return { total, done, pct: total ? Math.round((done / total) * 100) : 0 };
  };

  const openTopic = (series: string) => setSearchParams({ topic: series });
  const clearTopic = () => setSearchParams({});

  return (
    <PageShell>
      <main className="nx-wrap">
        {selectedGroup
          ? <button type="button" className="nx-back" onClick={clearTopic}><ChevronLeft aria-hidden /> Tất cả chủ đề</button>
          : <PageBack />}
        <h1 className="nx-title">{selectedGroup ? selectedGroup.series : "Học bằng video"}</h1>
        {!loading && visibleLessons.length > 0 && (
          <p className="nx-lead">{selectedGroup ? `${selectedGroup.items.length} tập. Nghe từng câu rồi đọc thuộc.` : "Nghe từng câu, nhại theo rồi đọc thuộc."}</p>
        )}

        {loading ? (
          <Waiting />
        ) : visibleLessons.length === 0 ? (
          <div className="lp-lost" style={{ minHeight: "50vh" }}>
            <Bear />
            <h1>{failed ? "Chưa tải được bài video" : "Chưa có bài video"}</h1>
            <p>{failed ? "Em kiểm tra mạng rồi mở lại trang nhé." : "Cô Yến sẽ thêm bài sớm thôi."}</p>
          </div>
        ) : selectedGroup ? (
          // ─── Topic detail: the lessons inside the chosen topic ───
          <div className="rowlist lp-vrows mt-6">
            {selectedGroup.items.map((lesson) => {
              const { total, done, pct } = lessonStats(lesson);
              return (
                <button key={lesson.id} type="button" onClick={() => navigate(`/video-lessons/${lesson.id}`)}>
                  <Thumb videoId={lesson.videoId} />
                  <span className="grow"><b>{lesson.title}</b><small>Thuộc {done}/{total} câu{lesson.grade ? ` · Lớp ${lesson.grade}` : ""}</small></span>
                  <Ring pct={pct} />
                </button>
              );
            })}
          </div>
        ) : (
          // ─── Topic overview: one row per topic ───
          <div className="rowlist lp-vrows mt-6">
            {groups.map((group) => {
              const cover = group.items[0];
              const totals = group.items.reduce(
                (acc, lesson) => {
                  const { total, done } = lessonStats(lesson);
                  return { total: acc.total + total, done: acc.done + done };
                },
                { total: 0, done: 0 },
              );
              const pct = totals.total ? Math.round((totals.done / totals.total) * 100) : 0;
              return (
                <button key={group.series} type="button" onClick={() => openTopic(group.series)}>
                  {cover && <Thumb videoId={cover.videoId} />}
                  <span className="grow"><b>{group.series}</b><small>{group.items.length} tập · thuộc {pct}%</small></span>
                  <ChevronRight className="ico" aria-hidden />
                </button>
              );
            })}
          </div>
        )}
      </main>
    </PageShell>
  );
};

export default VideoLessonsPage;
