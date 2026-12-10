// Bộ hình 3D «Đêm tuyết» (Codex tạo, owner duyệt 10/12/2026). WebP là bản chính; PNG cùng tên chỉ dùng cho Safari < 14.
const webp = import.meta.glob<string>('../assets/noel/*.webp', { eager: true, import: 'default', query: '?url' });
const png = import.meta.glob<string>('../assets/noel/*.png', { eager: true, import: 'default', query: '?url' });
const emoji = import.meta.glob<string>('../assets/emoji/*.{png,svg}', { eager: true, import: 'default', query: '?url' });

export type NoelPic =
  | 'tree' | 'tree-bare' | 'snowman' | 'gifts' | 'reindeer' | 'cottage' | 'sleigh' | 'santa-hat' | 'snow-globe' | 'moon'
  | 'flame' | 'camera' | 'headphones' | 'picture' | 'bicycle' | 'apple' | 'bell' | 'candy-cane';
export type EmojiPic =
  | 'bear' | 'rabbit' | 'carrot-char' | 'books' | 'gradcap' | 'joystick' | 'mic' | 'movie' | 'open-book' | 'pencil' | 'rocket' | 'star' | 'trophy';

export const noelPic = (name: NoelPic) => webp[`../assets/noel/${name}.webp`];
export const noelPicFallback = (name: NoelPic) => png[`../assets/noel/${name}.png`];
export const emojiPic = (name: EmojiPic) => emoji[`../assets/emoji/${name}.png`] ?? emoji[`../assets/emoji/${name}.svg`];

/** Safari < 14 không đọc WebP: thêm class `no-webp` để CSS đổi ảnh nền sang PNG. */
export function detectWebp() {
  const probe = new Image();
  probe.onerror = () => document.documentElement.classList.add('no-webp');
  probe.src = 'data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA';
}
