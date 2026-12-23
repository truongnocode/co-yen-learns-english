import { useState, useEffect, useRef, useCallback, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useParams } from "react-router-dom";
import { Check, Clock, X } from "lucide-react";
import PageShell from "@/components/PageShell";
import PageBack from "@/components/PageBack";
import { useAudio } from "@/lib/useAudio";
import { speakUS } from "@/lib/tts";
import { loadSGKData, loadGrade10Vocab, loadGrade10Grammar, loadGrade10Test } from "@/data/loader";
import { collectCameraQuestions, type CameraQuestion } from "@/lib/cameraQuestions";
import type { SGKData } from "@/data/types";
import { Emo, Waiting, orn, ornSize } from "@/noel/ui";
import { EndScreen, LostPage } from "./learnParts";

/** Thanh đầy dần bằng scaleX (không làm bố cục tính lại). */
const fillTo = (ratio: number): CSSProperties => ({ transform: `scaleX(${Math.max(0, Math.min(ratio, 1))})` });

// ---- Per-grade config for curriculum-appropriate content ----
const gradeCamera: Record<number, {
  title: string;
  vocabLabel: string; vocabDesc: string;
  grammarLabel: string; grammarDesc: string;
  unitLabel: string;
}> = {
  3: {
    title: "Lớp 3 · iLearn Smart Start",
    vocabLabel: "Từ vựng", vocabDesc: "Anh ↔ Việt · Từ vựng cơ bản",
    grammarLabel: "Ngữ pháp", grammarDesc: "Câu ngắn · Mẫu câu nền tảng",
    unitLabel: "Chọn Unit",
  },
  4: {
    title: "Lớp 4 · iLearn Smart Start",
    vocabLabel: "Từ vựng", vocabDesc: "Anh ↔ Việt · Dịch nghĩa từ",
    grammarLabel: "Ngữ pháp", grammarDesc: "Câu đơn giản · Ngữ pháp cơ bản",
    unitLabel: "Chọn Unit",
  },
  5: {
    title: "Lớp 5 · iLearn Smart Start",
    vocabLabel: "Từ vựng", vocabDesc: "Anh ↔ Việt · Chủ đề quen thuộc",
    grammarLabel: "Ngữ pháp", grammarDesc: "Câu đơn giản · Thì hiện tại",
    unitLabel: "Chọn Unit",
  },
  6: {
    title: "Lớp 6 · SGK Global Success",
    vocabLabel: "Từ vựng", vocabDesc: "Anh ↔ Việt · Dịch nghĩa từ",
    grammarLabel: "Ngữ pháp", grammarDesc: "Thì hiện tại · Câu đơn giản",
    unitLabel: "Chọn Unit",
  },
  7: {
    title: "Lớp 7 · SGK Global Success",
    vocabLabel: "Từ vựng", vocabDesc: "Anh ↔ Việt · Chủ đề mở rộng",
    grammarLabel: "Ngữ pháp", grammarDesc: "So sánh · Thì quá khứ",
    unitLabel: "Chọn Unit",
  },
  8: {
    title: "Lớp 8 · SGK Global Success",
    vocabLabel: "Từ vựng", vocabDesc: "Anh ↔ Việt · Từ nâng cao",
    grammarLabel: "Ngữ pháp", grammarDesc: "Câu bị động · Mệnh đề quan hệ",
    unitLabel: "Chọn Unit",
  },
  9: {
    title: "Lớp 9 · Ôn thi vào 10",
    vocabLabel: "Từ vựng", vocabDesc: "Anh ↔ Việt · Trọng tâm thi",
    grammarLabel: "Ngữ pháp", grammarDesc: "Tổng hợp · Đề thi thử",
    unitLabel: "Chọn Unit",
  },
  10: {
    title: "Lớp 10 · Chuyên đề",
    vocabLabel: "Từ vựng", vocabDesc: "Trắc nghiệm A/B chuyên đề",
    grammarLabel: "Ngữ pháp", grammarDesc: "Trắc nghiệm A/B nâng cao",
    unitLabel: "Chọn đề thi",
  },
};

// Skeleton connections for drawing
const SKELETON_CONNECTIONS: [number, number][] = [
  [11, 13], [13, 15], // left arm
  [12, 14], [14, 16], // right arm
  [11, 12],           // shoulders
  [11, 23], [12, 24], // torso
];
const KEY_POINTS = [0, 11, 12, 13, 14, 15, 16, 23, 24];

// ---- MediaPipe types ----
interface Landmark { x: number; y: number; z: number; visibility?: number }
interface PoseLandmarkerResult { landmarks: Landmark[][] }
interface PoseLandmarker { detectForVideo(video: HTMLVideoElement, time: number): PoseLandmarkerResult }

