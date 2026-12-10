const two = (n: number) => String(n).padStart(2, '0');
const WEEKDAY = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

export const timeText = (at: number) => { const d = new Date(at); return `${two(d.getHours())}:${two(d.getMinutes())}`; };
export const dayText = (at: number) => { const d = new Date(at); return `${two(d.getDate())}/${two(d.getMonth() + 1)}`; };
export const fullDay = (at: number) => { const d = new Date(at); return `${WEEKDAY[d.getDay()]}, ${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()}`; };
/** «19:42 hôm nay», «19:42 hôm qua», «19:42 ngày 08/12» */
export function whenText(at: number, now = Date.now()) {
  const start = (value: number) => { const d = new Date(value); d.setHours(12, 0, 0, 0); return d.getTime(); };
  const days = Math.round((start(now) - start(at)) / 86_400_000);
  return `${timeText(at)} ${days === 0 ? 'hôm nay' : days === 1 ? 'hôm qua' : `ngày ${dayText(at)}`}`;
}
export const modeText = (mode: 'practice' | 'test') => (mode === 'test' ? 'Kiểm tra' : 'Luyện tập');

/** Chép chữ vào bộ nhớ tạm, kể cả trên iPad cũ. */
export async function copyText(value: string): Promise<boolean> {
  try { if (navigator.clipboard) { await navigator.clipboard.writeText(value); return true; } } catch { /* thử cách cũ bên dưới */ }
  const area = document.createElement('textarea');
  area.value = value; area.setAttribute('readonly', ''); area.style.position = 'fixed'; area.style.top = '0'; area.style.opacity = '0';
  document.body.appendChild(area); area.select(); area.setSelectionRange(0, value.length);
  try { return document.execCommand('copy'); } catch { return false; } finally { document.body.removeChild(area); }
}
export function downloadText(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url; link.download = name;
  document.body.appendChild(link); link.click(); document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
