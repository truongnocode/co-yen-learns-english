import { useState, useEffect, useCallback } from "react";
import { useParams } from "react-router-dom";
import { Check, Timer } from "lucide-react";
import { loadSGKData } from "@/data/loader";
import { bookGrade, type VocabItem } from "@/data/types";
import { EndScreen, GameActions, LearnPage, LoadingPage, LostPage } from "../learnParts";

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const WordMatchGame = () => {
  const { gradeId } = useParams();
  const grade = Number(gradeId || 6);

  const [words, setWords] = useState<VocabItem[]>([]);
  const [enOrder, setEnOrder] = useState<number[]>([]);
  const [viOrder, setViOrder] = useState<number[]>([]);
  const [selectedEn, setSelectedEn] = useState<number | null>(null);
  const [selectedVi, setSelectedVi] = useState<number | null>(null);
  const [matched, setMatched] = useState<Set<number>>(new Set());
  const [wrong, setWrong] = useState<[number, number] | null>(null);
  const [timer, setTimer] = useState(0);
  const [finished, setFinished] = useState(false);
  const [loading, setLoading] = useState(true);

  // Load random 6 words
  useEffect(() => {
    loadSGKData(bookGrade(grade)).then((data) => {
      const allWords: VocabItem[] = [];
      Object.values(data.units).forEach((u) => allWords.push(...u.vocabulary));
      const picked = shuffle(allWords).slice(0, 6);
      setWords(picked);
      setEnOrder(shuffle([0, 1, 2, 3, 4, 5]));
      setViOrder(shuffle([0, 1, 2, 3, 4, 5]));
    }).catch(() => { /* báo ở dưới */ }).finally(() => setLoading(false));
  }, [grade]);

  // Timer
  useEffect(() => {
    if (loading || finished) return;
    const t = setInterval(() => setTimer((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [loading, finished]);

  const checkMatch = useCallback((enIdx: number, viIdx: number) => {
    if (enIdx === viIdx) {
      setMatched((prev) => new Set([...prev, enIdx]));
      setSelectedEn(null);
      setSelectedVi(null);
      if (matched.size + 1 >= words.length) setFinished(true);
    } else {
      setWrong([enIdx, viIdx]);
      setTimeout(() => { setWrong(null); setSelectedEn(null); setSelectedVi(null); }, 600);
    }
  }, [matched, words.length]);

  const handleEnClick = (idx: number) => {
    if (matched.has(idx) || finished) return;
    setSelectedEn(idx);
    if (selectedVi !== null) checkMatch(idx, selectedVi);
  };

  const handleViClick = (idx: number) => {
    if (matched.has(idx) || finished) return;
    setSelectedVi(idx);
    if (selectedEn !== null) checkMatch(selectedEn, idx);
  };

  const restart = () => {
    setMatched(new Set());
    setSelectedEn(null);
    setSelectedVi(null);
    setWrong(null);
    setTimer(0);
    setFinished(false);
    setEnOrder(shuffle([0, 1, 2, 3, 4, 5]));
    setViOrder(shuffle([0, 1, 2, 3, 4, 5]));
  };

  if (loading) return <LoadingPage />;
  if (!words.length) return <LostPage title="Chưa mở được bài này. Em kiểm tra mạng, hoặc chọn bài khác nhé." />;

  const clock = <span className="lp-num"><Timer aria-hidden />{timer} giây</span>;

  if (finished) return (
    <LearnPage title="Nối từ">
      <EndScreen score={words.length} total={words.length} big={timer} unit="giây" stars={timer <= 30 ? 3 : timer <= 60 ? 2 : 1} title="Nối đủ rồi!" text={`Em ghép đúng ${words.length} cặp từ`}>
        <GameActions onAgain={restart} />
      </EndScreen>
    </LearnPage>
  );

  const tile = (idx: number, on: boolean, bad: boolean, color: string) =>
    `lp-tile ${color} ${matched.has(idx) ? "ok" : bad ? "bad" : on ? "on" : ""}`;

  return (
    <LearnPage title="Nối từ" sub="Chọn hai ô cùng nghĩa" right={clock}>
      <div className="lp-body">
        <div className="lp-pairs">
          <div>
            <h2>Tiếng Anh</h2>
            {enOrder.map((idx) => (
              <button key={`en-${idx}`} type="button" onClick={() => handleEnClick(idx)} disabled={matched.has(idx)}
                className={tile(idx, selectedEn === idx, wrong?.[0] === idx, "")}>
                {matched.has(idx) && <Check aria-hidden />}{words[idx]?.en}
              </button>
            ))}
          </div>
          <div>
            <h2>Tiếng Việt</h2>
            {viOrder.map((idx) => (
              <button key={`vi-${idx}`} type="button" onClick={() => handleViClick(idx)} disabled={matched.has(idx)}
                className={tile(idx, selectedVi === idx, wrong?.[1] === idx, "lp-tile--pink")}>
                {matched.has(idx) && <Check aria-hidden />}{words[idx]?.vi}
              </button>
            ))}
          </div>
        </div>
      </div>
    </LearnPage>
  );
};

export default WordMatchGame;
