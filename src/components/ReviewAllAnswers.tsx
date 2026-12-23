import { useState } from "react";
import { ChevronDown, ChevronUp, CheckCircle2, XCircle } from "lucide-react";
import ExplanationBox from "./ExplanationBox";
import SignVisual from "./SignVisual";

interface ReviewQuestion {
  q: string;
  opts: string[];
  ans: number;
  explain?: string;
  selected: number | null; // user's answer, null = unanswered
  sign?: string;
  image?: string;
}

interface ReviewAllAnswersProps {
  questions: ReviewQuestion[];
}

const ReviewAllAnswers = ({ questions }: ReviewAllAnswersProps) => {
  const [expanded, setExpanded] = useState(false);

  if (questions.length === 0) return null;

  const correctCount = questions.filter((q) => q.selected === q.ans).length;

  return (
    <div className="mt-4 text-left">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
        className="flex min-h-[54px] w-full items-center justify-between rounded-full border-2 border-border bg-transparent px-6 font-display text-base font-bold text-foreground hover:bg-muted/50"
      >
        <span>Xem lại đáp án ({correctCount}/{questions.length} đúng)</span>
        {expanded ? <ChevronUp className="h-5 w-5 shrink-0" aria-hidden /> : <ChevronDown className="h-5 w-5 shrink-0" aria-hidden />}
      </button>

      {expanded && (
        <div className="mt-2 animate-in fade-in-0">
          {questions.map((q, i) => {
            const isCorrect = q.selected === q.ans;
            const isUnanswered = q.selected === null;

            return (
              <div key={i} className={`py-5 ${i ? "border-t border-border" : ""}`}>
                <div className="mb-1 flex items-center text-sm font-bold">
                  <span className="mr-2 text-muted-foreground">Câu {i + 1}</span>
                  {isUnanswered ? (
                    <span className="text-warning">Chưa trả lời</span>
                  ) : isCorrect ? (
                    <span className="inline-flex items-center text-success"><CheckCircle2 className="mr-1 h-4 w-4" aria-hidden />Đúng</span>
                  ) : (
                    <span className="inline-flex items-center text-destructive"><XCircle className="mr-1 h-4 w-4" aria-hidden />Chưa đúng</span>
                  )}
                </div>

                {(q.sign || q.image) && <SignVisual sign={q.sign} image={q.image} className="mb-2" />}

                <p className="mb-2 text-base font-semibold leading-relaxed text-foreground">{q.q}</p>

                <div>
                  {q.opts.map((opt, j) => (
                    <div
                      key={j}
                      className={`break-words py-1 text-base ${
                        j === q.ans ? "font-bold text-success" : j === q.selected ? "text-destructive line-through" : "text-muted-foreground"
                      }`}
                    >
                      <span className="mr-1 font-bold">{String.fromCharCode(65 + j)}.</span>
                      {opt}
                      {j === q.ans && " ✓"}
                      {j === q.selected && j !== q.ans && " ✗"}
                    </div>
                  ))}
                </div>

                {q.explain && (
                  <ExplanationBox
                    explain={q.explain}
                    isCorrect={isCorrect}
                    correctAnswer={q.opts[q.ans]}
                    correctIndex={q.ans}
                    opts={q.opts}
                    selectedIndex={q.selected}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ReviewAllAnswers;
