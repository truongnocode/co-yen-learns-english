/**
 * Kết quả chấm nói sau khi AI nghe bản thu.
 * Màu luôn kèm hình: đúng → xanh + dấu tích, gần đúng → vàng, sai → hồng, thiếu → gạch ngang.
 */

import { CheckCircle2, XCircle, AlertCircle } from "lucide-react";
import type { SpeakingVerdict } from "@/lib/api-client";
import { Bear, Say } from "@/noel/ui";
import "@/pages/learn.css";

export function SpeakingFeedback({ verdict }: { verdict: SpeakingVerdict }) {
  return (
    <div className="lp-vd">
      <div className="lp-vd__s">
        <p className="readout">{verdict.overall_score}<small>/100</small></p>
        <div>
          <span>Chính xác <b>{verdict.accuracy_score}</b></span>
          <span>Trôi chảy <b>{verdict.fluency_score}</b></span>
        </div>
      </div>

      <div className="lp-vd__w">
        {verdict.words.map((w, i) => (
          <span key={i} className={w.verdict} title={w.tip ? `${w.heard || "(không nghe thấy)"}  ·  ${w.tip}` : w.heard || "(không nghe thấy)"}>
            {w.verdict === "correct" && <CheckCircle2 aria-hidden />}
            {w.verdict === "wrong" && <XCircle aria-hidden />}
            {w.verdict === "close" && <AlertCircle aria-hidden />}
            {w.target}
          </span>
        ))}
      </div>
      {verdict.extra_words.length > 0 && <p className="dim font-semibold">Em nói thừa: {verdict.extra_words.join(", ")}</p>}

      <div className="lp-guide" style={{ marginTop: 22 }}><Bear /><Say who="Cô nhận xét">{verdict.vn_feedback}</Say></div>

      <details>
        <summary>Máy nghe được gì?</summary>
        <p>"{verdict.transcript || "(im lặng)"}"</p>
      </details>
    </div>
  );
}
