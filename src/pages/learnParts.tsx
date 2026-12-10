import { useState, type CSSProperties, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Settings2, Volume2, X } from "lucide-react";
import PageShell from "@/components/PageShell";
import { Bear, Emo, Pic, Sheet, Waiting } from "@/noel/ui";
import "./learn.css";

/* Mảnh giao diện dùng chung của nhóm trang học (từ vựng, bài tập, trò chơi…). Kiểu dáng: learn.css. */

const LETTERS = ["red", "gold", "pine", "ice"] as const;
const cssVars = (vars: Record<string, string | number>) => vars as CSSProperties;

/** Nút tròn X: về trang trước (mở thẳng bằng đường dẫn thì về Đường đi) — cùng luật với PageBack. */
export const ExitButton = () => {
  const navigate = useNavigate();
  const exit = () => { if ((window.history.state?.idx ?? 0) > 0) navigate(-1); else navigate("/dashboard"); };
  return <button type="button" className="round" onClick={exit} aria-label="Thoát"><X className="h-5 w-5" aria-hidden /></button>;
};

/** Trang học toàn màn trên cảnh đêm: nút thoát, tên màn, phần phải (đếm câu, đồng hồ). */
export const LearnPage = ({ title, sub, right, wide = false, children }: { title?: ReactNode; sub?: ReactNode; right?: ReactNode; wide?: boolean; children: ReactNode }) => (
  <PageShell withNavbar={false}>
    <main className={`lp ${wide ? "lp--video" : ""}`}>
      <div className="lp-top">
        <ExitButton />
        <div className="lp-ttl">{title && <h1>{title}</h1>}{sub && <small>{sub}</small>}</div>
        {right}
      </div>
      {children}
    </main>
  </PageShell>
);

export const LoadingPage = () => <PageShell withNavbar={false}><Waiting /></PageShell>;

/** Không có bài: Gấu + một nút quay lại. */
export const LostPage = ({ title }: { title: string }) => {
  const navigate = useNavigate();
  return (
    <PageShell withNavbar={false}>
      <main className="lp-lost">
        <Bear />
        <h1>{title}</h1>
        <button type="button" className="go" onClick={() => navigate("/dashboard")}>Về đường đi</button>
      </main>
    </PageShell>
  );
};

/** Dây đèn tiến độ. Nhiều hơn 14 câu thì chia từng dây 12 bóng, số bên phải luôn là số thật. */
export const Bulbs = ({ total, current, state }: { total: number; current: number; state?: (i: number) => "ok" | "no" | "" }) => {
  const size = total > 14 ? 12 : total;
  const start = total > 14 ? Math.floor(current / size) * size : 0;
  const count = Math.min(size, total - start);
  return (
    <div className="lp-bulbs">
      <div className="bulbs" aria-hidden="true">
        {Array.from({ length: count }, (_, k) => {
          const i = start + k;
          return <i key={i} className={i === current ? "now" : state ? state(i) : i < current ? "ok" : ""} />;
        })}
      </div>
      <span className="lp-num" aria-label={`${current + 1} trên ${total}`}>{current + 1}/{total}</span>
    </div>
  );
};

/** Các đáp án dạng viên thuốc. reveal = hiện đúng / sai; không reveal = chỉ tô đáp án đã chọn. */
export const Answers = ({ opts, selected, ans, reveal, onPick, onSpeak, marks, notes }: {
  opts: string[]; selected: number | null; ans: number; reveal: boolean; onPick: (idx: number) => void; onSpeak?: (text: string) => void;
  /** Đoạn chữ gạch chân của từng đáp án [bắt đầu, kết thúc). */
  marks?: ([number, number] | undefined)[];
  /** Dòng nhỏ dưới đáp án, chỉ hiện sau khi chọn (ví dụ phiên âm). */
  notes?: string[];
}) => {
  const two = !onSpeak && opts.every((o) => o.length <= 30);
  return (
    <div className={`ans ${two ? "ans--2" : ""}`}>
      {opts.map((opt, idx) => {
        let state = "";
        let mark: ReactNode = null;
        if (selected !== null) {
          if (reveal && idx === ans) { state = "right"; mark = <span className="mark"><Check aria-hidden />{idx === selected ? "đúng" : "đáp án"}</span>; }
          else if (reveal && idx === selected) { state = "wrong"; mark = <span className="mark"><X aria-hidden />em chọn</span>; }
          else if (idx === selected) state = "on";
          else state = "off";
        }
        const button = (
          <button key={idx} type="button" className={`a ${state} ${opt.length > 46 ? "long" : ""}`} onClick={() => onPick(idx)}>
            <span className={`bb bb--${LETTERS[idx % 4]}`}>{String.fromCharCode(65 + idx)}</span>
            <span className="lp-opt">{marks?.[idx] ? <>{opt.slice(0, marks[idx][0])}<u>{opt.slice(...marks[idx])}</u>{opt.slice(marks[idx][1])}</> : opt}{notes && <small>{selected === null ? "/ ··· /" : notes[idx]}</small>}</span>
            {mark}
          </button>
        );
        if (!onSpeak) return button;
        return (
          <div key={idx} className="lp-arow">
            {button}
            <button type="button" className="round" onClick={() => onSpeak(opt)} aria-label={`Nghe ${opt}`}><Volume2 className="h-5 w-5" aria-hidden /></button>
          </div>
        );
      })}
    </div>
  );
};