// ---- Camera Overlay (React Portal) ----
function CameraOverlay({
  questions, onClose,
}: {
  questions: CameraQuestion[];
  onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const poseLandmarkerRef = useRef<PoseLandmarker | null>(null);
  const animFrameRef = useRef<number>(0);
  const tickIntervalRef = useRef<ReturnType<typeof setInterval>>();

  const [phase, setPhase] = useState<"countdown" | "playing" | "result" | "finished">("countdown");
  const [countdown, setCountdown] = useState(3);
  const [currentQ, setCurrentQ] = useState(0);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(15);
  const [detectedGesture, setDetectedGesture] = useState<"A" | "B" | null>(null);
  const [gestureHoldTime, setGestureHoldTime] = useState(0);
  const [resultPopup, setResultPopup] = useState<{ type: "correct" | "wrong" | "timeout"; correctAnswer: string } | null>(null);
  const [finalScore, setFinalScore] = useState<{ score: number; total: number } | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [poseReady, setPoseReady] = useState(false);
  const [poseError, setPoseError] = useState<string | null>(null);

  const currentGestureRef = useRef<string | null>(null);
  const gestureStartRef = useRef<number | null>(null);
  const confirmedRef = useRef(false);
  const currentQRef = useRef(0);
  const scoreRef = useRef(0);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const { playSound } = useAudio();

  const stopSpeech = useCallback(() => {
    try { speechSynthesis.cancel(); } catch { /* */ }
  }, []);

  // Detect gesture from landmarks
  const detectGesture = useCallback((landmarks: Landmark[]): "A" | "B" | null => {
    if (!landmarks || landmarks.length < 17) return null;
    const nose = landmarks[0];
    const leftShoulder = landmarks[11];
    const rightShoulder = landmarks[12];
    const leftElbow = landmarks[13];
    const rightElbow = landmarks[14];
    const leftWrist = landmarks[15];
    const rightWrist = landmarks[16];

    const shoulderMidX = (leftShoulder.x + rightShoulder.x) / 2;
    const shoulderWidth = Math.abs(leftShoulder.x - rightShoulder.x);

    const leftHandRaised = leftWrist.y < leftShoulder.y - 0.08 && leftWrist.y < leftElbow.y;
    const rightHandRaised = rightWrist.y < rightShoulder.y - 0.08 && rightWrist.y < rightElbow.y;
    const headTiltLeft = (nose.x - shoulderMidX) > shoulderWidth * 0.25;
    const headTiltRight = (shoulderMidX - nose.x) > shoulderWidth * 0.25;

    if (leftHandRaised || headTiltLeft) return "A";
    if (rightHandRaised || headTiltRight) return "B";
    return null;
  }, []);

  // Draw skeleton on canvas
  const drawSkeleton = useCallback((landmarks: Landmark[], canvas: HTMLCanvasElement | null) => {
    if (!canvas || !landmarks) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.strokeStyle = "#00ff88";
    ctx.lineWidth = 3;
    SKELETON_CONNECTIONS.forEach(([a, b]) => {
      if (landmarks[a] && landmarks[b]) {
        ctx.beginPath();
        ctx.moveTo(landmarks[a].x * w, landmarks[a].y * h);
        ctx.lineTo(landmarks[b].x * w, landmarks[b].y * h);
        ctx.stroke();
      }
    });

    ctx.fillStyle = "#00ff88";
    KEY_POINTS.forEach((idx) => {
      if (landmarks[idx]) {
        ctx.beginPath();
        ctx.arc(landmarks[idx].x * w, landmarks[idx].y * h, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }, []);

  // Start camera and MediaPipe
  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: 640, height: 480 },
        });
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setCameraReady(true);
        }
      } catch (e) {
        console.error("Camera error:", e);
        if (!cancelled) setPoseError("Chưa mở được camera. Em cho phép trang này dùng camera rồi mở lại nhé.");
        return;
      }

      try {
        const MEDIAPIPE_VERSION = "0.10.21";
        const vision = await import(
          /* @vite-ignore */
          `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/vision_bundle.mjs`
        );
        if (cancelled) return;

        const wasmUrl = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`;
        const filesetResolver = await vision.FilesetResolver.forVisionTasks(wasmUrl);

        // Try GPU first, fallback to CPU
        let poseLandmarker: PoseLandmarker | null = null;
        for (const delegate of ["GPU", "CPU"] as const) {
          try {
            poseLandmarker = await vision.PoseLandmarker.createFromOptions(filesetResolver, {
              baseOptions: {
                modelAssetPath: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
                delegate,
              },
              runningMode: "VIDEO",
              numPoses: 1,
            });
            console.log(`PoseLandmarker initialized with ${delegate} delegate`);
            break;
          } catch (delegateErr) {
            console.warn(`PoseLandmarker ${delegate} failed, trying next...`, delegateErr);
          }
        }

        if (cancelled) return;
        if (poseLandmarker) {
          poseLandmarkerRef.current = poseLandmarker;
          setPoseReady(true);
        } else {
          setPoseError("Chưa tải được phần nhận cử chỉ. Em kiểm tra mạng rồi mở lại nhé.");
        }
      } catch (e) {
        console.error("MediaPipe load error:", e);
        if (!cancelled) setPoseError("Chưa tải được phần nhận cử chỉ. Em kiểm tra mạng rồi mở lại nhé.");
      }
    }

    init();

    return () => {
      cancelled = true;
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (tickIntervalRef.current) clearInterval(tickIntervalRef.current);
    };
  }, []);

  // Countdown phase
  useEffect(() => {
    if (phase !== "countdown") return;
    if (countdown <= 0) { setPhase("playing"); return; }
    const t = setTimeout(() => setCountdown((prev) => prev - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, countdown]);

  // Handle answer
  const handleAnswer = useCallback((gesture: "A" | "B") => {
    stopSpeech();
    if (tickIntervalRef.current) clearInterval(tickIntervalRef.current);

    const q = questions[currentQRef.current];
    const isCorrect = gesture === q.correct;

    if (isCorrect) {
      scoreRef.current += 1;
      setScore(scoreRef.current);
      playSound("correct");
    } else {
      playSound("wrong");
    }

    setResultPopup({ type: isCorrect ? "correct" : "wrong", correctAnswer: q.correct });
    setPhase("result");

    setTimeout(() => {
      setResultPopup(null);
      const nextQ = currentQRef.current + 1;
      if (nextQ >= questions.length) {
        setPhase("finished");
        setFinalScore({ score: scoreRef.current, total: questions.length });
        playSound("finish");
      } else {
        currentQRef.current = nextQ;
        setCurrentQ(nextQ);
        setPhase("playing");
      }
    }, 2000);
  }, [questions, playSound, stopSpeech]);

  // Handle timeout
  const handleTimeout = useCallback(() => {
    if (confirmedRef.current) return;
    confirmedRef.current = true;
    stopSpeech();
    playSound("timeout");

    const q = questions[currentQRef.current];
    setResultPopup({ type: "timeout", correctAnswer: q.correct });
    setPhase("result");

    setTimeout(() => {
      setResultPopup(null);
      const nextQ = currentQRef.current + 1;
      if (nextQ >= questions.length) {
        setPhase("finished");
        setFinalScore({ score: scoreRef.current, total: questions.length });
        playSound("finish");
      } else {
        currentQRef.current = nextQ;
        setCurrentQ(nextQ);
        setPhase("playing");
      }
    }, 2000);
  }, [questions, playSound, stopSpeech]);

  // Detection loop when playing
  useEffect(() => {
    if (phase !== "playing") return;

    const cq = questions[currentQRef.current];
    if (cq) {
      // Read only the English part. `speak` is set for vocab questions
      // (English word, or "" to stay silent on Việt→Anh); grammar/test
      // questions leave it undefined and fall back to the English `text`.
      const toSpeak = cq.speak !== undefined ? cq.speak : cq.text;
      if (toSpeak) speakUS(toSpeak, 1.0);
    }

    setTimeLeft(15);
    confirmedRef.current = false;
    currentGestureRef.current = null;
    gestureStartRef.current = null;

    let remaining = 15;
    tickIntervalRef.current = setInterval(() => {
      remaining -= 1;
      setTimeLeft(remaining);
      if (remaining <= 5 && remaining > 0) playSound("urgentTick");
      else if (remaining > 5) playSound("tick");
      if (remaining <= 0) {
        clearInterval(tickIntervalRef.current);
        handleTimeout();
      }
    }, 1000);

    const detect = () => {
      if (phaseRef.current !== "playing" || confirmedRef.current) return;
      const video = videoRef.current;
      const poseLandmarker = poseLandmarkerRef.current;

      if (video && poseLandmarker && video.readyState >= 2) {
        try {
          const result = poseLandmarker.detectForVideo(video, performance.now());
          if (result.landmarks && result.landmarks.length > 0) {
            const lm = result.landmarks[0];
            drawSkeleton(lm, canvasRef.current);

            const gesture = detectGesture(lm);
            setDetectedGesture(gesture);

            if (gesture) {
              if (gesture === currentGestureRef.current) {
                const elapsed = (Date.now() - (gestureStartRef.current || Date.now())) / 1000;
                setGestureHoldTime(elapsed);
                if (elapsed >= 1.5 && !confirmedRef.current) {
                  confirmedRef.current = true;
                  handleAnswer(gesture);
                  return;
                }
              } else {
                currentGestureRef.current = gesture;
                gestureStartRef.current = Date.now();
                setGestureHoldTime(0);
              }
            } else {
              currentGestureRef.current = null;
              gestureStartRef.current = null;
              setGestureHoldTime(0);
            }
          }
        } catch (err) { console.warn("Detection frame error:", err); }
      }

      animFrameRef.current = requestAnimationFrame(detect);
    };

    animFrameRef.current = requestAnimationFrame(detect);

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (tickIntervalRef.current) clearInterval(tickIntervalRef.current);
    };
  }, [phase, currentQ, questions, playSound, handleTimeout, handleAnswer, detectGesture, drawSkeleton]);

  const handleClose = () => {
    stopSpeech();
    if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    if (tickIntervalRef.current) clearInterval(tickIntervalRef.current);
    onClose();
  };

  const q = questions[currentQ] || { text: "", optA: "", optB: "", correct: "A" as const };
  const urgent = timeLeft <= 5;
  const hold = fillTo(gestureHoldTime / 1.5);
  const option = (key: "A" | "B") => (
    <div className={`lp-cam__opt ${detectedGesture === key ? "on" : ""}`}>
      <span className={orn(key === "A" ? "ice" : "pink")} style={ornSize(66)}>{key}</span>
      <b>{key === "A" ? q.optA : q.optB}</b>
      <small>{key === "A" ? "Tay trái, nghiêng trái" : "Tay phải, nghiêng phải"}</small>
      <div className="lp-cam__hold"><i style={hold} /></div>
    </div>
  );

  return createPortal(
    <div className="nx lp-cam">
      <div className="lp-cam__top">
        <span style={{ minWidth: 76 }}>Câu {Math.min(currentQ + 1, questions.length)}/{questions.length}</span>
        <span className={`lp-cam__time ${urgent ? "hot" : ""}`}>{timeLeft}s</span>
        <span className="flex items-center"><span style={{ marginRight: 12 }}>Đúng {score}</span>
          <button type="button" className="round" onClick={handleClose} aria-label="Đóng"><X className="h-5 w-5" aria-hidden /></button>
        </span>
      </div>
      <div className={`lp-cam__bar ${urgent ? "hot" : ""}`}><i style={fillTo(timeLeft / 15)} /></div>

      <div className="lp-cam__q" aria-live="polite">{phase !== "countdown" && phase !== "finished" ? q.text : null}</div>

      {/* A | Camera | B — điện thoại dọc: camera ở trên, A và B ở dưới */}
      <div className="lp-cam__body">
        {option("A")}
        <div className="lp-cam__vid">
          <video ref={videoRef} playsInline muted />
          <canvas ref={canvasRef} width={640} height={480} />
          {!cameraReady && !poseError && <p className="mid">Đang mở camera…</p>}
          {cameraReady && !poseReady && !poseError && <p>Đang tải phần nhận cử chỉ…</p>}
          {poseError && <p role="alert" className={cameraReady ? undefined : "mid"}>{poseError}</p>}
        </div>
        {option("B")}
      </div>

      {phase === "countdown" && (
        <div className="lp-cam__over"><span key={countdown} className="lp-cam__go">{countdown || "Bắt đầu!"}</span></div>
      )}

      {resultPopup && (
        <div className="lp-cam__over" role="status">
          <div className={`lp-cam__res ${resultPopup.type}`}>
            {resultPopup.type === "correct" ? <Check aria-hidden /> : resultPopup.type === "wrong" ? <X aria-hidden /> : <Clock aria-hidden />}
            {resultPopup.type === "correct" ? "Chính xác!" : resultPopup.type === "wrong" ? "Chưa đúng" : "Hết giờ!"}
            {resultPopup.type !== "correct" && <small>Đáp án: {resultPopup.correctAnswer}. {resultPopup.correctAnswer === "A" ? q.optA : q.optB}</small>}
          </div>
        </div>
      )}

      {phase === "finished" && finalScore && (
        <div className="lp-cam__over lp-cam__over--fin">
          <EndScreen score={finalScore.score} total={finalScore.total} title={finalScore.score >= finalScore.total * 0.7 ? "Giỏi lắm!" : "Cố thêm chút nữa nhé!"}>
            <button type="button" className="go" onClick={handleClose}>Xong rồi</button>
          </EndScreen>
        </div>
      )}
    </div>,
    document.body,
  );
}

// ---- Main Camera Page ----
const CameraPage = () => {
  const { gradeId } = useParams();
  const grade = Number(gradeId || 10);

  const [gradeData, setGradeData] = useState<SGKData | Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [showOverlay, setShowOverlay] = useState(false);
  const [questions, setQuestions] = useState<CameraQuestion[]>([]);

  const isGrade10 = grade === 10;
  const gcfg = gradeCamera[grade] || gradeCamera[6];

  useEffect(() => {
    async function load() {
      try {
        if (grade >= 3 && grade <= 9) {
          const data = await loadSGKData(grade);
          setGradeData(data);
        } else if (grade === 10) {
          const [vocab, grammar] = await Promise.all([loadGrade10Vocab(), loadGrade10Grammar()]);
          setGradeData({ vocabTopics: vocab, grammarTopics: grammar });
        }
      } catch {
        setFailed(true);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [grade]);

  const startGame = async (mode: "vocab" | "grammar" | "test" | "g6unit", testNum: string | number | null) => {
    if (!gradeData) return;

    let dataForMode: SGKData | Record<string, unknown> = gradeData;
    if (grade === 10) {
      const d = gradeData as Record<string, unknown>;
      if (mode === "vocab") dataForMode = d.vocabTopics as Record<string, unknown>;
      else if (mode === "grammar") dataForMode = d.grammarTopics as Record<string, unknown>;
      else if (mode === "test") {
        const key = `test${testNum}`;
        try {
          dataForMode = { [key]: await loadGrade10Test(key) };
        } catch {
          alert("Chưa tải được đề. Em kiểm tra mạng rồi thử lại nhé.");
          return;
        }
      }
    }

    const qs = collectCameraQuestions(mode, testNum, dataForMode, grade);
    if (qs.length === 0) {
      alert("Không tìm thấy câu hỏi cho chế độ này.");
      return;
    }
    setQuestions(qs);
    setShowOverlay(true);
  };

  // Build test/unit selection
  const selectionItems: { key: string | number; label: string }[] = [];
  if (isGrade10) {
    for (let i = 1; i <= 15; i++) selectionItems.push({ key: i, label: `Đề ${i}` });
  } else if (gradeData && "units" in gradeData) {
    Object.keys((gradeData as SGKData).units).forEach((key) => {
      selectionItems.push({ key, label: key.replace("unit", "Unit ") });
    });
  }

  if (loading) return <PageShell><Waiting /></PageShell>;
  if (failed) return <LostPage title="Chưa tải được bài. Em kiểm tra mạng rồi mở lại nhé." />;

  return (
    <PageShell>
      <main className="nx-wrap">
        <PageBack />
        <h1 className="nx-title">Giơ tay chọn đáp án</h1>
        <p className="nx-lead">{gcfg.title}</p>

        <div className="lp-hands">
          <div><span className={orn("ice")}>A</span><b>Tay trái</b><small>hoặc nghiêng đầu sang trái</small></div>
          <div><span className={orn("pink")}>B</span><b>Tay phải</b><small>hoặc nghiêng đầu sang phải</small></div>
        </div>
        <p className="lp-note lp-center">Giữ yên <b>1,5 giây</b> để chọn. Mỗi câu <b>15 giây</b>, nhiều nhất 20 câu.</p>

        <div className="lp-two">
          <button type="button" onClick={() => void startGame("vocab", null)}><span className={orn("gold")}><Emo name="books" /></span><b>{gcfg.vocabLabel}</b><small>{gcfg.vocabDesc}</small></button>
          <button type="button" onClick={() => void startGame("grammar", null)}><span className={orn("violet")}><Emo name="pencil" /></span><b>{gcfg.grammarLabel}</b><small>{gcfg.grammarDesc}</small></button>
        </div>

        {selectionItems.length > 0 && (
          <>
            <h2 className="lp-q lp-center">{gcfg.unitLabel}</h2>
            <div className="pills lp-tabs">
              {selectionItems.map((item) => (
                <button key={item.key} type="button" className="pill num" aria-label={isGrade10 ? item.label : `Unit ${item.label}`} onClick={() => void startGame(isGrade10 ? "test" : "g6unit", item.key)}>{item.label}</button>
              ))}
            </div>
          </>
        )}
      </main>

      {/* Camera overlay portal */}
      {showOverlay && questions.length > 0 && (
        <CameraOverlay
          questions={questions}
          onClose={() => { setShowOverlay(false); setQuestions([]); }}
        />
      )}
    </PageShell>
  );
};

export default CameraPage;
