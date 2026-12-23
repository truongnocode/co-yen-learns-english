import { useParams } from "react-router-dom";
import { useEffect, useState } from "react";
import { Check, Eye, RotateCcw, Search, Volume2 } from "lucide-react";
import { loadSGKData } from "@/data/loader";
import { type SGKUnit, type VocabItem, wordTypeLabels } from "@/data/types";
import { getEmoji } from "@/data/emojiMap";
import { speakUS } from "@/lib/tts";
import { ORN_COLORS, orn, ornSize } from "@/noel/ui";
import { Answers, Bulbs, EndScreen, LearnPage, LoadingPage, LostPage } from "./learnParts";

const speak = (text: string) => speakUS(text);

const typeLabel = (w: VocabItem) => wordTypeLabels[w.type] || w.type;
/** Từ càng dài chữ càng nhỏ để không vỡ dòng giữa chữ. */
const wordSize = (text: string) => {
  const longest = Math.max(...text.split(/[\s-]/).map((part) => part.length));
  return longest > 13 || text.length > 20 ? "w3" : longest > 9 || text.length > 12 ? "w2" : "";
};

// Màn điểm dùng chung cho «Đố em» và «Chính tả»
const ResultScreen = ({ subtitle, score, total, onRetry }: { subtitle: string; score: number; total: number; onRetry: () => void }) => (
  <EndScreen score={score} total={total} title={score >= total * 0.7 ? "Giỏi lắm!" : "Cố thêm chút nữa nhé!"} text={<>{subtitle} · <b>+{score * 10} điểm</b></>}>
    <button type="button" className="go" onClick={onRetry}>Làm lại</button>
  </EndScreen>
);

// ===== FLASHCARD TAB =====
const FlashcardTab = ({ words }: { words: VocabItem[] }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [mastered, setMastered] = useState<Set<number>>(new Set());
  const [relearn, setRelearn] = useState<Set<number>>(new Set());
  const [finished, setFinished] = useState(false);

  const word = words[currentIndex];

  // Auto-read word aloud when card changes
  useEffect(() => {
    if (!finished) speak(words[currentIndex].en);
  }, [currentIndex, finished, words]);

  const goToNext = () => {
    if (currentIndex < words.length - 1) {
      setFlipped(false);
      setCurrentIndex(i => i + 1);
    } else {
      setFinished(true);
    }
  };

  const handleMastered = () => {
    setMastered(prev => new Set(prev).add(currentIndex));
    setRelearn(prev => { const s = new Set(prev); s.delete(currentIndex); return s; });
    goToNext();
  };

  const handleRelearn = () => {
    setRelearn(prev => new Set(prev).add(currentIndex));
    setMastered(prev => { const s = new Set(prev); s.delete(currentIndex); return s; });
    goToNext();
  };

  const handleRestart = () => {
    setCurrentIndex(0); setFlipped(false); setMastered(new Set()); setRelearn(new Set()); setFinished(false);
  };

  const handleRestartRelearn = () => {
    setCurrentIndex(0); setFlipped(false); setFinished(false);
  };

  const xpEarned = mastered.size * 10;

  if (finished) {
    return (
      <EndScreen score={mastered.size} total={words.length} unit="từ đã nhớ" title="Hết thẻ rồi!" text={<b>+{xpEarned} điểm</b>}>
        {relearn.size > 0 && <button type="button" className="go" onClick={handleRestartRelearn}>Học lại {relearn.size} từ chưa nhớ</button>}
        <button type="button" className={relearn.size > 0 ? "ghost" : "go"} onClick={handleRestart}>Học lại tất cả</button>
      </EndScreen>
    );
  }

  // Có hình đúng từ đó thì treo hình, không thì treo chữ cái đầu (tránh hình đoán sai).
  const picture = getEmoji(word.en) ?? word.en[0].toUpperCase();
  return (
    <div className="lp-flow">
      <Bulbs total={words.length} current={currentIndex} state={(i) => (mastered.has(i) ? "ok" : relearn.has(i) ? "no" : "")} />

      <div className="lp-mid lp-fc">
      <button type="button" className="lp-word" onClick={() => setFlipped(!flipped)} aria-label={`${word.en}. Lật thẻ`}>
        <span className={orn(ORN_COLORS[currentIndex % ORN_COLORS.length])} style={ornSize(116)}>{picture}</span>
        <span className={`fc__word ${wordSize(word.en)}`}>{word.en}</span>
        {word.ipa && <span className="fc__ipa">{word.ipa}</span>}
        <span className="kind">{typeLabel(word)}</span>
      </button>

      <div className="fc__vi" aria-live="polite">
        {flipped
          ? <button type="button" className="lp-mean" onClick={() => setFlipped(false)}>{word.vi}</button>
          : <button type="button" className="ghost" onClick={() => setFlipped(true)}><Eye aria-hidden />Lật xem nghĩa</button>}
      </div>

      <div className="fc__acts">
        <button type="button" onClick={handleRelearn}><span className={orn("red")}><RotateCcw className="ico" aria-hidden /></span>Chưa nhớ</button>
        <button type="button" onClick={() => speak(word.en)}><span className={orn("ice")}><Volume2 className="ico" aria-hidden /></span>Nghe</button>
        <button type="button" onClick={handleMastered}><span className={orn("pine")}><Check className="ico" aria-hidden /></span>Nhớ rồi</button>
      </div>
      <p className="lp-note">{mastered.size + relearn.size > 0 && <>Nhớ rồi <b>{mastered.size}</b> · Chưa nhớ <b>{relearn.size}</b></>}</p>
      </div>
    </div>
  );
};

