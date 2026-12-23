/**
 * Grade 10 Writing — four practice sections driven by grade10_writing.json:
 *
 *   1. Letter arranging        (MCQ — pick correct sentence order)
 *   2. Paragraph arranging     (MCQ — pick correct sentence order)
 *   3. Sentence arranging      (free answer — type the full sentence)
 *   4. Sentence rewriting      (free answer — complete with given structure)
 *
 * One question per screen; the pupil moves freely, then submits the whole section.
 *
 * Free-writing with AI grading is planned but not shipped yet — it will wire
 * into a `/api/grade/writing` Worker endpoint when that exists.
 */

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ChevronLeft, LayoutGrid } from "lucide-react";
import PageShell from "@/components/PageShell";
import ReviewAllAnswers from "@/components/ReviewAllAnswers";
import { ListPage, TopicRow } from "@/components/grade10/lists";
import { McqView, PlayBar, PlayScreen, QuestionHead } from "@/components/grade10/play";
import { Result, TextReview } from "@/components/grade10/result";
import { useScrollTop } from "@/components/grade10/useScrollTop";
import { loadGrade10Writing } from "@/data/loader";
import type {
  Grade10WritingArrangeSection,
  Grade10WritingData,
  Grade10WritingFreeAnswerSection,
} from "@/data/types";
import { matchAnswer } from "@/lib/answerMatch";
import { compactExamInstruction } from "@/lib/compactExamContent";
import { Sheet, Waiting } from "@/noel/ui";

type SectionKey =
  | "letterArranging"
  | "paragraphArranging"
  | "sentenceArranging"
  | "sentenceRewriting";

const SECTION_META: Record<SectionKey, { label: string; kind: "mcq" | "free" }> = {
  letterArranging: { label: "Sắp xếp thư, email", kind: "mcq" },
  paragraphArranging: { label: "Sắp xếp đoạn văn", kind: "mcq" },
  sentenceArranging: { label: "Sắp xếp câu", kind: "free" },
  sentenceRewriting: { label: "Viết lại câu", kind: "free" },
};

export default function Grade10WritingPage() {
  const [data, setData] = useState<Grade10WritingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<SectionKey | null>(null);

  useEffect(() => {
    loadGrade10Writing()
      .then(setData)
      .catch(() => { /* báo «Chưa có bài viết nào» */ })
      .finally(() => setLoading(false));
  }, []);
  useScrollTop(active);

  const availableSections = useMemo<SectionKey[]>(() => {
    if (!data) return [];
    return (Object.keys(SECTION_META) as SectionKey[]).filter((k) => !!data[k]);
  }, [data]);

  if (loading) return <PageShell><Waiting>Đang tải bài tập…</Waiting></PageShell>;
  if (!data || availableSections.length === 0) return <PageShell><Waiting>Chưa có bài viết nào.</Waiting></PageShell>;

  if (active) {
    const onExit = () => setActive(null);
    return SECTION_META[active].kind === "mcq"
      ? <ArrangeMcqSection key={active} title={SECTION_META[active].label} section={data[active] as Grade10WritingArrangeSection} onExit={onExit} />
      : <FreeAnswerSection key={active} title={SECTION_META[active].label} section={data[active] as Grade10WritingFreeAnswerSection} onExit={onExit} />;
  }

  return (
    <ListPage title="Luyện viết" lead="Chọn một dạng bài để luyện.">
      <div className="rowlist">
        {availableSections.map((k, i) => <TopicRow key={k} index={i} name={SECTION_META[k].label} note={`${data[k]!.questions.length} câu`} onClick={() => setActive(k)} />)}
      </div>
    </ListPage>
  );
}

// ─── Khung chung: câu trước / câu tiếp / bản đồ / nộp bài ───────────────────

function SectionPlay({ title, onExit, current, setCurrent, done, onSubmit, children }: {
  title: string; onExit: () => void; current: number; setCurrent: (index: number) => void;
  /** Câu nào đã có câu trả lời. */
  done: boolean[]; onSubmit: () => void; children: ReactNode;
}) {
  const [sheet, setSheet] = useState<"map" | "submit" | null>(null);
  const total = done.length;
  const answered = done.filter(Boolean).length;
  const last = current === total - 1;
  useScrollTop(current);
  return (
    <PlayScreen title={title} onExit={onExit} exitLabel="Chọn dạng bài khác">
      <main className="stage">
        <QuestionHead current={current} total={total} />
        {children}
      </main>
      <PlayBar>
        <button type="button" className="round" aria-label="Câu trước" disabled={current === 0} onClick={() => setCurrent(current - 1)}><ChevronLeft aria-hidden /></button>
        {last
          ? <button type="button" className="go" disabled={answered === 0} onClick={() => setSheet("submit")}>Nộp bài</button>
          : <button type="button" className="go" onClick={() => setCurrent(current + 1)}>Câu tiếp →</button>}
        <button type="button" className="round" aria-label="Bản đồ câu hỏi" onClick={() => setSheet("map")}><LayoutGrid aria-hidden /></button>
      </PlayBar>
      <Sheet open={sheet === "map"} onOpenChange={(open) => setSheet(open ? "map" : null)} title="Bản đồ câu hỏi">
        <div className="g10-sheet">
          <div className="dots">
            {done.map((ok, i) => <button key={i} type="button" className={i === current ? "now" : ok ? "done" : ""} aria-label={`Câu ${i + 1}, ${ok ? "đã làm" : "chưa làm"}`} onClick={() => { setCurrent(i); setSheet(null); }}>{i + 1}</button>)}
          </div>
          <div className="legend"><span><i style={{ "--c": "var(--gold)" } as React.CSSProperties} />đã làm</span><span><i />chưa làm</span></div>
          <div className="sheet__acts"><button type="button" className="go go--wide" disabled={answered === 0} onClick={() => setSheet("submit")}>Nộp bài</button></div>
        </div>
      </Sheet>
      <Sheet open={sheet === "submit"} onOpenChange={(open) => setSheet(open ? "submit" : null)} title="Nộp bài nhé?">
        <div className="g10-sheet">
          <p className="dim">{answered === total ? `Em đã làm đủ ${total} câu.` : `Em đã làm ${answered}/${total} câu. Còn ${total - answered} câu chưa làm.`}</p>
          <div className="sheet__acts">
            <button type="button" className="go go--wide" onClick={onSubmit}>Nộp luôn</button>
            <button type="button" className="ghost" onClick={() => setSheet(null)}>Làm tiếp</button>
          </div>
        </div>
      </Sheet>
    </PlayScreen>
  );
}

