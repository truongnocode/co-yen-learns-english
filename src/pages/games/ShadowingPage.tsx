import { useState, useEffect, useRef } from "react";
import { useParams } from "react-router-dom";
import { ChevronRight, Mic, Sparkles, Square, Volume2 } from "lucide-react";
import { loadSGKData } from "@/data/loader";
import { bookGrade, type VocabItem } from "@/data/types";
import { speakUS } from "@/lib/tts";
import { startRecording, stopRecording, isRecordingSupported, getAudioUrl } from "@/lib/recorder";
import { SpeakingFeedback } from "@/components/SpeakingFeedback";
import { gradeSpeaking, type SpeakingVerdict } from "@/lib/api-client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { within } from "@/lib/within";
import { Bear, Say, orn } from "@/noel/ui";
import { Bulbs, EndScreen, GameActions, LearnPage, LoadingPage, LostPage } from "../learnParts";

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

type Phase = "listen" | "mumble" | "shadow" | "blind" | "record" | "done";
const PHASES: { key: Phase; label: string; desc: string }[] = [
  { key: "listen", label: "Bước 1 · Nghe", desc: "Nghe kỹ câu mẫu, chưa cần đọc." },
  { key: "mumble", label: "Bước 2 · Đọc nhẩm", desc: "Vừa nghe vừa mấp máy môi theo." },
  { key: "shadow", label: "Bước 3 · Nhìn chữ, đọc to", desc: "Đọc to cùng lúc với cô." },
  { key: "blind", label: "Bước 4 · Không nhìn chữ", desc: "Chỉ nghe rồi đọc theo." },
  { key: "record", label: "Bước 5 · Thu âm", desc: "Thu giọng của em để nghe lại." },
];

