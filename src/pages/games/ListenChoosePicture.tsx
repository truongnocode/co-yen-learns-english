import { useState, useEffect, type CSSProperties } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Volume2 } from "lucide-react";
import { loadSGKData } from "@/data/loader";
import type { VocabItem } from "@/data/types";
import { filterWithEmoji } from "@/data/emojiMap";
import { speakUS } from "@/lib/tts";
import { Bulbs, EndScreen, GameActions, LearnPage, LoadingPage, LostPage } from "../learnParts";

/** Màu bốn ô tranh. */
const TILES = [["#FFD45E", "#C08300"], ["#8BE6FF", "#2497BC"], ["#FFA3CF", "#CC3D82"], ["#C3AEFF", "#7353DE"]]
  .map(([c, d]) => ({ "--c": c, "--cd": d }) as CSSProperties);

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

interface EmojiWord {
  en: string;
  vi: string;
  emoji: string;
}

interface Question {
  word: EmojiWord;
  options: EmojiWord[];
  correctIdx: number;
}

const ListenChoosePicture = () => {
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
    const effectiveGrade = grade === 10 ? 9 : grade;
    loadSGKData(effectiveGrade)
      .then((data) => {
        const allWords: VocabItem[] = [];
        Object.values(data.units).forEach((u) => allWords.push(...u.vocabulary));
        const withEmoji = filterWithEmoji(allWords);
        const picked = shuffle(withEmoji).slice(0, 10);

        const qs: Question[] = picked.map((word) => {
          const others = shuffle(withEmoji.filter((w) => w.en !== word.en)).slice(0, 3);
          const options = shuffle([word, ...others]);
          return { word, options, correctIdx: options.findIndex((o) => o.en === word.en) };
        });
        setQuestions(qs);
      })
      .catch(() => { /* báo ở dưới */ })
      .finally(() => setLoading(false));
  }, [grade]);

  // Auto-speak on question change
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
      if (current < questions.length - 1) {
        setCurrent((c) => c + 1);
        setSelected(null);
      } else {
        setFinished(true);
      }
    }, 1000);
  };

  const restart = () => {
    setCurrent(0);
    setSelected(null);
    setScore(0);
    setFinished(false);
  };

  if (loading) return <LoadingPage />;
  if (!questions.length) return <LostPage title="Chưa mở được bài này. Em kiểm tra mạng, hoặc chọn bài khác nhé." />;

  const q = questions[current];

  if (finished) return (
    <LearnPage title="Nghe chọn tranh">
      <EndScreen score={score} total={questions.length} title={score >= questions.length * 0.7 ? "Tai thính quá!" : "Cố thêm chút nữa nhé!"} text={<b>+{score * 10} điểm</b>}>
        <GameActions onAgain={restart} />
      </EndScreen>
    </LearnPage>
  );

  return (
    <LearnPage title="Nghe rồi chọn">
      {/* Đổi kiểu: nghĩa ↔ tranh */}
      <div className="pills lp-tabs" role="group" aria-label="Kiểu chơi">
        <button type="button" className="pill" aria-pressed="false" onClick={() => navigate(`/practice/listen/${grade}`, { replace: true })}>Chọn nghĩa</button>
        <button type="button" className="pill on" aria-pressed="true">Chọn tranh</button>
      </div>
      <div className="lp-body">
        {q && (
          <div className="lp-flow">
            <Bulbs total={questions.length} current={current} />
            <div className="lp-mid">
              <button type="button" className="lp-orb" onClick={() => speakUS(q.word.en)}>
                <span className="orb"><Volume2 aria-hidden /></span>Nghe lại
              </button>
              <div className="lp-pics">
                {q.options.map((opt, i) => {
                  const isCorrect = i === q.correctIdx;
                  const isSelected = selected === i;
                  const state = selected === null ? "" : isCorrect ? "right" : isSelected ? "wrong" : "off";
                  return (
                    <button key={i} type="button" className={state} style={TILES[i % 4]} onClick={() => handleSelect(i)} aria-label={selected === null ? `Tranh ${i + 1}` : opt.en}>
                      <span>{opt.emoji}</span>
                      {selected !== null && (isCorrect || isSelected) && <span>{opt.en}</span>}
                    </button>
                  );
                })}
              </div>
              <p className="lp-note lp-center">{current > 0 && <>Đúng <b>{score}/{current}</b></>}</p>
            </div>
          </div>
        )}
      </div>
    </LearnPage>
  );
};

export default ListenChoosePicture;