/** Màn làm bài nền sáng: mỗi màn một câu. */
export const QuizScreen = ({ kick, index, total, top, ask, onSpeak, bottom, children }: {
  kick: ReactNode; index: number; total: number; top?: ReactNode; ask: ReactNode; onSpeak?: () => void; bottom?: ReactNode; children: ReactNode;
}) => (
  <PageShell withNavbar={false} scene="none">
    <main className="play play--light nx-light">
      <div className="play__top">
        <ExitButton />
        <div className="segs">
          <span className="qseg on"><i><u style={{ width: `${((index + 1) / total) * 100}%` }} /></i><span style={{ fontSize: "1rem" }}>Câu {index + 1}/{total}</span></span>
        </div>
        {top}
      </div>
      <div className="stage lp-stage" key={index}>
        <p className="kick">{kick}</p>
        <div className="lp-ask">
          <p className="ask">{ask}</p>
          {onSpeak && <button type="button" className="round" onClick={onSpeak} aria-label="Nghe câu hỏi"><Volume2 className="h-5 w-5" aria-hidden /></button>}
        </div>
        {children}
      </div>
      <div className="play__deco" aria-hidden="true"><Pic name="tree" /><Pic name="snowman" /></div>
      {bottom && <div className="play__bot">{bottom}</div>}
    </main>
  </PageShell>
);

/** Nút bánh răng mở ngăn kéo cài đặt. */
export const SettingsButton = ({ children }: { children: ReactNode }) => {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="round" onClick={() => setOpen(true)} aria-label="Cài đặt"><Settings2 className="h-5 w-5" aria-hidden /></button>
    <Sheet open={open} onOpenChange={setOpen} title="Cài đặt"><div className="mt-4">{children}</div></Sheet>
  </>;
};

/** Màn kết thúc: ba bạn linh vật, điểm, sao, các nút. */
export const EndScreen = ({ score, total, unit = "câu đúng", big, stars, title, text, children }: {
  score: number; total: number; unit?: string; big?: ReactNode; stars?: number; title: string; text?: ReactNode; children: ReactNode;
}) => {
  const ratio = total ? score / total : 0;
  const n = stars ?? (ratio >= 0.9 ? 3 : ratio >= 0.6 ? 2 : ratio > 0 ? 1 : 0);
  return (
    <div className="fin lp-fin">
      <div className="fin__pals" aria-hidden="true"><Emo name="rabbit" /><Bear /><Emo name="carrot-char" /></div>
      <div className="burst">
        <div className="burst__ring" style={cssVars({ "--p": Math.round(ratio * 100) })}><b>{big ?? score}</b><small>{big !== undefined ? unit : `${unit} / ${total}`}</small></div>
      </div>
      <div className="lp-stars" role="img" aria-label={`${n} sao`}>{[1, 2, 3].map((i) => <Emo key={i} name="star" className={i <= n ? "" : "off"} />)}</div>
      <h1>{title}</h1>
      {text && <p>{text}</p>}
      <div className="fin__acts">{children}</div>
    </div>
  );
};

/** Hai nút cuối trò chơi. */
export const GameActions = ({ onAgain, again = "Chơi lại" }: { onAgain: () => void; again?: string }) => {
  const navigate = useNavigate();
  return <>
    <button type="button" className="go" onClick={onAgain}>{again}</button>
    <button type="button" className="ghost" onClick={() => navigate("/practice")}>Trò khác</button>
  </>;
};
