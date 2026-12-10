import type { ComponentProps, CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { RotateCcw } from 'lucide-react';
import ExamSubmission from '@/components/ExamSubmission';
import { Bear, Emo, vnNumber } from '@/noel/ui';
import { examResult, type ExamAttempt } from '@/lib/grade6Exam';
import { itemState, type FlowItem, type FlowPart } from './examFlow';

const praise = (score: number, total: number) => !total ? 'Xong rồi' : score >= 8 ? 'Giỏi lắm' : score >= 5 ? 'Làm tốt lắm' : 'Cố lên';

/** Màn kết quả sau khi nộp. Chỉ nói về phần máy chấm; phần cô chấm ghi rõ là chưa tính. */
export default function ExamResultScreen({ attempt, items, parts, value, noun, backTo, onReview, onReset, onChangeStudent }: {
  attempt: ExamAttempt; items: FlowItem[]; parts: FlowPart[]; value: ComponentProps<typeof ExamSubmission>['value']; noun: string; backTo: string;
  onReview: (wrongOnly: boolean, no?: number) => void; onReset: () => void; onChangeStudent: () => void;
}) {
  const result = examResult(items.map(i => i.question), attempt.answers);
  const wrong = result.total - result.correct;
  const name = attempt.identity?.studentName.trim().split(/\s+/).pop() || 'em';
  return <section id="exam-result" tabIndex={-1} className="fin ex-fin" aria-label="Kết quả bài làm">
    <div className="fin__pals"><Emo name="rabbit" alt="Thỏ" /><Bear /><Emo name="carrot-char" alt="Cà Rốt" /></div>
    <div className="burst"><div className="burst__ring" style={{ '--p': result.total ? Math.round(result.correct / result.total * 100) : 100 } as CSSProperties}>
      <b className="num">{result.total ? result.correct : items.length}</b><small>{result.total ? `đúng trên ${result.total} câu` : 'câu chờ cô chấm'}</small>
    </div></div>
    <h1>{praise(result.score, result.total)}, <span className="shine">{name}</span>!</h1>
    {result.total > 0 && <p>Phần máy chấm: <b>{vnNumber(result.score)} điểm</b></p>}
    {result.manual > 0 && <p>Còn {result.manual} câu cô chấm, chưa tính vào điểm này.</p>}
    <ExamSubmission id={attempt.submissionId!} identity={attempt.identity} autoSend={!!attempt.identity} value={value} />
    <div className="fin__acts">
      {wrong > 0 && <button type="button" className="go" onClick={() => onReview(true)}>Xem {wrong} câu sai</button>}
      <button type="button" className={wrong > 0 ? 'ghost' : 'go'} onClick={() => onReview(false)}>Xem lại cả bài</button>
      <Link className="ghost" to={backTo}>Chọn {noun} khác</Link>
      <button type="button" className="ghost" onClick={onReset}><RotateCcw aria-hidden /> Làm lại từ đầu</button>
    </div>
    <div className="beads">{parts.map(part => {
      const states = part.items.map(item => itemState(item.question, attempt));
      const scored = states.filter(s => s !== 'wait').length;
      return <div key={part.key} className="beads__row"><span>{part.label}</span><div>
        {part.items.map((item, i) => <button key={item.question.id} type="button" className={`bead ${states[i] === 'wrong' ? 'bad' : states[i] === 'wait' ? 'wait' : ''}`} onClick={() => onReview(false, item.no)} aria-label={`Câu ${item.no}: ${states[i] === 'right' ? 'đúng' : states[i] === 'wrong' ? 'sai' : 'cô chấm'}. Xem lại`} />)}
      </div><span className="num">{scored ? `${states.filter(s => s === 'right').length}/${scored}` : 'chờ cô'}</span></div>;
    })}</div>
    <div className="legend ex-legend">
      <span><i style={{ '--c': 'var(--gold)' } as CSSProperties} />đúng</span>
      {wrong > 0 && <span><i style={{ '--c': 'var(--red)' } as CSSProperties} />sai, chạm để xem</span>}
      {result.manual > 0 && <span><i className="ex-dash" />cô chấm</span>}
    </div>
    <button type="button" className="txt ex-fin__who" onClick={onChangeStudent}>Đổi học sinh</button>
  </section>;
}
