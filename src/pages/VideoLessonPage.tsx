import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  EyeOff,
  Gauge,
  Play,
  Repeat,
  Square,
} from "lucide-react";
import YouTubeSegmentPlayer, { type YouTubeSegmentPlayerHandle } from "@/components/YouTubeSegmentPlayer";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import {
  getVideoLesson,
  getVideoLessonProgress,
  saveVideoLessonProgress,
  type VideoLesson,
  type VideoLessonLine,
  type VideoLessonRhythmChunk,
  type VideoLessonProgress,
} from "@/lib/videoLessons";
import { saveProblem, within } from "@/lib/within";
import { Sheet } from "@/noel/ui";
import { LearnPage, LoadingPage, LostPage } from "./learnParts";

const hideLabels = ["Hiện đủ chữ", "Che vài từ", "Gợi ý chữ đầu", "Ẩn hết"];
const playbackRates = [1, 0.75, 0.5] as const;

type DisplayRhythmChunk = VideoLessonRhythmChunk & {
  reliable: boolean;
};

function defaultVideoProgress(lessonId: string): VideoLessonProgress {
  return {
    lessonId,
    completedLineIds: [],
    difficultLineIds: [],
    currentLineIndex: 0,
    hideLevelByLine: {},
  };
}

const VideoLessonPage = () => {
  const { lessonId } = useParams<{ lessonId: string }>();
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const playerRef = useRef<YouTubeSegmentPlayerHandle | null>(null);
  const lineButtonRefs = useRef(new Map<string, HTMLButtonElement>());
  const blockTimerRefs = useRef<ReturnType<typeof setTimeout>[]>([]);
  const lineStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [lesson, setLesson] = useState<VideoLesson | null>(null);
  const [progress, setProgress] = useState<VideoLessonProgress | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [looping, setLooping] = useState(false);
  const [linePlaying, setLinePlaying] = useState(false);
  const [playbackRateIndex, setPlaybackRateIndex] = useState(0);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    if (!lessonId) {
      setLoading(false);
      return;
    }
    if (authLoading) return;
    (async () => {
      const row = await getVideoLesson(lessonId);
      if (!row) {
        setLoading(false);
        return;
      }
      const saved = user ? await getVideoLessonProgress(user.uid, lessonId) : defaultVideoProgress(lessonId);
      const safeIndex = Math.min(saved.currentLineIndex ?? 0, Math.max(row.lines.length - 1, 0));
      setLesson(row);
      setProgress(saved);
      setCurrentIndex(safeIndex);
      setLoading(false);
    })().catch(() => {
      toast({
        variant: "destructive",
        title: "Không tải được bài học",
        description: "Em kiểm tra mạng rồi mở lại bài nhé.",
      });
      setLoading(false);
    });
  }, [authLoading, user, lessonId, toast]);

  const lines = useMemo(() => lesson?.lines ?? [], [lesson?.lines]);
  const currentLine = lines[currentIndex];
  const completed = useMemo(() => new Set(progress?.completedLineIds ?? []), [progress?.completedLineIds]);
  const completedCount = completed.size;
  const percent = lines.length ? Math.round((completedCount / lines.length) * 100) : 0;
  const hideLevel = currentLine ? progress?.hideLevelByLine?.[currentLine.id] ?? 0 : 0;
  const playbackRate = playbackRates[playbackRateIndex];
  const playbackRateLabel = `${playbackRate}x`;
  const hasTrustedRhythm = isTrustedRhythmSource(lesson?.rhythmSource);
  const hasStoredRhythm = useMemo(() => lines.some(hasUsableStoredRhythm), [lines]);
  const canUseStoredRhythm = hasTrustedRhythm || hasStoredRhythm;
  const currentRhythmChunks = useMemo(() => getRhythmChunks(currentLine, canUseStoredRhythm), [currentLine, canUseStoredRhythm]);
  const lineRhythmChunks = useMemo(
    () => lines.map((line) => getRhythmChunks(line, canUseStoredRhythm)),
    [lines, canUseStoredRhythm],
  );
  const dialogueTextClass = getDialogueTextClass(currentLine?.text ?? "");

  const blockStart = Math.floor(currentIndex / 5) * 5;
  const blockLines = lines.slice(blockStart, blockStart + 5);

  const clearBlockTimers = useCallback(() => {
    blockTimerRefs.current.forEach((timer) => clearTimeout(timer));
    blockTimerRefs.current = [];
  }, []);

  const clearLineStopTimer = useCallback(() => {
    if (lineStopTimerRef.current) clearTimeout(lineStopTimerRef.current);
    lineStopTimerRef.current = null;
  }, []);

  const stopPlayback = useCallback(() => {
    clearBlockTimers();
    clearLineStopTimer();
    setLinePlaying(false);
    setLooping(false);
    playerRef.current?.stop();
  }, [clearBlockTimers, clearLineStopTimer]);

  const scrollLineIntoView = useCallback(
    (index: number) => {
      const line = lines[index];
      if (!line) return;
      // On mobile the line list sits in normal page flow, so scrollIntoView would
      // yank the whole page down (away from the video + controls). Only auto-follow
      // inside the desktop sidebar, which has its own internal scroll container.
      if (typeof window !== "undefined" && !window.matchMedia("(min-width: 1000px)").matches) return;
      window.requestAnimationFrame(() => {
        lineButtonRefs.current.get(line.id)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      });
    },
    [lines],
  );

  useEffect(() => {
    scrollLineIntoView(currentIndex);
  }, [currentIndex, scrollLineIntoView]);

  useEffect(
    () => () => {
      clearBlockTimers();
      clearLineStopTimer();
    },
    [clearBlockTimers, clearLineStopTimer],
  );

  const commitProgress = useCallback(
    async (next: VideoLessonProgress) => {
      setProgress(next);
      if (!user || !lessonId) return;
      try {
        await within(saveVideoLessonProgress(user.uid, lessonId, next));
      } catch (e) {
        toast({
          variant: "destructive",
          title: "Chưa lưu được tiến độ",
          description: saveProblem(e),
        });
      }
    },
    [lessonId, toast, user],
  );

  const updateCurrentIndex = async (index: number) => {
    if (!progress || lines.length === 0) return;
    const safe = Math.max(0, Math.min(index, lines.length - 1));
    clearBlockTimers();
    clearLineStopTimer();
    setLinePlaying(false);
    setLooping(false);
    playerRef.current?.stop();
    setCurrentIndex(safe);
    scrollLineIntoView(safe);
    await commitProgress({ ...progress, currentLineIndex: safe });
  };

  const playLine = (rate = 1, loop = false) => {
    if (!currentLine) return;
    clearBlockTimers();
    clearLineStopTimer();
    setLinePlaying(!loop);
    setLooping(loop);
    scrollLineIntoView(currentIndex);
    playerRef.current?.playSegment(currentLine, rate, loop);
    if (!loop) {
      const durationMs = ((currentLine.end - currentLine.start) / Math.max(rate, 0.25)) * 1000 + 650;
      lineStopTimerRef.current = setTimeout(() => setLinePlaying(false), durationMs);
    }
  };

  const playBlock = () => {
    if (blockLines.length === 0) return;
    clearBlockTimers();
    clearLineStopTimer();
    setLinePlaying(false);
    setLooping(false);
    setCurrentIndex(blockStart);
    scrollLineIntoView(blockStart);
    playerRef.current?.playSegment(
      {
        start: blockLines[0].start,
        end: blockLines[blockLines.length - 1].end,
      },
      playbackRate,
      false,
    );
    blockLines.forEach((line, i) => {
      const index = blockStart + i;
      const delay = Math.max(0, ((line.start - blockLines[0].start) / playbackRate) * 1000);
      const timer = setTimeout(() => {
        setCurrentIndex(index);
        scrollLineIntoView(index);
      }, delay);
      blockTimerRefs.current.push(timer);
    });
  };

  const cyclePlaybackRate = () => {
    const nextIndex = (playbackRateIndex + 1) % playbackRates.length;
    const nextRate = playbackRates[nextIndex];
    setPlaybackRateIndex(nextIndex);
    if (looping && currentLine) {
      clearBlockTimers();
      scrollLineIntoView(currentIndex);
      playerRef.current?.playSegment(currentLine, nextRate, true);
    }
  };

  const increaseHideLevel = async () => {
    if (!progress || !currentLine) return;
    const nextLevel = Math.min(3, hideLevel + 1);
    await commitProgress({
      ...progress,
      hideLevelByLine: { ...progress.hideLevelByLine, [currentLine.id]: nextLevel },
    });
  };

  const resetHideLevel = async () => {
    if (!progress || !currentLine) return;
    await commitProgress({
      ...progress,
      hideLevelByLine: { ...progress.hideLevelByLine, [currentLine.id]: 0 },
    });
  };

  const markLearned = () => {
    if (!progress || !currentLine) return;
    clearBlockTimers();
    clearLineStopTimer();
    setLinePlaying(false);
    const nextCompleted = Array.from(new Set([...progress.completedLineIds, currentLine.id]));
    const nextIndex = Math.min(currentIndex + 1, Math.max(lines.length - 1, 0));
    // Saved in the background: the next line must not wait for the connection.
    void commitProgress({
      ...progress,
      completedLineIds: nextCompleted,
      currentLineIndex: nextIndex,
      hideLevelByLine: { ...progress.hideLevelByLine, [currentLine.id]: 3 },
    });
    setLooping(false);
    playerRef.current?.stop();
    setCurrentIndex(nextIndex);
  };

  if (loading || (!user && authLoading)) return <LoadingPage />;
  if (!lesson || !currentLine) return <LostPage title="Không tìm thấy bài video" />;

  return (
    <LearnPage
      wide
      title={lesson.title}
      sub={`Câu ${currentIndex + 1}/${lines.length} · ${hideLabels[hideLevel]} · thuộc ${percent}%`}
      right={<button type="button" className="round" onClick={() => setHelpOpen(true)} aria-label="Cách học"><CircleHelp className="h-5 w-5" aria-hidden /></button>}
    >
      <div className="lp-v">
        <div className="lp-v__l">
          <div className="lp-ytw"><YouTubeSegmentPlayer ref={playerRef} videoId={lesson.videoId} /></div>

          <div className="lp-line2">
            <p className={dialogueTextClass}>
              {currentRhythmChunks.map((chunk, index) => (
                <span key={`${chunk.start}-${chunk.text}-${index}`}>
                  {maskText(chunk.text, hideLevel)}
                  {index < currentRhythmChunks.length - 1 && <em>{boundaryMark(chunk)}</em>}
                </span>
              ))}
            </p>
          </div>

          <div className="lp-play">
            <button type="button" className="round" onClick={() => updateCurrentIndex(currentIndex - 1)} disabled={currentIndex === 0} aria-label="Câu trước"><ChevronLeft aria-hidden /></button>
            <button type="button" className={`go ${linePlaying ? "stop" : ""}`} onClick={linePlaying ? stopPlayback : () => playLine(playbackRate, false)}>
              {linePlaying ? <Square aria-hidden /> : <Play aria-hidden />}{linePlaying ? "Dừng" : "Nghe"}
            </button>
            <button type="button" className="round" onClick={() => updateCurrentIndex(currentIndex + 1)} disabled={currentIndex >= lines.length - 1} aria-label="Câu sau"><ChevronRight aria-hidden /></button>
          </div>

          <div className="lp-tools">
            <button type="button" className="ghost" onClick={cyclePlaybackRate}><Gauge aria-hidden />Tốc độ {playbackRateLabel}</button>
            <button type="button" className={`ghost ${looping ? "on" : ""}`} aria-pressed={looping}
              onClick={() => {
                if (looping) {
                  setLooping(false);
                  playerRef.current?.stop();
                } else {
                  playLine(playbackRate, true);
                }
              }}>
              {looping ? <Square aria-hidden /> : <Repeat aria-hidden />}{looping ? "Dừng lặp" : "Lặp câu"}
            </button>
            <button type="button" className="ghost" onClick={hideLevel >= 3 ? resetHideLevel : increaseHideLevel}><EyeOff aria-hidden />{hideLevel >= 3 ? "Hiện lại" : "Che chữ"}</button>
            <button type="button" className="ghost good" onClick={markLearned}><Check aria-hidden />Đã thuộc</button>
          </div>
        </div>

        <aside className="lp-v__r">
          <div className="lp-vhead">
            <div><h2>Cả bài</h2><small>{completedCount}/{lines.length} câu đã thuộc</small></div>
            <button type="button" className="ghost" onClick={playBlock}><Play aria-hidden />Phát đoạn</button>
          </div>
          <div className="rowlist lp-lines">
            {lines.map((line, index) => {
              const active = index === currentIndex;
              const done = completed.has(line.id);
              const chunks = lineRhythmChunks[index];
              const showMarks = chunks.length > 1 && chunks.some((chunk) => chunk.reliable);
              return (
                <button
                  key={line.id}
                  type="button"
                  ref={(element) => {
                    if (element) lineButtonRefs.current.set(line.id, element);
                    else lineButtonRefs.current.delete(line.id);
                  }}
                  onClick={() => updateCurrentIndex(index)}
                  className={active ? "now" : ""}
                  aria-current={active}
                >
                  <i>{index + 1}</i>
                  <span>
                    {showMarks
                      ? chunks.map((chunk, chunkIndex) => (
                          <span key={`${chunk.start}-${chunkIndex}`}>
                            {chunk.text}
                            {chunkIndex < chunks.length - 1 && <em> {boundaryMark(chunk)} </em>}
                          </span>
                        ))
                      : line.text}
                  </span>
                  {done && <Check aria-label="đã thuộc" />}
                </button>
              );
            })}
          </div>
        </aside>
      </div>

      <Sheet open={helpOpen} onOpenChange={setHelpOpen} title="Cách học">
        <ul className="lp-how mt-3">
          <li><Play aria-hidden /><span><b>Nghe</b>: nghe cả câu</span></li>
          <li><Gauge aria-hidden /><span><b>Tốc độ</b>: 1x, 0.75x hoặc 0.5x</span></li>
          <li><Repeat aria-hidden /><span><b>Lặp câu</b>: nghe lại nhiều lần</span></li>
          <li><EyeOff aria-hidden /><span><b>Che chữ</b>: giấu bớt chữ để đọc thuộc</span></li>
          <li><Check aria-hidden /><span><b>Đã thuộc</b>: xong câu này, sang câu sau</span></li>
        </ul>
        {canUseStoredRhythm && <p className="note">Dấu / là ngắt ngắn, // là ngắt dài. Em đọc theo đúng nhịp nhé.</p>}
      </Sheet>
    </LearnPage>
  );
};

