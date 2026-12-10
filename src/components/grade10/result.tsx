import type { ReactNode } from 'react';
import { CheckCircle2, MinusCircle, XCircle } from 'lucide-react';
import { Bear, Emo } from '@/noel/ui';
import '@/pages/grade10.css';

/** Kết quả: ba bạn, vòng điểm, một câu khen thật lòng. Đặt trong màn cảnh đêm. */
export function Result({ score, total, name, note, showTotal = false, headline, children }: { score: number; total: number; name?: string; note?: ReactNode; showTotal?: boolean; headline?: string; children?: ReactNode }) {
  const pct = total ? Math.round((score / total) * 100) : 0;
  const praise = headline ?? (pct >= 80 ? 'Giỏi lắm' : pct >= 50 ? 'Khá tốt rồi' : 'Cố thêm chút nữa nhé');
  return <main className="fin">
    <div className="fin__pals" aria-hidden="true"><Emo name="rabbit" /><Bear /><Emo name="carrot-char" /></div>
    <div className="burst"><div className="burst__ring" style={{ '--p': pct } as React.CSSProperties}>
      <b className={`num ${showTotal ? 'g10-sum' : ''}`}>{showTotal ? `${score}/${total}` : score}</b>
      <small>{showTotal ? 'câu đúng' : `đúng trên ${total} câu`}</small>
    </div></div>
    <h1>{praise}{name && <>, <span className="shine">{name}</span></>}!</h1>
    {note && <p>{note}</p>}
    {children}
  </main>;
}

export interface TextReviewRow { q: string; input: string; correct: boolean; answers: string[] }
/** Xem lại các câu gõ chữ. */
export function TextReview({ rows }: { rows: TextReviewRow[] }) {
  return <section className="g10-review nx-panel" aria-label="Xem lại đáp án">
    <h2>Xem lại đáp án</h2>
    <div className="rowlist">
      {rows.map((row, i) => <div key={i} className="g10-row">
        {row.correct ? <CheckCircle2 className="g10-ok" aria-hidden /> : row.input ? <XCircle className="g10-no" aria-hidden /> : <MinusCircle className="g10-miss" aria-hidden />}
        <span className="grow">
          <span className="g10-row__q"><span className="num">Câu {i + 1}.</span> {row.q}</span>
          <small>{row.correct ? 'Đúng: ' : row.input ? 'Em viết: ' : 'Em chưa trả lời'}{row.input && <span className={row.correct ? 'g10-ok' : 'g10-no'}>{row.input}</span>}</small>
          {!row.correct && <small>Đáp án: <span className="g10-ok">{row.answers.join(' / ')}</span></small>}
        </span>
      </div>)}
    </div>
  </section>;
}
