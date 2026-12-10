import { motion } from "framer-motion";
import type { DiagnosticReport } from "@/lib/diagnostics";

interface Props {
  report: DiagnosticReport;
}

const tone = (pct: number) => (pct >= 70 ? "success" : pct >= 50 ? "warning" : "destructive");
const TEXT = { success: "text-success", warning: "text-warning", destructive: "text-destructive" };
const FILL = { success: "bg-success", warning: "bg-warning", destructive: "bg-destructive" };

const ExamReport = ({ report }: Props) => {
  const { pct, competencies, weakAreas, recommendations } = report;

  return (
    <div className="text-left">
      <div className="mb-6 text-center">
        <div className="font-display text-6xl font-extrabold text-primary tabular-nums">{report.totalScore}/{report.totalQuestions}</div>
        <div className="mt-1 text-base font-semibold text-muted-foreground">{pct}% · {pct >= 80 ? "Xuất sắc!" : pct >= 60 ? "Khá tốt!" : "Cần cố gắng thêm"}</div>
      </div>

      <h3 className="mb-3 font-display text-lg font-extrabold text-foreground">Phân tích năng lực</h3>
      {competencies.map((c) => (
        <div key={c.category} className="mb-3">
          <div className="mb-1 flex items-center justify-between">
            <span className="mr-2 min-w-0 truncate text-sm font-bold text-foreground">{c.label}</span>
            <span className={`shrink-0 text-sm font-extrabold tabular-nums ${TEXT[tone(c.pct)]}`}>{c.correct}/{c.total} ({c.pct}%)</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              style={{ width: `${c.pct}%`, transformOrigin: "0 50%" }}
              className={`h-full rounded-full ${FILL[tone(c.pct)]}`}
            />
          </div>
        </div>
      ))}

      {weakAreas.length > 0 && (
        <div className="mt-6 border-t border-border pt-5">
          <h3 className="mb-2 font-display text-lg font-extrabold text-foreground">Cần luyện thêm</h3>
          {weakAreas.map((w) => (
            <p key={w.category} className="py-0.5 text-base font-semibold text-destructive">{w.label}: đúng {w.pct}%</p>
          ))}
        </div>
      )}

      {recommendations.length > 0 && (
        <div className="mt-6 border-t border-border pt-5">
          <h3 className="mb-2 font-display text-lg font-extrabold text-foreground">Gợi ý ôn tập</h3>
          <ul className="list-disc pl-5 text-base leading-relaxed text-muted-foreground">
            {recommendations.map((r, i) => (
              <li key={i} className="py-0.5">{r}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default ExamReport;
