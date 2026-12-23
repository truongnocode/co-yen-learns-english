import { useEffect, useLayoutEffect, useState, useCallback, useRef, type ReactNode } from "react";
import { loadGrade10Grammar } from "@/data/loader";
import { type Grade10GrammarData, type MCQuestion } from "@/data/types";
import PageShell from "@/components/PageShell";
import { type ReviewMode } from "@/components/QuizSettingsBar";
import CountdownTimer from "@/components/CountdownTimer";
import ReviewAllAnswers from "@/components/ReviewAllAnswers";
import { ListPage, TopicRow } from "@/components/grade10/lists";
import { McqView, PlayBar, PlayScreen, QuestionHead, TextView } from "@/components/grade10/play";
import { Result, TextReview } from "@/components/grade10/result";
import { SettingsSheet } from "@/components/grade10/settings";
import { useScrollTop } from "@/components/grade10/useScrollTop";
import { matchAnswer } from "@/lib/answerMatch";
import { compactExamInstruction } from "@/lib/compactExamContent";
import { Waiting } from "@/noel/ui";

type ExerciseKey = "mcq" | "rearrange" | "completion" | "rewrite";
const EXERCISES: [ExerciseKey, string][] = [["mcq", "Trắc nghiệm"], ["rearrange", "Sắp xếp từ"], ["completion", "Điền từ"], ["rewrite", "Viết lại câu"]];

interface SectionProps {
  instruction: string;
  reviewMode: ReviewMode;
  onStartTimer: () => void;
  /** Báo cho khung ngoài biết đang xem kết quả (đổi sang cảnh đêm). */
  onDone: (done: boolean) => void;
  onExit: () => void;
  tabs: ReactNode;
}

const Grade10GrammarPage = () => {
  const [data, setData] = useState<Grade10GrammarData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);
  const [tab, setTab] = useState<ExerciseKey | null>(null);
  const [done, setDone] = useState(false);
  const [reviewMode, setReviewMode] = useState<ReviewMode>("instant");
  const [timeLimit, setTimeLimit] = useState(0);
  const [timerStarted, setTimerStarted] = useState(false);
  const [timerKey, setTimerKey] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    loadGrade10Grammar().then(setData).catch(() => { /* báo «Không có dữ liệu» */ }).finally(() => setLoading(false));
  }, []);

  // Reset timer when topic changes
  useEffect(() => {
    setTimerStarted(false);
    setTimerKey(k => k + 1);
  }, [selectedTopic]);
  useScrollTop(selectedTopic);

  const handleTimeUp = useCallback(() => {
    // Dispatch custom event so child sections can handle it
    window.dispatchEvent(new CustomEvent("quiz-time-up"));
  }, []);

  const handleStartTimer = useCallback(() => {
    if (!timerStarted) setTimerStarted(true);
  }, [timerStarted]);

  if (loading) return <PageShell><Waiting /></PageShell>;
  if (!data) return <PageShell><Waiting>Không có dữ liệu.</Waiting></PageShell>;

  const topics = Object.entries(data);

  if (!selectedTopic) {
    return (
      <ListPage title="Ngữ pháp vào 10" lead={`${topics.length} chủ đề. Chọn một chủ đề để luyện.`}>
        <div className="rowlist">
          {topics.map(([key, topic], i) => (
            <TopicRow key={key} index={i} name={topic.name}
              note={EXERCISES.filter(([type]) => topic.exercises[type]).map(([, label]) => label).join(" · ")}
              onClick={() => { setSelectedTopic(key); setTab(null); setDone(false); }} />
          ))}
        </div>
      </ListPage>
    );
  }

  const topic = data[selectedTopic];
  const types = EXERCISES.filter(([type]) => topic.exercises[type]);
  const active = tab ?? (Object.keys(topic.exercises)[0] as ExerciseKey);
  const exit = () => setSelectedTopic(null);

  const shared = {
    reviewMode, onStartTimer: handleStartTimer, onDone: setDone, onExit: exit,
    tabs: types.length > 1 ? <div className="pills g10-tabs" role="group" aria-label="Dạng bài">
      {types.map(([type, label]) => <button key={type} type="button" className={`pill ${type === active ? "on" : ""}`} aria-pressed={type === active} onClick={() => setTab(type)}>{label}</button>)}
    </div> : null,
  };

  const mcq = topic.exercises.mcq;
  const typed = active === "mcq" ? undefined : topic.exercises[active];

  return (
    <PlayScreen title={topic.name} onExit={exit} exitLabel="Chọn chủ đề khác" night={done} onSettings={() => setSettingsOpen(true)}
      timer={timeLimit > 0 ? <CountdownTimer key={timerKey} minutes={timeLimit} onTimeUp={handleTimeUp} started={timerStarted} /> : undefined}>
      {active === "mcq" && mcq && <MCQSection questions={mcq.questions} instruction={mcq.instruction} {...shared} />}
      {typed && <TextInputSection key={active} questions={typed.questions} instruction={typed.instruction} {...shared} />}
      <SettingsSheet open={settingsOpen} onOpenChange={setSettingsOpen} reviewMode={reviewMode} onReviewModeChange={setReviewMode} timeLimit={timeLimit} onTimeLimitChange={setTimeLimit} />
    </PlayScreen>
  );
};

