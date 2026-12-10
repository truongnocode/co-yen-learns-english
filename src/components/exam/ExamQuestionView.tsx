import { useMemo } from 'react';
import { Check, X } from 'lucide-react';
import { Emo, Say } from '@/noel/ui';
import { compactExamHtml } from '@/lib/compactExamContent';
import { splitExamChoices } from '@/lib/examChoiceLayout';
import { isAutoScored, isCorrectExamAnswer, type ExamAttempt, type ExamMode, type ExamQuestion } from '@/lib/grade6Exam';
import { stripChoiceLabel, textLength } from './examFlow';

const COLORS = ['red', 'gold', 'pine', 'ice', 'pink', 'violet'];

export function RichText({ value }: { value: string }) {
  // Only trusted static HTML produced by the local DOCX importer; never student HTML.
  const compact = useMemo(() => compactExamHtml(value), [value]);
  return <div className="exam-source" lang="en" dangerouslySetInnerHTML={{ __html: compact }} />;
}

function Explanation({ value, title }: { value: string; title: string }) {
  // Reviewed Vietnamese explanations from the static exam data (never student input).
  return <div className="exam-explanation" lang="vi"><b>{title}</b><div dangerouslySetInnerHTML={{ __html: value }} /></div>;
}

type Verdict = 'right' | 'wrong' | 'off' | '';
const Tag = ({ verdict }: { verdict: Verdict }) => verdict === 'right' ? <span className="ex-tag"><Check aria-hidden />đáp án</span> : verdict === 'wrong' ? <span className="ex-tag ex-tag--no"><X aria-hidden />em chọn</span> : null;