function getRhythmChunks(line?: VideoLessonLine, trustStoredRhythm = false): DisplayRhythmChunk[] {
  if (!line) return [];

  const stored = normalizeStoredRhythmChunks(line, trustStoredRhythm);
  if (stored.length > 0) return stored;

  return splitConservativeRhythmChunks(line);
}

function isTrustedRhythmSource(source: string | undefined): boolean {
  // Only the audio-faithful skill (caption-audio-v1) produces trusted rhythm.
  return source === "caption-audio-v1";
}

function hasUsableStoredRhythm(line: VideoLessonLine): boolean {
  return Array.isArray(line.rhythmChunks) && line.rhythmChunks.length > 1;
}

function normalizeStoredRhythmChunks(line: VideoLessonLine, trustStoredRhythm: boolean): DisplayRhythmChunk[] {
  if (!trustStoredRhythm) return [];

  const chunks = Array.isArray(line.rhythmChunks) ? line.rhythmChunks : [];
  const normalized = chunks
    .map((chunk) => {
      const text = normalizeLessonText(chunk.text);
      const start = roundLessonTime(chunk.start);
      const end = roundLessonTime(chunk.end);
      if (!text || !Number.isFinite(start) || !Number.isFinite(end)) return null;
      const safeStart = Math.max(line.start, start);
      const safeEnd = Math.min(line.end, end > safeStart ? end : safeStart + 0.35);
      if (safeEnd <= safeStart) return null;
      return {
        text,
        start: safeStart,
        end: safeEnd,
        boundaryAfter: normalizeBoundaryAfter(chunk.boundaryAfter),
        reliable: true,
      };
    })
    .filter(Boolean) as DisplayRhythmChunk[];

  return normalized.length > 1 ? normalized : [];
}

