import { useEffect, useRef, type ReactNode } from 'react';
import { Check, CheckCircle2, SlidersHorizontal, X, XCircle } from 'lucide-react';
import ExplanationBox from '@/components/ExplanationBox';
import PageShell from '@/components/PageShell';
import SignVisual from '@/components/SignVisual';
import type { ReviewMode } from '@/components/QuizSettingsBar';
import { ORN_COLORS, Pic } from '@/noel/ui';
import '@/pages/grade10.css';

/**
 * Khung làm bài toàn màn hình, nền sáng. `night` = đang xem kết quả: cùng cây React nhưng đổi sang cảnh đêm + thanh dưới,
 * để đồng hồ hẹn giờ đặt trong `timer` không bị dựng lại.
 */
export function PlayScreen({ title, onExit, exitLabel = 'Quay lại', top, timer, onSettings, night = false, children }: {
  title?: string; onExit: () => void; exitLabel?: string; top?: ReactNode; timer?: ReactNode; onSettings?: () => void; night?: boolean; children: ReactNode;
}) {
  return <PageShell withNavbar={night} scene={night ? 'dim' : 'none'}>
    <div className={night ? 'g10 nx-top' : 'g10 nx-light'}>
      <div className={night ? '' : 'play play--light'}>
        <header className="play__top" style={night ? { display: 'none' } : undefined}>
          <button type="button" className="round" onClick={onExit} aria-label={exitLabel}><X aria-hidden /></button>
          {top ?? <b className="g10-name">{title}</b>}
          {timer}
          {onSettings && <button type="button" className="round" onClick={onSettings} aria-label="Cách làm bài"><SlidersHorizontal aria-hidden /></button>}
        </header>
        {children}
        {!night && <div className="play__deco" aria-hidden="true"><Pic name="tree" /><Pic name="snowman" /></div>}
      </div>
    </div>
  </PageShell>;
}

export function PlayBar({ children }: { children: ReactNode }) {
  return <div className="play__bot">{children}</div>;
}

/** Dòng trên cùng của mỗi câu: vạch tiến độ và «Câu 3/14». */
export function QuestionHead({ current, total, children }: { current: number; total: number; children?: ReactNode }) {
  return <>
    <div className="g10-line" role="progressbar" aria-label="Tiến độ" aria-valuemin={0} aria-valuemax={total} aria-valuenow={current + 1}><i style={{ width: `${((current + 1) / total) * 100}%` }} /></div>
    <p className="kick"><span className="num">Câu {current + 1}/{total}</span>{children}</p>
  </>;
}

export function Answers({ opts, selected, ans, reveal, narrow = false, onPick }: { opts: string[]; selected: number | null; ans: number; reveal: boolean; narrow?: boolean; onPick: (index: number) => void }) {
  const longest = Math.max(0, ...opts.map(opt => opt.length));
  return <div className={`ans ${longest <= (narrow ? 13 : 32) ? 'ans--2' : ''}`}>
    {opts.map((opt, i) => {
      const letter = String.fromCharCode(65 + i);
      const right = reveal && i === ans;
      const wrong = reveal && i === selected && i !== ans;
      return <button key={i} type="button" onClick={() => onPick(i)} aria-pressed={selected === i} aria-label={`${letter}. ${opt}${right ? ' (đáp án đúng)' : wrong ? ' (em chọn, chưa đúng)' : ''}`}
        className={`a ${right ? 'right' : wrong ? 'wrong' : !reveal && selected === i ? 'on' : ''}`}>
        <span className={`bb bb--${['red', 'gold', 'pine', 'ice'][i] ?? ORN_COLORS[i % ORN_COLORS.length]}`} aria-hidden>{letter}</span>
        <span className="g10-opt">{opt}</span>
        {right && <span className="mark" aria-hidden><Check /> {selected === i ? 'đúng' : 'đáp án'}</span>}
        {wrong && <span className="mark" aria-hidden><X /> em chọn</span>}
      </button>;
    })}
  </div>;
}

export function Verdict({ ok, children }: { ok: boolean; children: ReactNode }) {
  return <p className={`g10-verdict ${ok ? 'is-ok' : 'is-no'}`} role="status">{ok ? <CheckCircle2 aria-hidden /> : <XCircle aria-hidden />}<span>{children}</span></p>;
}