const MCQSection = ({ questions, instruction, reviewMode, onStartTimer, onDone, onExit, tabs }: SectionProps & { questions: MCQuestion[] }) => {
  const [current, setCurrent] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [userAnswers, setUserAnswers] = useState<(number | null)[]>(new Array(questions.length).fill(null));
  const autoAdvanceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const q = current < questions.length ? questions[current] : questions[questions.length - 1];
  useLayoutEffect(() => { onDone(finished); }, [finished, onDone]);
  useScrollTop(`${current}:${finished}`);

  // Listen for time-up event
  useEffect(() => {
    const handler = () => {
      if (finished) return;
      let s = 0;
      userAnswers.forEach((ans, i) => {
        if (ans !== null && ans === questions[i].ans) s++;
      });
      setScore(s);
      setFinished(true);
    };
    window.addEventListener("quiz-time-up", handler);
    return () => window.removeEventListener("quiz-time-up", handler);
  }, [finished, userAnswers, questions]);

  // Cleanup auto-advance
  useEffect(() => {
    return () => { if (autoAdvanceRef.current) clearTimeout(autoAdvanceRef.current); };
  }, []);

  const handleAfterModeSelect = (idx: number) => {
    if (finished || selected !== null) return;
    setSelected(idx);
    const newAnswers = [...userAnswers];
    newAnswers[current] = idx;
    setUserAnswers(newAnswers);
    onStartTimer();

    if (autoAdvanceRef.current) clearTimeout(autoAdvanceRef.current);
    autoAdvanceRef.current = setTimeout(() => {
      if (current < questions.length - 1) {
        setCurrent(c => c + 1);
        setSelected(null);
      } else {
        let s = 0;
        newAnswers.forEach((a, i) => {
          if (a !== null && a === questions[i].ans) s++;
        });
        setScore(s);
        setFinished(true);
      }
    }, 500);
  };

  if (finished) return (
    <Result score={score} total={questions.length}>
      <ResultActions onRetry={() => {
        setCurrent(0); setSelected(null); setSubmitted(false); setScore(0); setFinished(false);
        setUserAnswers(new Array(questions.length).fill(null));
      }} onExit={onExit} tabs={tabs} />
      {reviewMode === "after" && (
        <div className="g10-wide"><ReviewAllAnswers
          questions={questions.map((qq, i) => ({
            q: qq.q,
            opts: qq.opts,
            ans: qq.ans,
            explain: qq.explain,
            selected: userAnswers[i],
          }))}
        /></div>
      )}
    </Result>
  );

  return <>
    <main className="stage">
      {tabs}
      <QuestionHead current={current} total={questions.length} />
      <McqView q={q.q} instruction={compactExamInstruction(instruction)} opts={q.opts} ans={q.ans} explain={q.explain} selected={selected} submitted={submitted} reviewMode={reviewMode}
        onPick={idx => {
          if (reviewMode === "after") handleAfterModeSelect(idx);
          else if (!submitted) setSelected(idx);
        }} />
    </main>
    {reviewMode === "instant" && <PlayBar>
      {!submitted ? (
        <button type="button" className="go" disabled={selected === null} onClick={() => {
          if (selected === null) return;
          setSubmitted(true);
          onStartTimer();
          setUserAnswers(prev => { const n = [...prev]; n[current] = selected; return n; });
          if (selected === q.ans) setScore(s => s + 1);
        }}>Kiểm tra</button>
      ) : (
        <button type="button" className="go" onClick={() => { if (current < questions.length - 1) { setCurrent(c => c + 1); setSelected(null); setSubmitted(false); } else setFinished(true); }}>
          {current < questions.length - 1 ? "Câu tiếp →" : "Xem kết quả"}
        </button>
      )}
    </PlayBar>}
  </>;
};

