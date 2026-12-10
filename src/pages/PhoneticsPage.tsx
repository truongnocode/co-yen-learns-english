import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { loadSGKData } from "@/data/loader";
import type { VocabItem } from "@/data/types";
import { speakUS } from "@/lib/tts";
import { Answers, EndScreen, LearnPage, LoadingPage, LostPage, QuizScreen } from "./learnParts";

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

interface PhoneticQ {
  words: string[];
  differentIdx: number;
  type: "stress" | "sound";
}

/** Generate phonetics questions from vocabulary */
function generatePhoneticsQuestions(allWords: VocabItem[]): PhoneticQ[] {
  const questions: PhoneticQ[] = [];

  // Group by syllable count for stress questions
  const multiSyllable = allWords.filter((w) => w.en.length > 5);
  const twoSyllable = multiSyllable.filter((w) => {
    const vowels = (w.en.match(/[aeiouy]/gi) || []).length;
    return vowels >= 2 && vowels <= 3;
  });

  // Generate stress-pattern questions
  for (let i = 0; i < Math.min(5, Math.floor(twoSyllable.length / 4)); i++) {
    const group = shuffle(twoSyllable).slice(0, 4);
    const diffIdx = Math.floor(Math.random() * 4);
    questions.push({
      words: group.map((w) => w.en),
      differentIdx: diffIdx,
      type: "stress",
    });
  }

  // Generate sound-pattern questions (first letter grouping)
  const byFirstLetter = new Map<string, VocabItem[]>();
  allWords.forEach((w) => {
    const first = w.en[0]?.toLowerCase();
    if (first) {
      const arr = byFirstLetter.get(first) || [];
      arr.push(w);
      byFirstLetter.set(first, arr);
    }
  });

  const letters = Array.from(byFirstLetter.entries()).filter(([, v]) => v.length >= 3);
  for (let i = 0; i < Math.min(5, letters.length); i++) {
    const [, sameGroup] = shuffle(letters)[0];
    const same = shuffle(sameGroup).slice(0, 3);
    const diff = shuffle(allWords.filter((w) => !same.includes(w)))[0];
    if (!diff) continue;
    const diffIdx = Math.floor(Math.random() * 4);
    const words = [...same.map((w) => w.en)];
    words.splice(diffIdx, 0, diff.en);
    questions.push({ words: words.slice(0, 4), differentIdx: diffIdx, type: "sound" });
  }

  return shuffle(questions).slice(0, 10);
}

const PhoneticsPage = () => {
  const { gradeId } = useParams();
  const grade = Number(gradeId || 9);

  const [questions, setQuestions] = useState<PhoneticQ[]>([]);
  const [current, setCurrent] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSGKData(grade).then((data) => {
      const allWords: VocabItem[] = [];
      Object.values(data.units).forEach((u) => allWords.push(...u.vocabulary));
      setQuestions(generatePhoneticsQuestions(allWords));
    }).finally(() => setLoading(false));
  }, [grade]);

  const handleSelect = (idx: number) => {
    if (selected !== null) return;
    setSelected(idx);
    if (idx === questions[current].differentIdx) setScore((s) => s + 1);
    setTimeout(() => {
      if (current < questions.length - 1) { setCurrent((c) => c + 1); setSelected(null); }
      else setFinished(true);
    }, 1200);
  };

  if (loading) return <LoadingPage />;

  const q = questions[current];

  if (finished) {
    return (
      <LearnPage title="Luyện ngữ âm">
        <EndScreen score={score} total={questions.length} title={score >= questions.length * 0.7 ? "Giỏi lắm!" : "Cố thêm chút nữa nhé!"}>
          <button type="button" className="go" onClick={() => { setCurrent(0); setSelected(null); setScore(0); setFinished(false); }}>Luyện lại</button>
        </EndScreen>
      </LearnPage>
    );
  }
  if (!q) return <LostPage title="Chưa có bài ngữ âm" />;

  return (
    <QuizScreen kick="Luyện ngữ âm" index={current} total={questions.length} ask={q.type === "stress" ? "Chọn từ có trọng âm khác" : "Chọn từ có âm đọc khác"}>
      <Answers opts={q.words} selected={selected} ans={q.differentIdx} reveal onPick={handleSelect} onSpeak={speakUS} />
    </QuizScreen>
  );
};

export default PhoneticsPage;