// ===== QUIZ TAB =====
const QuizTab = ({ words }: { words: VocabItem[] }) => {
  const [current, setCurrent] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const word = words[current];
  const [options] = useState(() => {
    return words.map((w, idx) => {
      const wrong = words.filter((_, i) => i !== idx).sort(() => Math.random() - 0.5).slice(0, 3).map(x => x.en);
      const all = [...wrong, w.en].sort(() => Math.random() - 0.5);
      return { correctIndex: all.indexOf(w.en), options: all };
    });
  });
  const currentOpts = options[current];

  const handleSelect = (idx: number) => {
    if (selected !== null) return;
    setSelected(idx);
    if (idx === currentOpts.correctIndex) setScore(s => s + 1);
    setTimeout(() => {
      if (current < words.length - 1) { setCurrent(c => c + 1); setSelected(null); } else { setFinished(true); }
    }, 1200);
  };

  const handleRetry = () => { setCurrent(0); setSelected(null); setScore(0); setFinished(false); };

  if (finished) {
    return <ResultScreen subtitle={`Đố em ${words.length} câu`} score={score} total={words.length} onRetry={handleRetry} />;
  }

  return (
    <div className="lp-flow">
      <Bulbs total={words.length} current={current} />
      <div className="lp-mid">
      <div className="lp-quizmark">
        <p className="ask"><small>Từ nào có nghĩa là</small>{word.vi}<small style={{ margin: "8px 0 0" }}>{typeLabel(word)}</small></p>
      </div>
      <Answers opts={currentOpts.options} selected={selected} ans={currentOpts.correctIndex} reveal onPick={handleSelect} />
      </div>
    </div>
  );
};

// ===== SPELLING TAB =====
const SpellingTab = ({ words }: { words: VocabItem[] }) => {
  const [current, setCurrent] = useState(0);
  const [letters, setLetters] = useState<string[]>([]);
  const [result, setResult] = useState<"correct" | "wrong" | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const word = words[current];

  useEffect(() => {
    setLetters(new Array(word.en.length).fill(""));
  }, [current, word.en]);

  const handleLetterChange = (idx: number, value: string) => {
    if (result) return;
    const char = value.slice(-1);
    const newLetters = [...letters];
    newLetters[idx] = char;
    setLetters(newLetters);
    if (char && idx < word.en.length - 1) {
      document.getElementById(`spell-${idx + 1}`)?.focus();
    }
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent) => {
    if (result) return;
    if (e.key === "Backspace" && !letters[idx] && idx > 0) {
      document.getElementById(`spell-${idx - 1}`)?.focus();
      const newLetters = [...letters];
      newLetters[idx - 1] = "";
      setLetters(newLetters);
    }
    if (e.key === "Enter") handleCheck();
  };

  const handleCheck = () => {
    const typed = letters.join("").toLowerCase().trim();
    if (!typed) return;
    const isCorrect = typed === word.en.toLowerCase();
    setResult(isCorrect ? "correct" : "wrong");
    if (isCorrect) setScore(s => s + 1);
    setTimeout(() => {
      if (current < words.length - 1) { setCurrent(c => c + 1); setResult(null); }
      else { setFinished(true); }
    }, 1500);
  };

  const handleRetry = () => { setCurrent(0); setResult(null); setScore(0); setFinished(false); };

  if (finished) {
    return <ResultScreen subtitle={`Chính tả ${words.length} từ`} score={score} total={words.length} onRetry={handleRetry} />;
  }

  // Chia ô theo từng từ để cụm từ xuống dòng ở khoảng trắng, không gãy giữa từ.
  const groups: number[][] = [[]];
  word.en.split("").forEach((char, idx) => { if (char === " ") groups.push([]); else groups[groups.length - 1].push(idx); });

  return (
    <div className="lp-flow">
      <Bulbs total={words.length} current={current} />
      <div className="lp-mid">
      <div className="lp-quizmark">
        <p className="ask"><small>Viết từ tiếng Anh</small>{word.vi}<small style={{ margin: "8px 0 0" }}>{typeLabel(word)}</small></p>
      </div>
      <div className="lp-spell">
        {groups.map((group, g) => (
          <span key={g}>
            {group.map((idx) => (
              <input
                key={idx}
                id={`spell-${idx}`}
                type="text"
                maxLength={1}
                value={letters[idx] || ""}
                onChange={(e) => handleLetterChange(idx, e.target.value)}
                onKeyDown={(e) => handleKeyDown(idx, e)}
                autoFocus={idx === 0}
                autoCapitalize="none"
                autoComplete="off"
                aria-label={`Chữ thứ ${idx + 1}`}
                disabled={!!result}
                className={result === "correct" ? "good" : result === "wrong" ? "bad" : letters[idx] ? "has" : ""}
              />
            ))}
          </span>
        ))}
      </div>
      <p className="lp-line" role="status">
        {result === "wrong" ? <>Đáp án: <span className="text-primary">{word.en}</span></> : result === "correct" ? <span className="text-success">Đúng rồi!</span> : null}
      </p>
      <div className="lp-center"><button type="button" className="go" style={{ minWidth: 220 }} onClick={handleCheck} disabled={!!result}>Kiểm tra</button></div>
      </div>
    </div>
  );
};

