import { useEffect, useState } from "react";
import { loadGrade10Reading, loadGrade10Writing } from "@/data/loader";
import { type MCQuestion, type Grade10WritingData } from "@/data/types";
import PageShell from "@/components/PageShell";
import { type ReviewMode } from "@/components/QuizSettingsBar";
import CountdownTimer from "@/components/CountdownTimer";
import ReviewAllAnswers from "@/components/ReviewAllAnswers";
import { ListPage, TopicRow } from "@/components/grade10/lists";
import { McqView, PlayBar, PlayScreen, QuestionHead, TextView } from "@/components/grade10/play";
import { Result, TextReview } from "@/components/grade10/result";
import { SettingsSheet, type QuizSettings } from "@/components/grade10/settings";
import { useScrollTop } from "@/components/grade10/useScrollTop";
import { matchAnswer } from "@/lib/answerMatch";
import { compactExamInstruction } from "@/lib/compactExamContent";
import { Waiting } from "@/noel/ui";

// Shape of public/data/grade10_reading.json (loader returns it untyped).
interface ReadingExerciseItem {
  title?: string;
  instruction?: string;
  passage?: string;
  questions: MCQuestion[];
}
interface Grade10ReadingData {
  signs?: Record<string, ReadingExerciseItem>;
  cloze?: ReadingExerciseItem[];
  comprehension?: ReadingExerciseItem[];
}

interface QuizProps {
  title: string;
  instruction?: string;
  onExit: () => void;
  settings: QuizSettings;
}

const MCQQuiz = ({ questions, passage, title, instruction, onExit, settings }: QuizProps & { questions: MCQuestion[]; passage?: string }) => {
  const { reviewMode, timeLimit } = settings;
  const [current, setCurrent] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [answers, setAnswers] = useState<(number | null)[]>(new Array(questions.length).fill(null));
  const [quizStarted, setQuizStarted] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const q = questions[current];
  useScrollTop(`${current}:${finished}`);

  const computeScoreFromAnswers = (ans: (number | null)[]) => {
    return ans.reduce<number>((s, a, i) => s + (a === questions[i]?.ans ? 1 : 0), 0);
  };

  const handleTimeUp = () => {
    const finalScore = computeScoreFromAnswers(answers);
    setScore(finalScore);
    setFinished(true);
  };

  const handleRetry = () => {
    setCurrent(0); setSelected(null); setSubmitted(false); setScore(0); setFinished(false);
    setAnswers(new Array(questions.length).fill(null)); setQuizStarted(false);
  };

  if (finished) {
    const reviewQuestions = reviewMode === "after" ? questions.map((question, i) => ({
      q: question.q,
      opts: question.opts,
      ans: question.ans,
      explain: question.explain,
      selected: answers[i] ?? null,
      sign: question.sign,
    })) : [];

    return (
      <PlayScreen night onExit={onExit}>
        <Result score={score} total={questions.length} note={title}>
          <ResultActions onRetry={handleRetry} onExit={onExit} />
          {reviewMode === "after" && <div className="g10-wide"><ReviewAllAnswers questions={reviewQuestions} /></div>}
        </Result>
      </PlayScreen>
    );
  }

  const handleSelect = (idx: number) => {
    if (!quizStarted) setQuizStarted(true);
    if (reviewMode === "instant") {
      if (submitted) return;
      setSelected(idx);
    } else {
      // "after" mode: select, highlight, auto-advance
      if (selected !== null) return;
      setSelected(idx);
      const newAnswers = [...answers]; newAnswers[current] = idx; setAnswers(newAnswers);
      setTimeout(() => {
        if (current < questions.length - 1) {
          setCurrent(c => c + 1);
          setSelected(null);
        } else {
          const finalScore = newAnswers.reduce<number>((s, a, i) => s + (a === questions[i]?.ans ? 1 : 0), 0);
          setScore(finalScore);
          setFinished(true);
        }
      }, 500);
    }
  };

  return (
    <PlayScreen title={title} onExit={onExit} onSettings={() => setSettingsOpen(true)}
      timer={timeLimit > 0 && quizStarted ? <CountdownTimer minutes={timeLimit} onTimeUp={handleTimeUp} started={quizStarted} /> : undefined}>
      <main className={`stage ${passage ? "stage--read" : ""}`}>
        <QuestionHead current={current} total={questions.length} />
        <McqView q={q.q || "Chọn từ đúng cho chỗ trống này."} instruction={instruction && compactExamInstruction(instruction)} opts={q.opts} ans={q.ans} explain={q.explain} sign={q.sign}
          passage={passage} passageTitle={title} selected={selected} submitted={submitted} reviewMode={reviewMode} onPick={handleSelect} />
      </main>
      {reviewMode === "instant" && <PlayBar>
        {!submitted ? (
          <button type="button" className="go" disabled={selected === null} onClick={() => { if (selected === null) return; if (!quizStarted) setQuizStarted(true); setSubmitted(true); const newAnswers = [...answers]; newAnswers[current] = selected; setAnswers(newAnswers); if (selected === q.ans) setScore(s => s + 1); }}>Kiểm tra</button>
        ) : (
          <button type="button" className="go" onClick={() => { if (current < questions.length - 1) { setCurrent(c => c + 1); setSelected(null); setSubmitted(false); } else setFinished(true); }}>
            {current < questions.length - 1 ? "Câu tiếp →" : "Xem kết quả"}
          </button>
        )}
      </PlayBar>}
      <SettingsSheet open={settingsOpen} onOpenChange={setSettingsOpen} {...settings} />
    </PlayScreen>
  );
};

