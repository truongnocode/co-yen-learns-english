/**
 * Seasonal decorations. Christmas runs from 1 December to 6 January (local time) and switches itself off
 * afterwards. `?noel=1` / `?noel=0` in the address forces it on or off (handy to preview out of season).
 */
export function isChristmasSeason(now: Date = new Date()): boolean {
  if (typeof window !== 'undefined') {
    const forced = new URLSearchParams(window.location.search).get('noel');
    if (forced === '1') return true;
    if (forced === '0') return false;
  }
  const month = now.getMonth();
  return month === 11 || (month === 0 && now.getDate() <= 6);
}