function normalizeBoundaryAfter(boundary: VideoLessonRhythmChunk["boundaryAfter"]): VideoLessonRhythmChunk["boundaryAfter"] | undefined {
  if (!boundary || (boundary.type !== "minor" && boundary.type !== "major")) return undefined;
  return {
    type: boundary.type,
    pauseMs: Math.max(0, Math.round(Number(boundary.pauseMs ?? 0))),
    confidence: Math.max(0, Math.min(1, Math.round(Number(boundary.confidence ?? 0.4) * 100) / 100)),
    sources: Array.isArray(boundary.sources) ? boundary.sources : [],
  };
}

function boundaryMark(chunk: DisplayRhythmChunk): "/" | "//" {
  return chunk.boundaryAfter?.type === "major" ? "//" : "/";
}

function splitConservativeRhythmChunks(line: VideoLessonLine): DisplayRhythmChunk[] {
  const text = normalizeLessonText(line.text);
  if (!text) return [];

  return [{ text, start: line.start, end: line.end, reliable: false }];
}

function getDialogueTextClass(text: string): string {
  const length = normalizeLessonText(text).length;
  if (length > 220) return "text-[0.92rem] leading-tight sm:text-base";
  if (length > 160) return "text-base leading-tight sm:text-lg";
  if (length > 110) return "text-lg leading-tight sm:text-xl";
  if (length > 72) return "text-xl leading-snug sm:text-2xl";
  return "text-2xl leading-snug sm:text-3xl";
}

