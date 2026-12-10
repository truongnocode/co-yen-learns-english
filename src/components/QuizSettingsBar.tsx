import { Eye, EyeOff, Timer } from "lucide-react";

export type ReviewMode = "instant" | "after";

interface QuizSettingsBarProps {
  reviewMode: ReviewMode;
  onReviewModeChange: (mode: ReviewMode) => void;
  timeLimit: number; // minutes, 0 = no limit
  onTimeLimitChange: (minutes: number) => void;
}

const QUICK_TIMES = [10, 15, 30, 45, 60];
const pill = (on: boolean) =>
  `mb-2 mr-2 inline-flex min-h-[44px] items-center rounded-full border-2 px-4 text-sm font-bold ${
    on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-transparent text-foreground hover:bg-muted/50"
  }`;

/** Cách xem đáp án + hẹn giờ. Không khung, chỉ là hai hàng nút. */
const QuizSettingsBar = ({ reviewMode, onReviewModeChange, timeLimit, onTimeLimitChange }: QuizSettingsBarProps) => {
  return (
    <div className="mb-5">
      <div role="group" aria-label="Chế độ xem đáp án">
        <p className="mb-2 text-sm font-bold text-muted-foreground">Xem đáp án</p>
        <button type="button" aria-pressed={reviewMode === "instant"} onClick={() => onReviewModeChange("instant")} className={pill(reviewMode === "instant")}>
          <Eye className="mr-2 h-4 w-4 shrink-0" aria-hidden />
          Xem ngay từng câu
        </button>
        <button type="button" aria-pressed={reviewMode === "after"} onClick={() => onReviewModeChange("after")} className={pill(reviewMode === "after")}>
          <EyeOff className="mr-2 h-4 w-4 shrink-0" aria-hidden />
          Xem sau khi nộp bài
        </button>
      </div>
      <div role="group" aria-label="Hẹn giờ" className="mt-2">
        <p className="mb-2 text-sm font-bold text-muted-foreground">
          <Timer className="mr-1 inline h-4 w-4" aria-hidden />
          Hẹn giờ
        </p>
        <button type="button" aria-pressed={timeLimit === 0} onClick={() => onTimeLimitChange(0)} className={pill(timeLimit === 0)}>
          Không
        </button>
        {QUICK_TIMES.map((t) => (
          <button key={t} type="button" aria-pressed={timeLimit === t} onClick={() => onTimeLimitChange(t)} className={pill(timeLimit === t)}>
            {t}p
          </button>
        ))}
      </div>
    </div>
  );
};

export default QuizSettingsBar;
