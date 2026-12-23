import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, Minus, ThumbsDown, ThumbsUp } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { getProgress } from "@/lib/progress";
import { loadSGKData } from "@/data/loader";
import { getDueWords, updateSRS, initSRSItems, type SRSItem } from "@/lib/srs";
import { bookGrade, wordTypeLabels, type VocabItem } from "@/data/types";
import { speakUS } from "@/lib/tts";
import { getEmoji } from "@/data/emojiMap";
import { doc, FieldPath, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { ORN_COLORS, orn, ornSize } from "@/noel/ui";
import { Bulbs, EndScreen, LearnPage, LoadingPage, LostPage } from "./learnParts";

const SRSReviewPage = () => {
  const navigate = useNavigate();
  const { user, profile, loading: authLoading } = useAuth();
  const grade = profile?.grade || 6;

  const [dueItems, setDueItems] = useState<SRSItem[]>([]);
  const [vocabMap, setVocabMap] = useState<Map<string, VocabItem>>(new Map());
  const [current, setCurrent] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [reviewed, setReviewed] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!user) return;
    setFailed(false);
    Promise.all([getProgress(user.uid), loadSGKData(bookGrade(grade))]).then(async ([progress, data]) => {
      // Build vocab lookup
      const vMap = new Map<string, VocabItem>();
      Object.values(data.units).forEach((u) => u.vocabulary.forEach((v) => vMap.set(v.en, v)));
      setVocabMap(vMap);

      // Init SRS if empty
      let srsData = progress.srsData || {};
      if (Object.keys(srsData).length === 0) {
        const allWords = Array.from(vMap.keys());
        srsData = initSRSItems(allWords);
        void updateDoc(doc(db, "progress", user.uid), { srsData }).catch(() => {});
      }

      const due = getDueWords(srsData);
      setDueItems(due.slice(0, 20)); // Max 20 per session
    }).catch(() => setFailed(true)).finally(() => setLoading(false));
  }, [user, grade]);

  const handleRate = (quality: number) => {
    if (!user) return;
    const item = dueItems[current];
    const updated = updateSRS(item, quality);

    // Saved in the background: the next card must not wait for the connection.
    // FieldPath, not a dotted key: words such as "P.E." contain dots.
    void updateDoc(doc(db, "progress", user.uid), new FieldPath("srsData", item.word), updated).catch(() => {});

    setReviewed((r) => r + 1);
    setFlipped(false);

    if (current < dueItems.length - 1) {
      setCurrent((c) => c + 1);
    } else {
      setCurrent(-1); // finished
    }
  };

  if (!user && !authLoading) return <LostPage title="Chưa kết nối được. Em kiểm tra mạng rồi tải lại trang nhé." />;
  if (loading) return <LoadingPage />;
  if (failed) return <LostPage title="Chưa mở được bài này. Em kiểm tra mạng, hoặc chọn bài khác nhé." />;

  const item = current >= 0 ? dueItems[current] : null;
  const vocab = item ? vocabMap.get(item.word) : null;
  const isFinished = current < 0 || dueItems.length === 0;

  return (
    <LearnPage title="Ôn từ sắp quên" sub={dueItems.length > 0 ? `${dueItems.length} từ cần ôn hôm nay` : undefined}>
      <div className="lp-body">
        {isFinished ? (
          <EndScreen
            score={reviewed}
            total={Math.max(dueItems.length, 1)}
            big={reviewed}
            unit="từ đã ôn"
            stars={3}
            title={dueItems.length === 0 ? "Hôm nay không có từ cần ôn" : "Ôn xong rồi!"}
            text="Hẹn em ngày mai nhé!"
          >
            <button type="button" className="go" onClick={() => navigate("/dashboard")}>Về đường đi</button>
          </EndScreen>
        ) : vocab ? (
          <div className="lp-flow">
            <Bulbs total={dueItems.length} current={current} />
            <div className="lp-mid lp-fc">
              <button type="button" className="lp-word" onClick={() => { setFlipped(!flipped); if (!flipped) speakUS(vocab.en); }} aria-label={`${vocab.en}. Lật thẻ`}>
                <span className={orn(ORN_COLORS[current % ORN_COLORS.length])} style={ornSize(116)}>{getEmoji(vocab.en) ?? vocab.en[0].toUpperCase()}</span>
                <span className={`fc__word ${vocab.en.length > 18 ? "w3" : vocab.en.length > 9 ? "w2" : ""}`}>{vocab.en}</span>
                {vocab.ipa && <span className="fc__ipa">{vocab.ipa}</span>}
                <span className="kind">{wordTypeLabels[vocab.type] || vocab.type}</span>
              </button>
              <div className="fc__vi" aria-live="polite">
                {flipped
                  ? <button type="button" className="lp-mean" onClick={() => setFlipped(false)}>{vocab.vi}</button>
                  : <button type="button" className="ghost" onClick={() => { setFlipped(true); speakUS(vocab.en); }}><Eye aria-hidden />Lật xem nghĩa</button>}
              </div>
              {/* Chỉ chấm sau khi lật; giữ chỗ để bố cục không nhảy. */}
              <div className="fc__acts" style={flipped ? undefined : { visibility: "hidden" }}>
                <button type="button" onClick={() => handleRate(1)}><span className={orn("red")}><ThumbsDown className="ico" aria-hidden /></span>Khó</button>
                <button type="button" onClick={() => handleRate(3)}><span className={orn("gold")}><Minus className="ico" aria-hidden /></span>Vừa</button>
                <button type="button" onClick={() => handleRate(5)}><span className={orn("pine")}><ThumbsUp className="ico" aria-hidden /></span>Dễ</button>
              </div>
            </div>
          </div>
        ) : (
          // Từ ôn của lớp cũ, sách lớp hiện tại không có: bỏ qua, không ghi gì.
          <div className="lp-center">
            <p className="ask"><small>Từ này không có trong sách lớp {grade}</small>{item?.word}</p>
            <button type="button" className="go" onClick={() => { setFlipped(false); setCurrent((c) => (c < dueItems.length - 1 ? c + 1 : -1)); }}>Từ tiếp theo</button>
          </div>
        )}
      </div>
    </LearnPage>
  );
};

export default SRSReviewPage;
