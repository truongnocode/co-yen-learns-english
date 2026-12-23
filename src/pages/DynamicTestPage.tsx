import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { loadSGKData } from "@/data/loader";
import { bookGrade, type MCQuestion, type SGKData } from "@/data/types";
import { generateMixedTest, generateTest } from "@/lib/testGenerator";
import { analyzeDiagnostics, guessCategory, type QuestionResult } from "@/lib/diagnostics";
import { saveQuizResult, getProgress } from "@/lib/progress";
import { completeDailyTask } from "@/lib/daily";
import { speakUS } from "@/lib/tts";
import ExplanationBox from "@/components/ExplanationBox";
import ExamReport from "@/components/ExamReport";
import PageShell from "@/components/PageShell";
import QuizSettingsBar, { type ReviewMode } from "@/components/QuizSettingsBar";
import CountdownTimer from "@/components/CountdownTimer";
import ReviewAllAnswers from "@/components/ReviewAllAnswers";
import PageBack from "@/components/PageBack";
import { Answers, LoadingPage, LostPage, QuizScreen, SettingsButton } from "./learnParts";

const DynamicTestPage = () => {
  const { user, profile } = useAuth();
  const grade = profile?.grade || 6;

  const [data, setData] = useState<SGKData | null>(null);
  const [questions, setQuestions] = useState<MCQuestion[]>([]);
  const [current, setCurrent] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [loading, setLoading] = useState(true);

  // Settings
  const [questionCount, setQuestionCount] = useState(10);
  const [selectedUnits, setSelectedUnits] = useState<string[]>([]);
  const [reviewMode, setReviewMode] = useState<ReviewMode>("instant");
  const [timeLimit, setTimeLimit] = useState(0);

  useEffect(() => {
    loadSGKData(bookGrade(grade)).then(setData).catch(() => { /* báo ở dưới */ }).finally(() => setLoading(false));
  }, [grade]);

  const unitKeys = data ? Object.keys(data.units) : [];

  const startTest = () => {
    if (!data) return;
    const qs = selectedUnits.length > 0
      ? generateTest(data, selectedUnits, questionCount)
      : generateMixedTest(data, questionCount);
    setQuestions(qs);
    setAnswers(new Array(qs.length).fill(null));
    setCurrent(0);
    setSelected(null);
    setStarted(true);
  };

  useEffect(() => {
    if (started && !finished && questions[current]) speakUS(questions[current].q);
  }, [current, started, finished, questions]);

  const finishTest = useCallback((currentAnswers: (number | null)[]) => {
    setFinished(true);
    if (user) {
      const finalScore = currentAnswers.filter((a, i) => a === questions[i]?.ans).length;
      // One after the other: for a new pupil getProgress would otherwise write an empty document over the result.
      saveQuizResult(user.uid, grade, "dynamic", finalScore, questions.length)
        .then(() => getProgress(user.uid)).then(p => completeDailyTask(user.uid, "quizDone", p)).catch(() => {});
    }
  }, [user, questions, grade]);

  const handleSelect = (idx: number) => {
    if (selected !== null) return;
    setSelected(idx);
    const newAnswers = [...answers];
    newAnswers[current] = idx;
    setAnswers(newAnswers);

    if (reviewMode === "after") {
      setTimeout(() => {
        if (current < questions.length - 1) {
          setCurrent((c) => c + 1);
          setSelected(null);
        } else {
          finishTest(newAnswers);
        }
      }, 500);
    }
  };

  const handleNext = () => {
    if (current < questions.length - 1) { setCurrent((c) => c + 1); setSelected(null); }
    else {
      finishTest(answers);
    }
  };

  const handleTimeUp = useCallback(() => {
    setFinished(true);
    if (user) {
      const finalScore = answers.filter((a, i) => a === questions[i]?.ans).length;
      saveQuizResult(user.uid, grade, "dynamic", finalScore, questions.length)
        .then(() => getProgress(user.uid)).then(p => completeDailyTask(user.uid, "quizDone", p)).catch(() => {});
    }
  }, [user, answers, questions, grade]);

  // Build diagnostic report
  const getReport = () => {
    const results: QuestionResult[] = questions.map((q, i) => ({
      question: q.q,
      correct: answers[i] === q.ans,
      category: guessCategory(q.q),
    }));
    return analyzeDiagnostics(results);
  };

  if (loading) return <LoadingPage />;
  if (!data) return <LostPage title="Chưa mở được bài này. Em kiểm tra mạng, hoặc chọn bài khác nhé." />;

  // ─── Đang làm: mỗi màn một câu ───
  const q = questions[current];
  if (started && !finished && q) {
    const instant = reviewMode === "instant";
    return (
      <QuizScreen
        kick={`Tự tạo đề · Lớp ${grade}`}
        index={current}
        total={questions.length}
        ask={q.q}
        onSpeak={() => speakUS(q.q)}
        top={timeLimit > 0 && <CountdownTimer minutes={timeLimit} onTimeUp={handleTimeUp} started={started && !finished} />}
        bottom={instant && (
          <button type="button" className="go" onClick={handleNext} disabled={selected === null}>
            {selected === null ? "Em chọn một đáp án" : current < questions.length - 1 ? "Câu tiếp" : "Xem kết quả"}
          </button>
        )}
      >
        <Answers opts={q.opts} selected={selected} ans={q.ans} reveal={instant} onPick={handleSelect} />
        {selected !== null && instant && (
          <ExplanationBox
            explain={q.explain}
            isCorrect={selected === q.ans}
            correctAnswer={q.opts[q.ans]}
            correctIndex={q.ans}
            opts={q.opts}
            selectedIndex={selected}
          />
        )}
      </QuizScreen>
    );
  }

  return (
    <PageShell>
      <main className="nx-wrap">
        <PageBack />
        {finished ? (
          <>
            <h1 className="nx-title">Kết quả</h1>
            <div style={{ marginTop: 20 }}><ExamReport report={getReport()} /></div>
            {reviewMode === "after" && (
              <ReviewAllAnswers
                questions={questions.map((item, i) => ({
                  q: item.q,
                  opts: item.opts,
                  ans: item.ans,
                  explain: item.explain,
                  selected: answers[i],
                }))}
              />
            )}
            <div className="lp-center" style={{ marginTop: 30 }}>
              <button type="button" className="go" onClick={() => { setStarted(false); setFinished(false); setQuestions([]); }}>Làm đề mới</button>
            </div>
          </>
        ) : (
          <>
            <h1 className="nx-title">Tự tạo đề</h1>
            <p className="nx-lead">Câu hỏi lấy từ sách lớp {grade}.</p>

            <h2 className="lp-q">Mấy câu?</h2>
            <div className="pills lp-tabs lp-tabs--left">
              {[10, 20, 30].map((n) => (
                <button key={n} type="button" className={`pill ${questionCount === n ? "on" : ""}`} aria-pressed={questionCount === n} onClick={() => setQuestionCount(n)}>{n} câu</button>
              ))}
            </div>

            <h2 className="lp-q">Unit nào?<small>không chọn là lấy tất cả</small></h2>
            <div className="pills lp-tabs lp-tabs--left">
              {unitKeys.map((key) => {
                const isSelected = selectedUnits.includes(key);
                return (
                  <button key={key} type="button" className={`pill num ${isSelected ? "on" : ""}`} aria-pressed={isSelected} aria-label={`Unit ${key}`}
                    onClick={() => setSelectedUnits(isSelected ? selectedUnits.filter((k) => k !== key) : [...selectedUnits, key])}>{key}</button>
                );
              })}
            </div>

            <div className="flex items-center justify-center" style={{ marginTop: 40 }}>
              <button type="button" className="go" style={{ minWidth: 220, marginRight: 14 }} onClick={startTest}>Bắt đầu</button>
              <SettingsButton>
                <QuizSettingsBar reviewMode={reviewMode} onReviewModeChange={setReviewMode} timeLimit={timeLimit} onTimeLimitChange={setTimeLimit} />
              </SettingsButton>
            </div>
            <p className="lp-note lp-center">{reviewMode === "instant" ? "Xem đáp án từng câu" : "Xem đáp án khi nộp bài"} · {timeLimit > 0 ? `${timeLimit} phút` : "không hẹn giờ"}</p>
          </>
        )}
      </main>
    </PageShell>
  );
};

export default DynamicTestPage;
