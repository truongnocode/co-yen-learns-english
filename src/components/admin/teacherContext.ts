import { createContext, useContext } from 'react';
import type { Basis, Pupil, PupilGroup, TeacherRow } from '@/lib/teacherData';

export interface TeacherState {
  rows: TeacherRow[]; pupils: Pupil[]; groups: PupilGroup[];
  /** Lượt tải đầu tiên, chưa có gì để hiện. */
  loading: boolean;
  /** Đang tải tiếp các bài cũ hơn hoặc đang làm mới. */
  fetching: boolean;
  error: boolean; truncated: boolean; loadedAt: number;
  refresh: () => void;
  /** 'all' = tính cả bài luyện tập; 'test' = chỉ bài kiểm tra. */
  basis: Basis; setBasis: (basis: Basis) => void;
  /** Bài viết chờ cô chấm, mới nhất trước. */
  waiting: TeacherRow[];
  waitingIds: Set<string>;
  /** Đang hỏi xem bài nào cô đã chấm. */
  checking: boolean; checkError: boolean;
  /** Số bài viết cũ hơn chưa kiểm tra. */
  unchecked: number; checkMore: () => void;
  gradePractice: boolean; setGradePractice: (on: boolean) => void;
  markReviewed: (id: string) => void;
}
export const TeacherContext = createContext<TeacherState | null>(null);
export function useTeacher(): TeacherState {
  const value = useContext(TeacherContext);
  if (!value) throw new Error('useTeacher phải nằm trong TeacherProvider');
  return value;
}
/** Báo cho khung cô giáo biết một bài vừa được chấm (từ bất kỳ màn nào). */
export const REVIEW_SAVED = 'coyen-review-saved';
export const announceReview = (id: string) => window.dispatchEvent(new CustomEvent(REVIEW_SAVED, { detail: id }));
