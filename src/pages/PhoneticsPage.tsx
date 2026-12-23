import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { loadSGKData } from "@/data/loader";
import type { VocabItem } from "@/data/types";
import { buildPhonetics, type PhoneticQuestion } from "@/lib/phonetics";
import { speakUS } from "@/lib/tts";
import { Answers, EndScreen, LearnPage, LoadingPage, LostPage, QuizScreen } from "./learnParts";

const PhoneticsPage = () => {
  const { gradeId } = useParams();
  const grade = Number(gradeId || 9);

  const [questions, setQuestions] = useState<PhoneticQuestion[]>([]);
  const [current, setCurrent] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [loading, setLoading] = useState(true);
  const [vocabulary, setVocabulary] = useState<VocabItem[]>([]);

  useEffect(() => {
    loadSGKData(grade).then((data) => {
      const allWords: VocabItem[] = [];
      Object.values(data.units).forEach((u) => allWords.push(...u.vocabulary));
      setVocabulary(allWords);
      setQuestions(buildPhonetics(allWords));
    }).catch(() => { /* báo «Chưa có bài ngữ âm» */ }).finally(() => setLoading(false));
  }, [grade]);

  const handleSelect = (idx: number) => {
    if (selected !== null) return;
    setSelected(idx);
    if (idx === questions[current].answer) setScore((s) => s + 1);
  };
  const next = () => {
    if (current < questions.length - 1) { setCurrent((c) => c + 1); setSelected(null); } else setFinished(true);
  };

  if (loading) return <LoadingPage />;

  const q = questions[current];

  if (finished) {
    return (
      <LearnPage title="Luyện ngữ âm">
        <EndScreen score={score} total={questions.length} title={score >= questions.length * 0.7 ? "Giỏi lắm!" : "Cố thêm chút nữa nhé!"}>
          <button type="button" className="go" onClick={() => { setQuestions(buildPhonetics(vocabulary)); setCurrent(0); setSelected(null); setScore(0); setFinished(false); }}>Luyện lại</button>
        </EndScreen>
      </LearnPage>
    );
  }
  if (!q) return <LostPage title="Chưa có bài ngữ âm" />;

  return (
    <QuizScreen kick="Luyện ngữ âm" index={current} total={questions.length}
      ask={q.kind === "stress" ? "Từ nào có trọng âm rơi vào chỗ khác?" : "Từ nào có phần gạch chân đọc khác?"}
      bottom={<button type="button" className="go" disabled={selected === null} onClick={next}>{selected === null ? "Em chọn một từ" : current < questions.length - 1 ? "Câu tiếp" : "Xem kết quả"}</button>}>
      <Answers opts={q.words.map((w) => w.en)} marks={q.words.map((w) => w.mark)} notes={q.words.map((w) => w.ipa)} selected={selected} ans={q.answer} reveal onPick={handleSelect} onSpeak={speakUS} />
    </QuizScreen>
  );
};

export default PhoneticsPage;
