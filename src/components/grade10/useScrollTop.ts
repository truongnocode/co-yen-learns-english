import { useEffect } from 'react';

/** Đổi câu / đổi màn thì về đầu trang, vì không có chuyển đường dẫn. */
export function useScrollTop(key: unknown) {
  useEffect(() => { if (window.scrollY > 0) window.scrollTo(0, 0); }, [key]);
}
