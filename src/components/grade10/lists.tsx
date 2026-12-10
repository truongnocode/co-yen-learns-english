import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import PageBack from '@/components/PageBack';
import PageShell from '@/components/PageShell';
import { ORN_COLORS, orn, ornSize } from '@/noel/ui';
import '@/pages/grade10.css';

/** Màn danh sách: Quay lại + tên màn + một câu. Không truyền onBack thì về trang trước. */
export function ListPage({ title, lead, onBack, children }: { title: string; lead?: string; onBack?: () => void; children: ReactNode }) {
  return <PageShell><main className="nx-wrap g10">
    {onBack ? <button type="button" className="nx-back" onClick={onBack}><ChevronLeft aria-hidden /> Quay lại</button> : <PageBack />}
    <h1 className="nx-title">{title}</h1>
    {lead && <p className="nx-lead">{lead}</p>}
    {children}
  </main></PageShell>;
}

/** Một hàng chọn chủ đề, có quả châu đánh số. */
export function TopicRow({ index, name, note, badge, onClick }: { index: number; name: string; note: string; badge?: ReactNode; onClick: () => void }) {
  return <button type="button" onClick={onClick}>
    <span className={orn(ORN_COLORS[index % ORN_COLORS.length])} style={ornSize(46)} aria-hidden>{badge ?? index + 1}</span>
    <span className="grow"><b>{name}</b><small>{note}</small></span>
    <ChevronRight className="ico" aria-hidden />
  </button>;
}