const ResultActions = ({ onRetry, onExit }: { onRetry: () => void; onExit: () => void }) => (
  <div className="fin__acts">
    <button type="button" className="go" onClick={onRetry}>Làm lại</button>
    <button type="button" className="ghost" onClick={onExit}>Chọn bài khác</button>
  </div>
);

const TextInputExercise = ({ questions, title, instruction = "", onExit, settings }: QuizProps & { questions: { q: string; answer: string[] }[] }) => {
  const { reviewMode } = settings;
  const [current, setCurrent] = useState(0);
  const [input, setInput] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [userAnswers, setUserAnswers] = useState<string[]>(new Array(questions.length).fill(""));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const q = questions[current];
  const isCorrect = q.answer.some(a => matchAnswer(input, [a]));
  useScrollTop(`${current}:${finished}`);

  const handleSubmitAnswer = () => {
    if (!input.trim()) return;
    const correct = q.answer.some(a => matchAnswer(input, [a]));
    const newUserAnswers = [...userAnswers]; newUserAnswers[current] = input; setUserAnswers(newUserAnswers);

    if (reviewMode === "after") {
      if (correct) setScore(s => s + 1);
      // Auto-advance without feedback
      setTimeout(() => {
        if (current < questions.length - 1) {
          setCurrent(c => c + 1);
          setInput("");
        } else {
          setFinished(true);
        }
      }, 500);
    } else {
      setSubmitted(true);
      if (correct) setScore(s => s + 1);
    }
  };

  const handleRetry = () => {
    setCurrent(0); setInput(""); setSubmitted(false); setScore(0); setFinished(false);
    setUserAnswers(new Array(questions.length).fill(""));
  };

  if (finished) {
    return (
      <PlayScreen night onExit={onExit}>
        <Result score={score} total={questions.length} note={title}>
          <ResultActions onRetry={handleRetry} onExit={onExit} />
          {reviewMode === "after" && <TextReview rows={questions.map((question, i) => {
            const userAns = userAnswers[i] || "";
            return { q: question.q, input: userAns, correct: question.answer.some(a => matchAnswer(userAns, [a])), answers: question.answer.slice(0, 1) };
          })} />}
        </Result>
      </PlayScreen>
    );
  }

  return (
    <PlayScreen title={title} onExit={onExit} onSettings={() => setSettingsOpen(true)}>
      <main className="stage">
        <QuestionHead current={current} total={questions.length} />
        <TextView q={q.q} instruction={instruction} value={input} onChange={setInput} onSubmit={handleSubmitAnswer} submitted={submitted}
          reveal={reviewMode === "instant" && submitted} isCorrect={isCorrect} answer={q.answer[0]}
          nextLabel={current < questions.length - 1 ? "Câu tiếp →" : "Xem kết quả"}
          onNext={() => { if (current < questions.length - 1) { setCurrent(c => c + 1); setInput(""); setSubmitted(false); } else setFinished(true); }} />
      </main>
      <SettingsSheet open={settingsOpen} onOpenChange={setSettingsOpen} {...settings} />
    </PlayScreen>
  );
};

