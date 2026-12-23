import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Volume2 } from "lucide-react";
import { loadSGKData } from "@/data/loader";
import { bookGrade, type VocabItem } from "@/data/types";
import { speakUS } from "@/lib/tts";
import { Answers, Bulbs, EndScreen, GameActions, LearnPage, LoadingPage, LostPage } from "../learnParts";

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

interface Question {
  word: VocabItem;
  options: string[];
  correctIdx: number;
}

const ListenChooseGame = () => {
  const { gradeId } = useParams();
  const navigate = useNavigate();
  const grade = Number(gradeId || 6);

  const [questions, setQuestions] = useState<Question[]>([]);
  const [current, setCurrent] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSGKData(bookGrade(grade)).then((data) => {
      const allWords: VocabItem[] = [];
      Object.values(data.units).forEach((u) => allWords.push(...u.vocabulary));
      const picked = shuffle(allWords).slice(0, 10);

      const qs: Question[] = picked.map((word) => {
        const others = shuffle(allWords.filter((w) => w.en !== word.en)).slice(0, 3);
        const options = shuffle([word.vi, ...others.map((o) => o.vi)]);
        return { word, options, correctIdx: options.indexOf(word.vi) };
      });
      setQuestions(qs);
    }).catch(() => { /* báo ở dưới */ }).finally(() => setLoading(false));
  }, [grade]);

  // Auto-speak
  useEffect(() => {
    if (!loading && !finished && questions[current]) {
      speakUS(questions[current].word.en);
    }
  }, [current, loading, finished, questions]);

  const handleSelect = (idx: number) => {
    if (selected !== null) return;
    setSelected(idx);
    if (idx === questions[current].correctIdx) setScore((s) => s + 1);
    setTimeout(() => {
      if (current < questions.length - 1) { setCurrent((c) => c + 1); setSelected(null); }
      else setFinished(true);
    }, 1000);
  };

  if (loading) return <LoadingPage />;
  if (!questions.length) return <LostPage title="Chưa mở được bài này. Em kiểm tra mạng, hoặc chọn bài khác nhé." />;

  const q = questions[current];

  if (finished) return (
    <LearnPage title="Nghe chọn nghĩa">
      <EndScreen score={score} total={questions.length} title={score >= questions.length * 0.7 ? "Tai thính quá!" : "Cố thêm chút nữa nhé!"}>
        <GameActions onAgain={() => { setCurrent(0); setSelected(null); setScore(0); setFinished(false); }} />
      </EndScreen>
    </LearnPage>
  );

  return (
    <LearnPage title="Nghe rồi chọn">
      {/* Đổi kiểu: nghĩa ↔ tranh */}
      <div className="pills lp-tabs" role="group" aria-label="Kiểu chơi">
        <button type="button" className="pill on" aria-pressed="true">Chọn nghĩa</button>
        <button type="button" className="pill" aria-pressed="false" onClick={() => navigate(`/practice/listen-picture/${grade}`, { replace: true })}>Chọn tranh</button>
      </div>
      <div className="lp-body">
        {q && (
          <div className="lp-flow">
            <Bulbs total={questions.length} current={current} />
            <div className="lp-mid">
              <button type="button" className="lp-orb" onClick={() => speakUS(q.word.en)}>
                <span className="orb"><Volume2 aria-hidden /></span>Nghe lại
              </button>
              <Answers opts={q.options} selected={selected} ans={q.correctIdx} reveal onPick={handleSelect} />
            </div>
          </div>
        )}
      </div>
    </LearnPage>
  );
};

export default ListenChooseGame;