const ShadowingPage = () => {
  const { gradeId } = useParams();
  const grade = Number(gradeId || 6);

  const [sentences, setSentences] = useState<{ en: string; vi: string }[]>([]);
  const [current, setCurrent] = useState(0);
  const [phase, setPhase] = useState<Phase>("listen");
  const [recording, setRecording] = useState(false);
  const [recordingUrl, setRecordingUrl] = useState<string | null>(null);
  const [recordingBlob, setRecordingBlob] = useState<Blob | null>(null);
  const [loading, setLoading] = useState(true);
  const [verdict, setVerdict] = useState<SpeakingVerdict | null>(null);
  const [scoring, setScoring] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  /** Changes with every new recording or sentence, so that a late verdict is not shown for the wrong one. */
  const take = useRef(0);
  const starting = useRef(false);
  const left = useRef(false);
  const { user } = useAuth();
  const { toast } = useToast();

  // Leaving the page turns the microphone off.
  useEffect(() => {
    left.current = false;
    return () => { left.current = true; stopRecording().catch(() => {}); };
  }, []);

  // Build sentences from vocabulary
  useEffect(() => {
    loadSGKData(bookGrade(grade)).then((data) => {
      const items: { en: string; vi: string }[] = [];
      Object.values(data.units).forEach((u) => {
        u.vocabulary.forEach((v: VocabItem) => items.push({ en: v.en, vi: v.vi }));
      });
      // Group into phrases of 3-5 words
      const phrases: { en: string; vi: string }[] = [];
      const shuffled = shuffle(items);
      for (let i = 0; i < Math.min(shuffled.length, 40); i += 3) {
        const group = shuffled.slice(i, i + 3);
        phrases.push({
          en: group.map((g) => g.en).join(", "),
          vi: group.map((g) => g.vi).join(", "),
        });
      }
      setSentences(phrases.slice(0, 8));
    }).catch(() => { /* báo ở dưới */ }).finally(() => setLoading(false));
  }, [grade]);

  const speak = () => {
    if (sentences[current]) speakUS(sentences[current].en, 0.8);
  };

  const handleRecord = async () => {
    if (!isRecordingSupported()) {
      toast({ title: "Máy này chưa thu âm được", description: "Em đọc to theo cô rồi bấm sang câu tiếp nhé." });
      return;
    }
    if (recording) {
      const blob = await stopRecording();
      setRecording(false);
      setRecordingBlob(blob);
      setRecordingUrl(getAudioUrl(blob));
    } else if (!starting.current) {
      // A second tap while the browser asks for the microphone would open it twice and leave one on.
      starting.current = true;
      setRecordingUrl(null);
      setRecordingBlob(null);
      setVerdict(null);
      setScoring(false);
      take.current++;
      try {
        await startRecording();
      } catch {
        toast({
          variant: "destructive",
          title: "Chưa thu âm được",
          description: "Em cho phép trang này dùng micro rồi bấm lại nhé.",
        });
        return;
      } finally {
        starting.current = false;
      }
      if (left.current) { stopRecording().catch(() => {}); return; }
      setRecording(true);
      // Auto-play the sentence while recording
      speak();
    }
  };

  const handleGradeWithAI = async () => {
    if (!recordingBlob) return;
    if (!user) {
      toast({
        variant: "destructive",
        title: "Chưa sẵn sàng",
        description: "Hệ thống đang tạo phiên học tự động. Em thử lại sau vài giây.",
      });
      return;
    }
    const target = sentences[current]?.en;
    if (!target) return;
    const mine = take.current;
    setScoring(true);
    setVerdict(null);
    try {
      const v = await within(gradeSpeaking(recordingBlob, target), 60_000);
      if (mine === take.current) setVerdict(v);
    } catch {
      if (mine === take.current) toast({
        variant: "destructive",
        title: "Chấm điểm thất bại",
        description: "Em kiểm tra mạng rồi thử lại sau ít phút nhé.",
      });
    } finally {
      if (mine === take.current) setScoring(false);
    }
  };

  const nextSentence = () => {
    take.current++;
    setScoring(false);
    if (current < sentences.length - 1) {
      setCurrent((c) => c + 1);
      setPhase("listen");
      setRecordingUrl(null);
      setRecordingBlob(null);
      setVerdict(null);
    } else {
      setPhase("done");
    }
  };

  const nextPhase = () => {
    const idx = PHASES.findIndex((p) => p.key === phase);
    if (idx < PHASES.length - 1) {
      setPhase(PHASES[idx + 1].key);
      if (PHASES[idx + 1].key !== "record") speak();
    }
  };

  const showText = phase === "mumble" || phase === "shadow";

  if (loading) return <LoadingPage />;
  if (!sentences.length) return <LostPage title="Chưa mở được bài này. Em kiểm tra mạng, hoặc chọn bài khác nhé." />;

  if (phase === "done") return (
    <LearnPage title="Luyện nói theo">
      <EndScreen score={sentences.length} total={sentences.length} big={sentences.length} unit="cụm từ" stars={3} title="Nói hay lắm!" text={`Em đã luyện ${sentences.length} cụm từ`}>
        <GameActions again="Luyện lại" onAgain={() => { setCurrent(0); setPhase("listen"); setRecordingUrl(null); setRecordingBlob(null); setVerdict(null); }} />
      </EndScreen>
    </LearnPage>
  );

  const phaseIdx = PHASES.findIndex((p) => p.key === phase);
  const step = PHASES[phaseIdx];
  const recorded = phase === "record" && !recording && !!recordingBlob;

  return (
    <LearnPage title="Luyện nói theo">
      <div className="lp-body lp-body--top">
        <Bulbs total={sentences.length} current={current} />
        <div className="lp-steps" aria-hidden="true">
          {PHASES.map((p, i) => <i key={p.key} className={i === phaseIdx ? "on" : i < phaseIdx ? "ok" : ""} />)}
        </div>

        <div className="lp-mid">
          <div className="lp-guide"><Bear /><Say who={step.label}>{step.desc}</Say></div>

          <div className="lp-phrase">
            {showText || phase === "listen" ? (
              <>
                <b>{sentences[current]?.en}</b>
                {showText && <span>{sentences[current]?.vi}</span>}
              </>
            ) : phase === "blind" ? (
              <span>Chữ đã ẩn. Em nghe và đọc theo nhé.</span>
            ) : phase === "record" && !recorded ? (
              <span>{recording ? "Đang thu âm… Chạm lần nữa để dừng." : "Chạm quả châu đỏ để thu âm."}</span>
            ) : null}
          </div>

          <div className="lp-ctl">
            <button type="button" onClick={speak}><span className={orn("ice")}><Volume2 aria-hidden /></span>Nghe</button>
            {phase === "record"
              ? <button type="button" onClick={handleRecord} className={recording ? "live" : ""}><span className={orn("red")}>{recording ? <Square aria-hidden /> : <Mic aria-hidden />}</span>{recording ? "Dừng" : "Thu âm"}</button>
              : <button type="button" onClick={nextPhase}><span className={orn("gold")}><ChevronRight aria-hidden /></span>Bước tiếp</button>}
          </div>

          {recordingUrl && (
            <div className="lp-center" style={{ marginBottom: 18 }}>
              <p className="lp-note" style={{ margin: "0 0 8px" }}>Giọng của em</p>
              <audio ref={audioRef} src={recordingUrl} controls style={{ width: "100%", height: 48 }} />
            </div>
          )}

          {phase === "record" && !recording && (
            <div className="fin__acts" style={{ marginTop: 0 }}>
              {recorded && !verdict && (
                <button type="button" className="ghost" style={{ minHeight: 58 }} onClick={handleGradeWithAI} disabled={scoring}>
                  <Sparkles aria-hidden />{scoring ? "Đang chấm…" : "Nhờ cô AI chấm"}
                </button>
              )}
              <button type="button" className="go" onClick={nextSentence}>{current < sentences.length - 1 ? "Câu tiếp" : "Xong rồi"}</button>
            </div>
          )}

          {verdict && <SpeakingFeedback verdict={verdict} />}
        </div>
      </div>
    </LearnPage>
  );
};

export default ShadowingPage;