const Grade10ReadingPage = () => {
  const [readingData, setReadingData] = useState<Grade10ReadingData | null>(null);
  const [writingData, setWritingData] = useState<Grade10WritingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeSection, setActiveSection] = useState<string | null>(null);
  // null = đang ở danh sách bài của dạng này.
  const [activeSubIdx, setActiveSubIdx] = useState<number | null>(null);
  const [reviewMode, setReviewMode] = useState<ReviewMode>("instant");
  const [timeLimit, setTimeLimit] = useState(0);

  useEffect(() => {
    Promise.all([loadGrade10Reading(), loadGrade10Writing()])
      .then(([r, w]) => { setReadingData(r as Grade10ReadingData); setWritingData(w); })
      .catch(() => { /* báo «Chưa có bài nào» */ })
      .finally(() => setLoading(false));
  }, []);
  useScrollTop(`${activeSection}:${activeSubIdx}`);

  if (loading) return <PageShell><Waiting /></PageShell>;

  const signs = Object.values(readingData?.signs ?? {});
  const sections = [
    { key: "signs", label: "Đọc biển báo", desc: `${signs.reduce((sum, ex) => sum + (ex.questions?.length || 0), 0)} câu` },
    { key: "cloze", label: "Điền từ vào đoạn văn", desc: `${readingData?.cloze?.length || 0} đoạn` },
    { key: "comprehension", label: "Đọc hiểu", desc: `${readingData?.comprehension?.length || 0} bài` },
    { key: "letterArranging", label: "Sắp xếp thư, email", desc: `${writingData?.letterArranging?.questions?.length || 0} câu` },
    { key: "paragraphArranging", label: "Sắp xếp đoạn văn", desc: `${writingData?.paragraphArranging?.questions?.length || 0} câu` },
    { key: "sentenceArranging", label: "Sắp xếp câu", desc: `${writingData?.sentenceArranging?.questions?.length || 0} câu` },
    { key: "sentenceRewriting", label: "Viết lại câu", desc: `${writingData?.sentenceRewriting?.questions?.length || 0} câu` },
  ];

  if (!activeSection) {
    return (
      <ListPage title="Đọc và viết" lead="Chọn một dạng bài để luyện.">
        <div className="rowlist">
          {sections.map((sec, i) => <TopicRow key={sec.key} index={i} name={sec.label} note={sec.desc} onClick={() => { setActiveSection(sec.key); setActiveSubIdx(null); }} />)}
        </div>
      </ListPage>
    );
  }

  const label = sections.find(s => s.key === activeSection)?.label || "";
  const settings: QuizSettings = { reviewMode, onReviewModeChange: setReviewMode, timeLimit, onTimeLimitChange: setTimeLimit };
  const toSections = () => setActiveSection(null);

  // Dạng đọc có nhiều bài: chọn bài trước rồi mới làm.
  const items: ReadingExerciseItem[] | null = activeSection === "signs" ? signs : activeSection === "cloze" ? readingData?.cloze ?? [] : activeSection === "comprehension" ? readingData?.comprehension ?? [] : null;
  if (items) {
    const index = items.length === 1 ? 0 : activeSubIdx;
    const item = index === null ? undefined : items[index];
    if (index === null || !item) {
      return (
        <ListPage title={label} lead={items.length ? "Chọn một bài." : "Chưa có bài nào."} onBack={toSections}>
          <div className="rowlist">
            {items.map((it, i) => <TopicRow key={i} index={i} name={it.title || `${activeSection === "signs" ? "Phần" : "Bài"} ${i + 1}`} note={`${it.questions.length} câu`} onClick={() => setActiveSubIdx(i)} />)}
          </div>
        </ListPage>
      );
    }
    return <MCQQuiz key={`${index}-${reviewMode}`} title={item.title || (activeSection === "signs" ? `${label} · Phần ${index + 1}` : `${label} · Bài ${index + 1}`)}
      instruction={item.passage ? item.instruction : undefined} passage={item.passage} questions={item.questions} settings={settings}
      onExit={() => { if (items.length === 1) toSections(); else setActiveSubIdx(null); }} />;
  }

  if (activeSection === "letterArranging" || activeSection === "paragraphArranging") {
    const sec = writingData?.[activeSection];
    if (sec) return <MCQQuiz key={reviewMode} title={label} instruction={sec.instruction} questions={sec.questions} settings={settings} onExit={toSections} />;
  }
  if (activeSection === "sentenceArranging" || activeSection === "sentenceRewriting") {
    const sec = writingData?.[activeSection];
    if (sec) return <TextInputExercise key={reviewMode} title={label} instruction={sec.instruction} questions={sec.questions} settings={settings} onExit={toSections} />;
  }
  return <ListPage title={label} lead="Chưa có bài nào." onBack={toSections}>{null}</ListPage>;
};

export default Grade10ReadingPage;