const ResultActions = ({ onRetry, onExit }: { onRetry: () => void; onExit: () => void }) => (
  <div className="fin__acts">
    <button type="button" className="go" onClick={onRetry}>Làm lại</button>
    <button type="button" className="ghost" onClick={onExit}>Chọn dạng bài khác</button>
  </div>
);

// ─── Arrange (MCQ) ──────────────────────────────────────────────────────────

function ArrangeMcqSection({ section, title, onExit }: { section: Grade10WritingArrangeSection; title: string; onExit: () => void }) {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [current, setCurrent] = useState(0);
  useScrollTop(submitted);

  const score = useMemo(
    () =>
      section.questions.reduce((acc, q, i) => acc + (answers[i] === q.ans ? 1 : 0), 0),
    [answers, section.questions],
  );

  function reset() {
    setAnswers({});
    setSubmitted(false);
    setCurrent(0);
  }

  if (submitted) {
    return (
      <PlayScreen night onExit={onExit}>
        <Result score={score} total={section.questions.length} note={title}>
          <ResultActions onRetry={reset} onExit={onExit} />
          <div className="g10-wide"><ReviewAllAnswers questions={section.questions.map((q, i) => ({ q: q.q, opts: q.opts, ans: q.ans, explain: q.explain, selected: answers[i] ?? null }))} /></div>
        </Result>
      </PlayScreen>
    );
  }

  const q = section.questions[current];
  return (
    <SectionPlay title={title} onExit={onExit} current={current} setCurrent={setCurrent} done={section.questions.map((_, i) => answers[i] !== undefined)} onSubmit={() => setSubmitted(true)}>
      <McqView q={q.q} instruction={compactExamInstruction(section.instruction)} opts={q.opts} ans={q.ans} selected={answers[current] ?? null} submitted={false} reviewMode="after"
        onPick={(idx) => setAnswers((prev) => ({ ...prev, [current]: idx }))} />
    </SectionPlay>
  );
}

// ─── Free answer (type to match) ────────────────────────────────────────────

function FreeAnswerSection({ section, title, onExit }: { section: Grade10WritingFreeAnswerSection; title: string; onExit: () => void }) {
  const [inputs, setInputs] = useState<Record<number, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [current, setCurrent] = useState(0);
  useScrollTop(submitted);

  const verdicts = useMemo(
    () =>
      section.questions.map((q, i) =>
        submitted ? matchAnswer(inputs[i] ?? "", q.answer) : null,
      ),
    [inputs, section.questions, submitted],
  );

  const score = verdicts.filter((v) => v === true).length;

  function reset() {
    setInputs({});
    setSubmitted(false);
    setCurrent(0);
  }

  if (submitted) {
    return (
      <PlayScreen night onExit={onExit}>
        <Result score={score} total={section.questions.length} note={title}>
          <ResultActions onRetry={reset} onExit={onExit} />
          <TextReview rows={section.questions.map((q, i) => ({ q: q.q, input: (inputs[i] ?? "").trim(), correct: verdicts[i] === true, answers: q.answer }))} />
        </Result>
      </PlayScreen>
    );
  }

  const q = section.questions[current];
  return (
    <SectionPlay title={title} onExit={onExit} current={current} setCurrent={setCurrent} done={section.questions.map((_, i) => !!inputs[i]?.trim())} onSubmit={() => setSubmitted(true)}>
      <div className="g10-q">
        <h2 className={`ask ${q.q.length > 110 ? "ask--long" : ""}`}><small>{section.instruction}</small>{q.q}</h2>
        <input className="g10-input" value={inputs[current] ?? ""} aria-label={`Câu ${current + 1}`} placeholder="Gõ câu trả lời…" autoCapitalize="none" autoCorrect="off" spellCheck={false}
          onChange={(e) => setInputs((prev) => ({ ...prev, [current]: e.target.value }))}
          onKeyDown={(e) => { if (e.key === "Enter" && current < section.questions.length - 1) setCurrent(current + 1); }} />
      </div>
    </SectionPlay>
  );
}