function normalizeLessonText(text: string): string {
  return String(text).replace(/\s+/g, " ").replace(/\s+([,.;:!?])/g, "$1").trim();
}

function roundLessonTime(value: number): number {
  return Math.max(0, Math.round(Number(value) * 100) / 100);
}

function maskText(text: string, level: number): string {
  if (level <= 0) return text;
  let wordIndex = 0;
  return text
    .split(/(\s+)/)
    .map((token) => {
      if (/^\s+$/.test(token)) return token;
      const masked = maskWord(token, level, wordIndex);
      wordIndex++;
      return masked;
    })
    .join("");
}

function maskWord(token: string, level: number, index: number): string {
  const match = token.match(/^([^A-Za-z0-9]*)([A-Za-z0-9']+)([^A-Za-z0-9]*)$/);
  if (!match) return level >= 3 ? "____" : token;
  const [, lead, core, tail] = match;

  if (level === 1) {
    if (index % 3 !== 1 || core.length <= 2) return token;
    return `${lead}${"_".repeat(Math.min(core.length, 8))}${tail}`;
  }

  if (level === 2) {
    if (core.length <= 1) return `${lead}${core}${tail}`;
    return `${lead}${core[0]}${"_".repeat(Math.min(core.length - 1, 8))}${tail}`;
  }

  return `${lead}${"_".repeat(Math.min(Math.max(core.length, 3), 8))}${tail}`;
}

export default VideoLessonPage;
