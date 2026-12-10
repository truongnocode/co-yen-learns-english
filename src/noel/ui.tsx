import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X as Close } from 'lucide-react';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { isChristmasSeason } from '@/lib/season';
import { emojiPic, noelPic, noelPicFallback, type EmojiPic, type NoelPic } from './pics';

/** Hình 3D «Đêm tuyết». Trang trí thì để alt rỗng. */
export function Pic({ name, className, alt = '', style }: { name: NoelPic; className?: string; alt?: string; style?: CSSProperties }) {
  const [src, setSrc] = useState(() => noelPic(name));
  return <img src={src} alt={alt} className={className} style={style} draggable={false} onError={() => { const png = noelPicFallback(name); if (src !== png) setSrc(png); }} />;
}
/** Hình 3D Fluent có sẵn (Gấu, Thỏ, Cà Rốt, sách, bút…). */
export function Emo({ name, className, alt = '' }: { name: EmojiPic; className?: string; alt?: string }) {
  return <img src={emojiPic(name)} alt={alt} className={className} draggable={false} />;
}
/** Gấu; mùa Giáng sinh thì đội mũ. */
export function Bear({ className = '' }: { className?: string }) {
  return <span className={`hat ${className}`}><img src={emojiPic('bear')} alt="Gấu" draggable={false} />{isChristmasSeason() && <Pic name="santa-hat" className="hat__h" />}</span>;
}
export type OrnColor = 'gold' | 'red' | 'pine' | 'ice' | 'pink' | 'violet';
export const ORN_COLORS: OrnColor[] = ['gold', 'red', 'ice', 'pink', 'violet', 'pine'];
/** Class của quả châu 3D; gắn cho <button>, <a> hoặc <span>. Cỡ đặt bằng --sz. */
export const orn = (color: OrnColor, extra = '') => `bb orn bb--${color} ${extra}`;
export const ornSize = (px: number) => ({ '--sz': `${px}px` }) as CSSProperties;

/** Ngăn kéo trượt từ dưới lên (điện thoại) / hộp giữa màn (máy tính). */
export function Sheet({ open, onOpenChange, title, children, hideTitle = false, locked = false }: { open: boolean; onOpenChange: (open: boolean) => void; title: string; children: ReactNode; hideTitle?: boolean; locked?: boolean }) {
  return <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
    <DialogPrimitive.Portal>
      <div className="nx">
        <DialogPrimitive.Overlay className="sheet-bg">
          <DialogPrimitive.Content className="sheet" aria-describedby={undefined}>
            <DialogPrimitive.Title className={hideTitle ? 'sr-only' : ''} asChild><h2>{title}</h2></DialogPrimitive.Title>
            {children}
            {!locked && <DialogPrimitive.Close className="sheet__x" aria-label="Đóng"><Close aria-hidden /></DialogPrimitive.Close>}
          </DialogPrimitive.Content>
        </DialogPrimitive.Overlay>
      </div>
    </DialogPrimitive.Portal>
  </DialogPrimitive.Root>;
}
/** Đang tải: Gấu nhún. */
export function Waiting({ children = 'Đang tải…' }: { children?: ReactNode }) {
  return <div className="nx-wait" role="status"><Emo name="bear" />{children}</div>;
}
/** Bong bóng lời nói. */
export function Say({ who, children }: { who?: string; children: ReactNode }) {
  return <div className="say">{who && <b>{who}</b>}{children}</div>;
}
/** 8.5 → «8,5» */
export const vnNumber = (value: number, digits = 1) => value.toLocaleString('vi-VN', { maximumFractionDigits: digits });