/** Một câu hỏi: đề bài, ô trả lời, và lời Gấu giải thích sau khi chấm. */
export default function ExamQuestionView({ question: q, attempt, mode, onAnswer, onCheck, narrow = false }: { question: ExamQuestion; attempt: ExamAttempt; mode: ExamMode; onAnswer: (id: string, answer: string) => void; onCheck: (id: string) => void; narrow?: boolean }) {
  const value = attempt.answers[q.id] ?? '';
  const revealed = attempt.submitted || (mode === 'practice' && attempt.checked.includes(q.id));
  const scored = isAutoScored(q);
  const correct = isCorrectExamAnswer(q, value);
  const locked = attempt.submitted || (revealed && scored);
  const prompt = useMemo(() => compactExamHtml(q.html, { questionNumber: q.number, manual: q.kind === 'manual' }), [q.html, q.number, q.kind]);
  const layout = useMemo(() => splitExamChoices(prompt, q.options), [prompt, q.options]);
  const choices = useMemo(() => layout?.choices.map(choice => stripChoiceLabel(choice.html, choice.label)), [layout]);
  const stem = layout?.stemHtml ?? prompt;
  const size = useMemo(() => {
    const length = textLength(stem);
    const blocks = (stem.match(/<p|<li|<br/g) ?? []).length;
    if (!length && !/<img/.test(stem)) return null;
    return length > 190 || blocks > 4 ? 'sm' : length > 80 || blocks > 2 ? 'md' : 'lg';
  }, [stem]);
  const multipleBlanks = (prompt.match(/____/g)?.length ?? 0) > 1;
  const verdict = (option: string): Verdict => !revealed || !scored ? '' : q.answers.includes(option) ? 'right' : value === option ? 'wrong' : 'off';
  const pick = (option: string) => ({ type: 'button' as const, disabled: locked, 'aria-pressed': value === option, onClick: () => onAnswer(q.id, option) });
  const look = (option: string) => `${value === option ? 'on' : ''} ${verdict(option)}`;
  return <article id={q.id} className="ex-q" aria-label={`Câu ${q.number}`}>
    {size ? <div className={`ask ex-ask ex-ask--${size}`}><RichText value={stem} /></div> : <p className="ask ex-ask">Câu ({q.number})</p>}
    {q.options ? layout ? <div role="group" aria-label={`Đáp án câu ${q.number}`} className={`ans ${!narrow && layout.size !== 'long' ? 'ans--2' : ''}`}>
      {q.options.map((option, index) => <button key={option} {...pick(option)} aria-label={option} aria-describedby={`option-${q.id}-${option}`} className={`a ${look(option)}`}>
        <span className={`bb bb--${COLORS[index % COLORS.length]}`} aria-hidden="true">{option}</span>
        <span id={`option-${q.id}-${option}`} className="ex-a"><RichText value={choices![index]} /></span><Tag verdict={verdict(option)} />
      </button>)}
    </div> : q.kind === 'tf' ? <div role="group" aria-label={`Đáp án câu ${q.number}`} className="tf">
      {q.options.map(option => <button key={option} {...pick(option)} aria-label={option === 'T' ? 'T · Đúng' : 'F · Sai'} className={`bb bb--${option === 'T' ? 'pine' : 'red'} ${look(option)}`}>
        {option === 'T' ? <Check className="ico" aria-hidden /> : <X className="ico" aria-hidden />}{option === 'T' ? 'True' : 'False'}<small>{option === 'T' ? 'Đúng' : 'Sai'}</small><Tag verdict={verdict(option)} />
      </button>)}
    </div> : <div role="group" aria-label={`Đáp án câu ${q.number}`} className="ex-letters">
      {q.options.map((option, index) => <button key={option} {...pick(option)} aria-label={option} className={`bb bb--${COLORS[index % COLORS.length]} ${look(option)}`}>{option}<Tag verdict={verdict(option)} /></button>)}
    </div> : <>
      <label htmlFor={`answer-${q.id}`} className="sr-only">{q.kind === 'manual' ? 'Bài làm của em' : 'Câu trả lời của em'}</label>
      {q.kind === 'manual' ? <>
        <textarea id={`answer-${q.id}`} className="write" lang="en" value={value} disabled={locked} maxLength={10000} onChange={e => onAnswer(q.id, e.target.value)} rows={6} placeholder="Viết bài hoặc ghi chú để luyện nói…" />
        <div className="under"><span className="num">{value.trim() ? value.trim().split(/\s+/).length : 0} từ</span><span>Phần này cô chấm</span></div>
      </> : <>
        <div className="ex-type">
          <input id={`answer-${q.id}`} className={revealed && scored ? correct ? 'right' : 'wrong' : ''} lang="en" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} value={value} disabled={locked} maxLength={1000} onChange={e => onAnswer(q.id, e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && mode === 'practice' && value.trim()) onCheck(q.id); }} placeholder="Nhập đáp án…" />
          {mode === 'practice' && !attempt.submitted && <button type="button" aria-label="Kiểm tra câu này" className={`ghost ${revealed ? 'invisible' : ''}`} disabled={!value.trim()} onClick={() => onCheck(q.id)}>Kiểm tra</button>}
        </div>
        {multipleBlanks && <p className="ex-hint">Nhập các phần theo thứ tự, cách nhau bằng dấu /.</p>}
      </>}
    </>}
    {layout?.afterHtml && <div className="ex-hint"><RichText value={layout.afterHtml} /></div>}
    {q.note && (!scored || revealed) && <p className="ex-hint">{q.note}</p>}
    {revealed && <div role="status" className="why ex-why">
      <Emo name="bear" />
      <Say who={!scored ? undefined : !value.trim() ? 'Em chưa trả lời câu này.' : correct ? '✓ Chính xác!' : q.kind === 'text' ? 'Câu trả lời chưa khớp đáp án mẫu.' : 'Em chưa chọn đúng.'}>
        {scored ? <p>Đáp án{q.kind === 'text' ? ' mẫu' : ''}: <strong lang="en">{q.kind === 'text' ? q.answers[0] : q.answers.join(' / ')}</strong></p> : <p>{q.kind === 'manual' ? 'Em có thể nhờ cô xem và chấm bài này.' : 'Câu này không tính vào điểm tự động.'}</p>}
        {q.explanation && <Explanation value={q.explanation} title={q.kind === 'manual' ? 'Gợi ý làm bài' : 'Giải thích'} />}
        {q.referenceHtml && <details className="ex-more"><summary>{q.kind === 'manual' ? 'Xem hướng dẫn / bài tham khảo' : 'Xem đối chiếu đáp án'}</summary><RichText value={q.referenceHtml} /></details>}
      </Say>
    </div>}
  </article>;
}
