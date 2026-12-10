import { Eye, EyeOff, Timer } from 'lucide-react';
import QuizSettingsBar, { type ReviewMode } from '@/components/QuizSettingsBar';
import { Sheet } from '@/noel/ui';

export interface QuizSettings { reviewMode: ReviewMode; onReviewModeChange: (mode: ReviewMode) => void; timeLimit: number; onTimeLimitChange: (minutes: number) => void }

/** Hai nút nhỏ cho biết đang làm bài theo cách nào; chạm để đổi. */
export function SettingsPills({ reviewMode, timeLimit, onOpen }: { reviewMode: ReviewMode; timeLimit: number; onOpen: () => void }) {
  return <div className="pills g10-set">
    <button type="button" className="pill" onClick={onOpen}>{reviewMode === 'instant' ? <><Eye aria-hidden /> Xem đáp án từng câu</> : <><EyeOff aria-hidden /> Xem đáp án khi xong</>}</button>
    <button type="button" className="pill" onClick={onOpen}><Timer aria-hidden /> {timeLimit > 0 ? `${timeLimit} phút` : 'Không hẹn giờ'}</button>
  </div>;
}

export function SettingsSheet({ open, onOpenChange, ...settings }: QuizSettings & { open: boolean; onOpenChange: (open: boolean) => void }) {
  return <Sheet open={open} onOpenChange={onOpenChange} title="Cách làm bài">
    <div className="g10-sheet">
      <QuizSettingsBar {...settings} />
      <button type="button" className="go go--wide" onClick={() => onOpenChange(false)}>Xong</button>
    </div>
  </Sheet>;
}
