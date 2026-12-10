import { useState } from 'react';
import { RichText } from './ExamQuestionView';
import { isExample, textLength, type SectionIntro } from './examFlow';

/** Câu lệnh của mục và các gợi ý ngắn, nằm ngay trên câu hỏi. */
export function IntroLead({ intro, big = false }: { intro: SectionIntro; big?: boolean }) {
  const Tag = big ? 'h2' : 'p';
  return <>
    {intro.lead && <Tag className={big ? 'ex-sec' : 'ex-lead'} lang="en">{intro.lead}</Tag>}
    {intro.guide && <details className="ex-more"><summary>Hướng dẫn phần nghe</summary><RichText value={intro.guide} /></details>}
    {intro.notes.map((html, i) => <div key={i} className={`ex-note ${isExample(html) ? 'ex-note--eg' : ''}`}><RichText value={html} /></div>)}
  </>;
}

/** Bài đọc, bảng hoặc tranh của mục: cuộn riêng, đứng cạnh câu hỏi trên màn rộng. */
export function Passage({ intro, full = false }: { intro: SectionIntro; full?: boolean }) {
  const [open, setOpen] = useState(full);
  const long = !full && intro.passages.reduce((n, p) => n + textLength(p.html || p.title || ''), 0) > 420;
  return <div className={`ex-passage ${full ? 'ex-passage--full' : open ? 'ex-passage--open' : ''}`}>
    <div className="passage" tabIndex={full ? undefined : 0} role="region" aria-label="Bài đọc">
      {intro.passages.map((p, i) => <div key={i}>{p.title && <p className="ex-passage__t" lang="en">{p.title}</p>}{p.html && <RichText value={p.html} />}</div>)}
    </div>
    {long && <button type="button" className="txt ex-passage__more" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Thu gọn bài đọc' : 'Mở rộng bài đọc'}</button>}
  </div>;
}
