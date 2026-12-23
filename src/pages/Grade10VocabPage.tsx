import { useEffect, useState } from "react";
import { loadGrade10Vocab } from "@/data/loader";
import { type Grade10VocabData } from "@/data/types";
import PageShell from "@/components/PageShell";
import { type ReviewMode } from "@/components/QuizSettingsBar";
import CountdownTimer from "@/components/CountdownTimer";
import ReviewAllAnswers from "@/components/ReviewAllAnswers";
import { ListPage, TopicRow } from "@/components/grade10/lists";
import { McqView, PlayBar, PlayScreen, QuestionHead } from "@/components/grade10/play";
import { Result } from "@/components/grade10/result";
import { SettingsPills, SettingsSheet } from "@/components/grade10/settings";
import { useScrollTop } from "@/components/grade10/useScrollTop";
import { Waiting } from "@/noel/ui";

const Grade10VocabPage = () => {
  const [data, setData] = useState<Grade10VocabData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);
  const [current, setCurrent] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [finished, setFinished] = useState(false);
  const [reviewMode, setReviewMode] = useState<ReviewMode>("instant");
  const [timeLimit, setTimeLimit] = useState(0);
  const [quizStarted, setQuizStarted] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    loadGrade10Vocab().then(setData).catch(() => { /* báo «Không có dữ liệu» */ }).finally(() => setLoading(false));
  }, []);
  useScrollTop(`${selectedTopic}:${current}:${finished}`);

  if (loading) return <PageShell><Waiting /></PageShell>;
  if (!data) return <PageShell><Waiting>Không có dữ liệu.</Waiting></PageShell>;

  const topics = Object.entries(data);

  const resetQuiz = () => {
    setCurrent(0); setSelected(null); setSubmitted(false); setScore(0); setAnswers([]); setFinished(false); setQuizStarted(false);
  };

  if (!selectedTopic) {
    return (
      <ListPage title="Từ vựng vào 10" lead={`${topics.length} chủ đề. Chọn một chủ đề để luyện.`}>
        <div className="rowlist">
          {topics.map(([key, topic], i) => (
            <TopicRow key={key} index={i} name={topic.name} note={`${topic.questions.length} câu`}
              onClick={() => { setSelectedTopic(key); resetQuiz(); setAnswers(new Array(topic.questions.length).fill(null)); }} />
          ))}
        </div>
      </ListPage>
    );
  }

  const topic = data[selectedTopic];
  const questions = topic.questions;
  const q = questions[current];

  // Compute score from answers array (for "after" mode and onTimeUp)
  const computeScoreFromAnswers = (ans: (number | null)[]) => {
    return ans.reduce<number>((s, a, i) => s + (a === questions[i]?.ans ? 1 : 0), 0);
  };

  const handleTimeUp = () => {
    const finalScore = computeScoreFromAnswers(answers);
    setScore(finalScore);
    setFinished(true);
  };

  if (finished) {
    const total = questions.length;
    // Build review questions for "after" mode
    const reviewQuestions = reviewMode === "after" ? questions.map((question, i) => ({
      q: question.q,
      opts: question.opts,
      ans: question.ans,
      explain: question.explain,
      selected: answers[i] ?? null,
    })) : [];

    return (
      <PlayScreen night onExit={() => setSelectedTopic(null)}>
        <Result score={score} total={total} note={topic.name}>
          <div className="fin__acts">
            <button type="button" className="go" onClick={() => { resetQuiz(); setAnswers(new Array(total).fill(null)); }}>Làm lại</button>
            <button type="button" className="ghost" onClick={() => setSelectedTopic(null)}>Chọn chủ đề khác</button>
          </div>
          {reviewMode === "after" && <div className="g10-wide"><ReviewAllAnswers questions={reviewQuestions} /></div>}
        </Result>
      </PlayScreen>
    );
  }

  const handleSelect = (idx: number) => {
    if (reviewMode === "instant") {
      if (submitted) return;
      setSelected(idx);
    } else {
      // "after" mode: select, highlight, auto-advance
      if (selected !== null) return; // already selected
      setSelected(idx);
      const newAnswers = [...answers]; newAnswers[current] = idx; setAnswers(newAnswers);
      setTimeout(() => {
        if (current < questions.length - 1) {
          setCurrent(c => c + 1);
          setSelected(null);
        } else {
          // Last question - compute score and finish
          const finalScore = newAnswers.reduce<number>((s, a, i) => s + (a === questions[i]?.ans ? 1 : 0), 0);
          setScore(finalScore);
          setFinished(true);
        }
      }, 500);
    }
  };

  const handleSubmit = () => {
    if (selected === null) return;
    setSubmitted(true);
    const newAnswers = [...answers]; newAnswers[current] = selected; setAnswers(newAnswers);
    if (selected === q.ans) setScore(s => s + 1);
  };
  const handleNext = () => {
    if (current < questions.length - 1) { setCurrent(c => c + 1); setSelected(null); setSubmitted(false); }
    else { setFinished(true); }
  };

  // Settings can change until the pupil touches the first question.
  const showSettings = current === 0 && !submitted && !quizStarted;

  return (
    <PlayScreen title={topic.name} onExit={() => setSelectedTopic(null)} exitLabel="Chọn chủ đề khác"
      timer={timeLimit > 0 && quizStarted ? <CountdownTimer minutes={timeLimit} onTimeUp={handleTimeUp} started={quizStarted} /> : undefined}>
      <main className="stage">
        <QuestionHead current={current} total={questions.length} />
        <McqView q={q.q} opts={q.opts} ans={q.ans} explain={q.explain} selected={selected} submitted={submitted} reviewMode={reviewMode}
          onPick={idx => { if (!quizStarted) setQuizStarted(true); handleSelect(idx); }} />
        {showSettings && <SettingsPills reviewMode={reviewMode} timeLimit={timeLimit} onOpen={() => setSettingsOpen(true)} />}
      </main>
      {reviewMode === "instant" && <PlayBar>
        {!submitted
          ? <button type="button" className="go" onClick={() => { if (!quizStarted) setQuizStarted(true); handleSubmit(); }} disabled={selected === null}>Kiểm tra</button>
          : <button type="button" className="go" onClick={handleNext}>{current < questions.length - 1 ? "Câu tiếp →" : "Xem kết quả"}</button>}
      </PlayBar>}
      <SettingsSheet open={settingsOpen} onOpenChange={setSettingsOpen} reviewMode={reviewMode} onReviewModeChange={setReviewMode} timeLimit={timeLimit} onTimeLimitChange={setTimeLimit} />
    </PlayScreen>
  );
};

export default Grade10VocabPage;