/** Bài đọc. Từ mà câu hỏi nhắc tới (The word "…" refers to) được tô vàng. */
export function Passage({ title, text, mark }: { title?: string; text: string; mark?: string }) {
  const parts = mark ? text.split(new RegExp(`\\b(${mark.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})\\b`, 'gi')) : [text];
  return <section key={text} className="passage font-reading" aria-label="Bài đọc" tabIndex={0}>
    {title && <h3>{title}</h3>}
    {mark ? parts.map((part, i) => part.toLowerCase() === mark.toLowerCase() ? <mark key={i}>{part}</mark> : part) : text}
  </section>;
}

/** Một câu trắc nghiệm: bài đọc (nếu có) bên trái, câu hỏi + đáp án + giải thích bên phải. */
export function McqView({ q, instruction, opts, ans, explain, sign, image, passage, passageTitle, selected, submitted, reviewMode, onPick, children }: {
  q: string; instruction?: string; opts: string[]; ans: number; explain?: string; sign?: string; image?: string; passage?: string; passageTitle?: string;
  selected: number | null; submitted: boolean; reviewMode: ReviewMode; onPick: (index: number) => void; children?: ReactNode;
}) {
  const reveal = reviewMode === 'instant' && submitted;
  const feedback = useRef<HTMLDivElement>(null);
  const seen = useRef(reveal);
  useEffect(() => {
    if (reveal === seen.current) return;
    seen.current = reveal;
    if (!reveal) return;
    const timer = window.setTimeout(() => feedback.current?.scrollIntoView?.({ block: 'nearest' }), 340);
    return () => window.clearTimeout(timer);
  }, [reveal]);
  const mark = passage ? q.match(/[Tt]he\s+word\s+"([^"]+)"/)?.[1] : undefined;
  const body = <div className="g10-q">
    {(sign || image) && <SignVisual sign={sign} image={image} />}
    <h2 className={`ask ${q.length > 110 || passage ? 'ask--long' : ''}`}>{instruction && <small>{instruction}</small>}{q}</h2>
    <Answers opts={opts} selected={selected} ans={ans} reveal={reveal} narrow={!!passage} onPick={onPick} />
    {reveal && <div ref={feedback} className="g10-why">
      <Verdict ok={selected === ans}>{selected === ans ? 'Chính xác!' : `Đáp án: ${String.fromCharCode(65 + ans)}. ${opts[ans]}`}</Verdict>
      <ExplanationBox explain={explain} isCorrect={selected === ans} correctAnswer={opts[ans]} correctIndex={ans} opts={opts} selectedIndex={selected} />
    </div>}
    {children}
  </div>;
  return passage ? <div className="read"><Passage title={passageTitle} text={passage} mark={mark} />{body}</div> : body;
}

/** Một câu gõ chữ. Nút nằm ngay dưới ô gõ để bàn phím điện thoại không che. */
export function TextView({ q, instruction, value, onChange, onSubmit, submitted, reveal, isCorrect, answer, nextLabel, onNext, children }: {
  q: string; instruction: string; value: string; onChange: (value: string) => void; onSubmit: () => void; submitted: boolean; reveal: boolean;
  isCorrect: boolean; answer: string; nextLabel: string; onNext: () => void; children?: ReactNode;
}) {
  const words = value.trim() ? value.trim().split(/\s+/).length : 0;
  const limited = instruction.toLowerCase().includes('no more than');
  return <div className="g10-q">
    <h2 className={`ask ${q.length > 110 ? 'ask--long' : ''}`}><small>{instruction}</small>{q}</h2>
    <input className="g10-input" value={value} onChange={e => !submitted && onChange(e.target.value)} disabled={submitted} aria-label="Câu trả lời của em" placeholder="Gõ câu trả lời…" autoCapitalize="none" autoCorrect="off" spellCheck={false}
      onKeyDown={e => { if (e.key === 'Enter' && !submitted && value.trim()) onSubmit(); }} />
    {limited && <p className={`g10-count ${words > 5 ? 'is-over' : ''}`}>{words}/5 từ</p>}
    <div className="g10-send">{reveal ? <button type="button" className="go" onClick={onNext}>{nextLabel}</button> : <button type="button" className="go" onClick={onSubmit} disabled={submitted || !value.trim()}>Kiểm tra</button>}</div>
    {reveal && <div className="g10-why"><Verdict ok={isCorrect}>{isCorrect ? 'Chính xác!' : <>Chưa đúng. Đáp án: <b>{answer}</b></>}</Verdict></div>}
    {children}
  </div>;
}
