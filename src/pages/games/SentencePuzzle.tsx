import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { loadSGKData } from "@/data/loader";
import type { MCQuestion } from "@/data/types";
import { Bulbs, EndScreen, GameActions, LearnPage, LoadingPage } from "../learnParts";

const TILE_COLORS = ["", "lp-tile--pink", "lp-tile--gold", "lp-tile--violet", "lp-tile--pine"];

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

interface PuzzleQ {
  sentence: string;
  words: string[];
  original: string;
}

const SentencePuzzle = () => {
  const { gradeId } = useParams();
  const grade = Number(gradeId || 6);

  const [puzzles, setPuzzles] = useState<PuzzleQ[]>([]);
  const [current, setCurrent] = useState(0);
  const [placed, setPlaced] = useState<string[]>([]);
  const [remaining, setRemaining] = useState<string[]>([]);
  const [status, setStatus] = useState<"playing" | "correct" | "wrong">("playing");
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSGKData(grade).then((data) => {
      // Use exercise questions as sentences to rearrange
      const allQ: MCQuestion[] = [];
      Object.values(data.units).forEach((u) => allQ.push(...u.exercises));

      // Pick questions that have reasonable answer options as sentences
      const picked = shuffle(allQ).slice(0, 8).map((q) => {
        const answer = q.opts[q.ans];
        const words = answer.split(/\s+/).filter(Boolean);
        return { sentence: q.q, words: shuffle(words), original: answer };
      });
      setPuzzles(picked);
    }).finally(() => setLoading(false));
  }, [grade]);

  useEffect(() => {
    if (puzzles[current]) {
      setPlaced([]);
      setRemaining([...puzzles[current].words]);
      setStatus("playing");
    }
  }, [current, puzzles]);

  const addWord = (word: string, idx: number) => {
    if (status !== "playing") return;
    setPlaced([...placed, word]);
    setRemaining(remaining.filter((_, i) => i !== idx));
  };

  const removeWord = (idx: number) => {
    if (status !== "playing") return;
    const word = placed[idx];
    setRemaining([...remaining, word]);
    setPlaced(placed.filter((_, i) => i !== idx));
  };

  const checkAnswer = () => {
    const answer = placed.join(" ");
    const correct = puzzles[current].original;
    if (answer.toLowerCase() === correct.toLowerCase()) {
      setStatus("correct");
      setScore((s) => s + 1);
    } else {
      setStatus("wrong");
    }
    setTimeout(() => {
      if (current < puzzles.length - 1) setCurrent((c) => c + 1);
      else setFinished(true);
    }, 1500);
  };

  if (loading) return <LoadingPage />;

  const p = puzzles[current];

  if (finished) return (
    <LearnPage title="Xếp câu">
      <EndScreen score={score} total={puzzles.length} title={score >= puzzles.length * 0.7 ? "Xếp khéo quá!" : "Cố thêm chút nữa nhé!"}>
        <GameActions onAgain={() => { setCurrent(0); setScore(0); setFinished(false); }} />
      </EndScreen>
    </LearnPage>
  );

  // Mỗi từ giữ một màu dù nằm ở khay hay ở câu.
  const color = (word: string) => TILE_COLORS[Math.max(0, p?.words.indexOf(word) ?? 0) % TILE_COLORS.length];
  const ready = remaining.length === 0 && status === "playing";

  return (
    <LearnPage title="Xếp câu" sub="Chạm từng từ theo đúng thứ tự">
      <div className="lp-body">
        {p && (
          <div className="lp-flow">
            <Bulbs total={puzzles.length} current={current} />
            <div className="lp-mid">
              <p className="ask" style={{ textAlign: "center" }}>{p.sentence}</p>

              <div className={`lp-slot ${status === "correct" ? "good" : status === "wrong" ? "bad" : ""}`} style={{ justifyContent: "center" }}>
                {placed.map((word, i) => (
                  <button key={`placed-${i}-${word}`} type="button" className={`lp-tile ${color(word)}`} onClick={() => removeWord(i)}>{word}</button>
                ))}
                {placed.length === 0 && <span className="dim font-semibold">Câu của em ở đây</span>}
              </div>

              <p className="lp-line" role="status">
                {status === "correct" ? <span className="text-success">Đúng rồi!</span> : status === "wrong" ? <>Đáp án: <span className="text-primary">{p.original}</span></> : null}
              </p>

              <div className="lp-bank">
                {remaining.map((word, i) => (
                  <button key={`rem-${i}-${word}`} type="button" className={`lp-tile ${color(word)}`} onClick={() => addWord(word, i)}>{word}</button>
                ))}
              </div>

              <div className="lp-center">
                <button type="button" className="go" style={{ minWidth: 220 }} onClick={checkAnswer} disabled={!ready}>Kiểm tra</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </LearnPage>
  );
};

export default SentencePuzzle;