// ===== VOCAB LIST TAB =====
const WORD_TYPES = ["Danh từ", "Động từ", "Tính từ", "Trạng từ", "Giới từ"];

const DictionaryTab = ({ words }: { words: VocabItem[] }) => {
  const [search, setSearch] = useState("");
  const [activeType, setActiveType] = useState<string | null>(null);

  const filtered = words.filter(w => {
    const matchSearch = w.en.toLowerCase().includes(search.toLowerCase()) || w.vi.toLowerCase().includes(search.toLowerCase());
    const matchType = !activeType || typeLabel(w) === activeType;
    return matchSearch && matchType;
  });
  const sorted = [...filtered].sort((a, b) => a.en.localeCompare(b.en));
  const grouped = sorted.reduce((acc, w) => {
    const letter = w.en[0].toUpperCase();
    if (!acc[letter]) acc[letter] = [];
    acc[letter].push(w);
    return acc;
  }, {} as Record<string, VocabItem[]>);

  return (
    <div>
      <label className="lp-search">
        <Search aria-hidden />
        <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Tìm từ" aria-label="Tìm từ" />
      </label>
      <div className="pills lp-tabs lp-tabs--left" style={{ marginTop: 14 }}>
        {WORD_TYPES.map((type) => {
          const count = words.filter(w => typeLabel(w) === type).length;
          if (!count) return null;
          const isActive = activeType === type;
          return <button key={type} type="button" className={`pill ${isActive ? "on" : ""}`} aria-pressed={isActive} onClick={() => setActiveType(isActive ? null : type)}>{type} {count}</button>;
        })}
      </div>

      {sorted.length === 0 && <p className="lp-note lp-center" style={{ padding: "40px 0" }}>Không tìm thấy từ nào</p>}
      {Object.entries(grouped).map(([letter, items]) => (
        <section key={letter}>
          <h2 className="lp-letter">{letter}</h2>
          <div className="rowlist lp-list">
            {items.map((w, i) => (
              <div key={`${letter}-${i}`}>
                <div className="grow">
                  <b>{w.en}</b>
                  <small>{typeLabel(w)}{w.ipa && <span className="ipa">{w.ipa}</span>}</small>
                  <span className="vi">{w.vi}</span>
                </div>
                <button type="button" className="round" onClick={() => speak(w.en)} aria-label={`Nghe ${w.en}`}><Volume2 className="h-5 w-5" aria-hidden /></button>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
};

// ===== MAIN PAGE =====
const MODES = [
  { key: "flashcard", label: "Thẻ từ" },
  { key: "list", label: "Danh sách" },
  { key: "quiz", label: "Đố em" },
  { key: "spelling", label: "Chính tả" },
] as const;

const VocabPage = () => {
  const { gradeId, unitKey } = useParams();
  const grade = Number(gradeId);
  const [unit, setUnit] = useState<SGKUnit | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<(typeof MODES)[number]["key"]>("flashcard");

  useEffect(() => {
    loadSGKData(grade).then(data => {
      setUnit(data.units[unitKey!] || null);
    }).catch(() => { /* báo «Không tìm thấy bài học» */ }).finally(() => setLoading(false));
  }, [grade, unitKey]);

  if (loading) return <LoadingPage />;
  if (!unit) return <LostPage title="Không tìm thấy bài học" />;

  return (
    <LearnPage title={unit.title} sub={`Unit ${unitKey} · ${unit.vocabulary.length} từ`}>
      <div className="pills lp-tabs" role="group" aria-label="Cách học">
        {MODES.map((m) => (
          <button key={m.key} type="button" className={`pill ${mode === m.key ? "on" : ""}`} aria-pressed={mode === m.key} onClick={() => setMode(m.key)}>{m.label}</button>
        ))}
      </div>
      <div className={`lp-body ${mode === "list" ? "lp-body--top" : ""}`}>
        {mode === "flashcard" && <FlashcardTab words={unit.vocabulary} />}
        {mode === "list" && <DictionaryTab words={unit.vocabulary} />}
        {mode === "quiz" && <QuizTab words={unit.vocabulary} />}
        {mode === "spelling" && <SpellingTab words={unit.vocabulary} />}
      </div>
    </LearnPage>
  );
};

export default VocabPage;
