import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useMemo, useState, useCallback } from "react";
import { loadSGKData } from "@/data/loader";
import { type SGKUnit } from "@/data/types";
import { useAuth } from "@/contexts/AuthContext";
import { saveQuizResult, getProgress } from "@/lib/progress";
import { completeDailyTask } from "@/lib/daily";
import { speakUS } from "@/lib/tts";
import ExplanationBox from "@/components/ExplanationBox";
import QuizSettingsBar, { type ReviewMode } from "@/components/QuizSettingsBar";
import CountdownTimer from "@/components/CountdownTimer";
import ReviewAllAnswers from "@/components/ReviewAllAnswers";
import { Answers, EndScreen, LearnPage, LoadingPage, LostPage, QuizScreen, SettingsButton } from "./learnParts";

const ExercisesPage = () => {
  const { gradeId, unitKey } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const grade = Number(gradeId);
  const [unit, setUnit] = useState<SGKUnit | null>(null);
  const [loading, setLoading] = useState(true);
  const [current, setCurrent] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [finished, setFinished] = useState(false);
  const [reviewMode, setReviewMode] = useState<ReviewMode>("instant");
  const [timeLimit, setTimeLimit] = useState(0);

  useEffect(() => {
    loadSGKData(grade).then(data => {
      const u = data.units[unitKey!];
      if (u) { setUnit(u); setAnswers(new Array(u.exercises.length).fill(null)); }
    }).catch(() => { /* báo «Không tìm thấy bài học» */ }).finally(() => setLoading(false));
  }, [grade, unitKey]);

  const exercises = useMemo(() => unit?.exercises || [], [unit]);
  const q = exercises[current];

  // Auto-read the question
  useEffect(() => {
    if (q && !finished && !loading) speakUS(q.q);
  }, [current, q, finished, loading]);

  // Hooks must run unconditionally — keep these above the early returns below.
  const finishQuiz = useCallback((currentAnswers: (number | null)[]) => {
    setFinished(true);
    if (user) {
      const finalScore = currentAnswers.filter((a, i) => a === exercises[i]?.ans).length;
      // One after the other: for a new pupil getProgress would otherwise write an empty document over the result.
      saveQuizResult(user.uid, grade, unitKey!, finalScore, exercises.length)
        .then(() => getProgress(user.uid)).then(p => completeDailyTask(user.uid, "quizDone", p)).catch(() => {});
    }
  }, [user, exercises, grade, unitKey]);

  const handleTimeUp = useCallback(() => {
    setFinished(true);
    if (user) {
      const finalScore = answers.filter((a, i) => a === exercises[i]?.ans).length;
      saveQuizResult(user.uid, grade, unitKey!, finalScore, exercises.length)
        .then(() => getProgress(user.uid)).then(p => completeDailyTask(user.uid, "quizDone", p)).catch(() => {});
    }
  }, [user, answers, exercises, grade, unitKey]);

  if (loading) return <LoadingPage />;
  if (!unit) return <LostPage title="Không tìm thấy bài học" />;

  const score = answers.filter((a, i) => a === exercises[i].ans).length;

  const handleSelect = (idx: number) => {
    if (selected !== null) return;
    setSelected(idx);
    const newAnswers = [...answers];
    newAnswers[current] = idx;
    setAnswers(newAnswers);

    if (reviewMode === "after") {
      setTimeout(() => {
        if (current < exercises.length - 1) {
          setCurrent(c => c + 1);
          setSelected(null);
        } else {
          finishQuiz(newAnswers);
        }
      }, 500);
    }
  };

  const handleNext = () => {
    if (current < exercises.length - 1) { setCurrent(c => c + 1); setSelected(null); }
    else {
      finishQuiz(answers);
    }
  };

  if (finished) {
    const isGood = score >= exercises.length * 0.7;
    return (
      <LearnPage title="Bài tập" sub={`Unit ${unitKey} · ${unit.title}`}>
        <EndScreen score={score} total={exercises.length} title={isGood ? "Giỏi lắm!" : "Cố thêm chút nữa nhé!"}>
          <button type="button" className="go" onClick={() => { setCurrent(0); setSelected(null); setAnswers(new Array(exercises.length).fill(null)); setFinished(false); }}>Làm lại</button>
          <button type="button" className="ghost" onClick={() => navigate(-1)}>Quay lại</button>
        </EndScreen>
        {reviewMode === "after" && (
          <ReviewAllAnswers
            questions={exercises.map((ex, i) => ({
              q: ex.q,
              opts: ex.opts,
              ans: ex.ans,
              explain: ex.explain,
              selected: answers[i],
            }))}
          />
        )}
      </LearnPage>
    );
  }

  const instant = reviewMode === "instant";
  return (
    <QuizScreen
      kick={`Unit ${unitKey} · ${unit.title}`}
      index={current}
      total={exercises.length}
      ask={q.q}
      onSpeak={() => speakUS(q.q)}
      top={<>
        {timeLimit > 0 && <CountdownTimer minutes={timeLimit} onTimeUp={handleTimeUp} started={!finished} />}
        {current === 0 && selected === null && (
          <SettingsButton>
            <QuizSettingsBar reviewMode={reviewMode} onReviewModeChange={setReviewMode} timeLimit={timeLimit} onTimeLimitChange={setTimeLimit} />
          </SettingsButton>
        )}
      </>}
      bottom={instant && (
        <button type="button" className="go" onClick={handleNext} disabled={selected === null}>
          {selected === null ? "Em chọn một đáp án" : current < exercises.length - 1 ? "Câu tiếp" : "Xem kết quả"}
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
};

export default ExercisesPage;