const ResultActions = ({ onRetry, onExit, tabs }: { onRetry: () => void; onExit: () => void; tabs: ReactNode }) => <>
  <div className="fin__acts">
    <button type="button" className="go" onClick={onRetry}>Làm lại</button>
    <button type="button" className="ghost" onClick={onExit}>Chọn chủ đề khác</button>
  </div>
  {tabs}
</>;

const TextInputSection = ({ questions, instruction, reviewMode, onStartTimer, onDone, onExit, tabs }: SectionProps & { questions: { q: string; answer: string[] }[] }) => {
  const [current, setCurrent] = useState(0);
  const [input, setInput] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [userAnswers, setUserAnswers] = useState<{ input: string; correct: boolean }[]>([]);
  const autoAdvanceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const q = questions[current];
  const isCorrect = q.answer.some(a => matchAnswer(input, [a]));
  useLayoutEffect(() => { onDone(finished); }, [finished, onDone]);
  useScrollTop(`${current}:${finished}`);

  // Listen for time-up event
  useEffect(() => {
    const handler = () => {
      if (finished) return;
      let s = 0;
      userAnswers.forEach(a => { if (a.correct) s++; });
      setScore(s);
      setFinished(true);
    };
    window.addEventListener("quiz-time-up", handler);
    return () => window.removeEventListener("quiz-time-up", handler);
  }, [finished, userAnswers]);

  // Cleanup
  useEffect(() => {
    return () => { if (autoAdvanceRef.current) clearTimeout(autoAdvanceRef.current); };
  }, []);

  const handleAfterSubmit = useCallback(() => {
    if (!input.trim()) return;
    const correct = q.answer.some(a => matchAnswer(input, [a]));
    setUserAnswers(prev => [...prev, { input: input.trim(), correct }]);
    if (correct) setScore(s => s + 1);
    setSubmitted(true);
    onStartTimer();

    if (autoAdvanceRef.current) clearTimeout(autoAdvanceRef.current);
    autoAdvanceRef.current = setTimeout(() => {
      if (current < questions.length - 1) {
        setCurrent(c => c + 1);
        setInput("");
        setSubmitted(false);
      } else {
        setFinished(true);
      }
    }, 500);
  }, [input, q, current, questions.length, onStartTimer]);

  const handleSubmit = () => {
    if (!input.trim()) return;
    if (reviewMode === "after") { handleAfterSubmit(); return; }
    setSubmitted(true);
    onStartTimer();
    const correct = q.answer.some(a => matchAnswer(input, [a]));
    setUserAnswers(prev => [...prev, { input: input.trim(), correct }]);
    if (correct) setScore(s => s + 1);
  };

  if (finished) {
    return (
      <Result score={score} total={questions.length}>
        <ResultActions onRetry={() => {
          setCurrent(0); setInput(""); setSubmitted(false); setScore(0); setFinished(false);
          setUserAnswers([]);
        }} onExit={onExit} tabs={tabs} />
        {reviewMode === "after" && userAnswers.length > 0 && (
          <TextReview rows={questions.map((qq, i) => ({ q: qq.q, input: userAnswers[i]?.input ?? "", correct: userAnswers[i]?.correct ?? false, answers: qq.answer.slice(0, 1) }))} />
        )}
      </Result>
    );
  }

  return (
    <main className="stage">
      {tabs}
      <QuestionHead current={current} total={questions.length} />
      <TextView q={q.q} instruction={instruction} value={input} onChange={setInput} onSubmit={handleSubmit} submitted={submitted}
        reveal={reviewMode === "instant" && submitted} isCorrect={isCorrect} answer={q.answer[0]}
        nextLabel={current < questions.length - 1 ? "Câu tiếp →" : "Xem kết quả"}
        onNext={() => { if (current < questions.length - 1) { setCurrent(c => c + 1); setInput(""); setSubmitted(false); } else setFinished(true); }} />
    </main>
  );
};

export default Grade10GrammarPage;
