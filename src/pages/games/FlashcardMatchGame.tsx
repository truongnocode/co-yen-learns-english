import { useState, useEffect, useCallback, type CSSProperties } from "react";
import { useParams } from "react-router-dom";
import { Timer } from "lucide-react";
import { loadSGKData } from "@/data/loader";
import type { VocabItem } from "@/data/types";
import { filterWithEmoji } from "@/data/emojiMap";
import { Pic } from "@/noel/ui";
import { EndScreen, GameActions, LearnPage, LoadingPage, LostPage } from "../learnParts";

/** Màu lưng thẻ. */
const BACKS = [["#FF6B7A", "#C9253A"], ["#FFD45E", "#D48E00"], ["#B79BFF", "#6E4CE0"], ["#7FE3FF", "#2AA7CC"]]
  .map(([c, d]) => ({ "--c": c, "--cd": d }) as CSSProperties);

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

interface Card {
  id: number;
  pairId: number;
  type: "emoji" | "word";
  display: string;
  word: string;
}

const FlashcardMatchGame = () => {
  const { gradeId } = useParams();
  const grade = Number(gradeId || 6);

  const [cards, setCards] = useState<Card[]>([]);
  const [flipped, setFlipped] = useState<Set<number>>(new Set());
  const [matched, setMatched] = useState<Set<number>>(new Set());
  const [selected, setSelected] = useState<number[]>([]);
  const [flips, setFlips] = useState(0);
  const [timer, setTimer] = useState(0);
  const [finished, setFinished] = useState(false);
  const [loading, setLoading] = useState(true);
  const [locked, setLocked] = useState(false);

  // Load data & build cards
  useEffect(() => {
    const effectiveGrade = grade === 10 ? 9 : grade;
    loadSGKData(effectiveGrade)
      .then((data) => {
        const allWords: VocabItem[] = [];
        Object.values(data.units).forEach((u) => allWords.push(...u.vocabulary));
        const withEmoji = filterWithEmoji(allWords);
        const picked = shuffle(withEmoji).slice(0, 6);

        const cardList: Card[] = [];
        picked.forEach((item, i) => {
          cardList.push({ id: i * 2, pairId: i, type: "emoji", display: item.emoji, word: item.en });
          cardList.push({ id: i * 2 + 1, pairId: i, type: "word", display: item.en, word: item.en });
        });
        setCards(shuffle(cardList));
      })
      .catch(() => { /* báo ở dưới */ })
      .finally(() => setLoading(false));
  }, [grade]);

  // Timer
  useEffect(() => {
    if (loading || finished) return;
    const t = setInterval(() => setTimer((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [loading, finished]);

  const handleFlip = useCallback(
    (cardId: number) => {
      if (locked || flipped.has(cardId) || matched.has(cardId)) return;

      const newFlipped = new Set(flipped);
      newFlipped.add(cardId);
      setFlipped(newFlipped);
      setFlips((f) => f + 1);

      const newSelected = [...selected, cardId];
      setSelected(newSelected);

      if (newSelected.length === 2) {
        setLocked(true);
        const [first, second] = newSelected;
        const cardA = cards.find((c) => c.id === first)!;
        const cardB = cards.find((c) => c.id === second)!;

        if (cardA.pairId === cardB.pairId) {
          // Match found
          const newMatched = new Set(matched);
          newMatched.add(first);
          newMatched.add(second);
          setMatched(newMatched);
          setSelected([]);
          setLocked(false);
          if (newMatched.size >= cards.length) {
            setFinished(true);
          }
        } else {
          // No match - flip back
          setTimeout(() => {
            const resetFlipped = new Set(newFlipped);
            resetFlipped.delete(first);
            resetFlipped.delete(second);
            setFlipped(resetFlipped);
            setSelected([]);
            setLocked(false);
          }, 800);
        }
      }
    },
    [locked, flipped, matched, selected, cards]
  );

  const restart = () => {
    setFlipped(new Set());
    setMatched(new Set());
    setSelected([]);
    setFlips(0);
    setTimer(0);
    setFinished(false);
    setLocked(false);
    setCards((prev) => shuffle([...prev]));
  };

  if (loading) return <LoadingPage />;
  if (!cards.length) return <LostPage title="Chưa mở được bài này. Em kiểm tra mạng, hoặc chọn bài khác nhé." />;

  const getFeedbackText = () => {
    if (flips <= 14) return "Trí nhớ siêu đẳng!";
    if (flips <= 20) return "Tuyệt vời!";
    return "Hoàn thành tốt!";
  };

  if (finished) return (
    <LearnPage title="Lật thẻ nhớ">
      <EndScreen score={cards.length / 2} total={cards.length / 2} big={flips} unit="lần lật" stars={flips <= 14 ? 3 : flips <= 20 ? 2 : 1} title={getFeedbackText()} text={<>Hết <b>{timer} giây</b></>}>
        <GameActions onAgain={restart} />
      </EndScreen>
    </LearnPage>
  );

  return (
    <LearnPage title="Lật thẻ nhớ" sub="Tìm hai thẻ giống nhau" right={<><span className="lp-num">{flips} lần</span><span className="lp-num"><Timer aria-hidden />{timer}s</span></>}>
      <div className="lp-body">
        <div className="lp-mem">
          {cards.map((card, i) => {
            const isMatched = matched.has(card.id);
            const isFlipped = flipped.has(card.id) || isMatched;
            return (
              <button key={card.id} type="button" className={`${isFlipped ? "up" : ""} ${isMatched ? "ok" : ""}`} onClick={() => handleFlip(card.id)}
                aria-label={isFlipped ? (card.type === "word" ? card.display : `Tranh ${card.word}`) : `Thẻ ${i + 1}, đang úp`}>
                <span className="in">
                  <span className="f bk" style={BACKS[i % BACKS.length]}><Pic name="bell" /></span>
                  <span className={`f ft ${card.type === "emoji" ? "pic" : card.display.length > 8 ? "long" : ""}`}>{card.display}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </LearnPage>
  );
};

export default FlashcardMatchGame;
