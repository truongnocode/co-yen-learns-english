import { SUPPORTED_GRADES } from '@/data/types';
import { ORN_COLORS, Sheet, orn, ornSize } from '@/noel/ui';

/** Bắt chọn lớp khi hồ sơ chưa có lớp. Chạm quả châu là xong; không đóng được khi chưa chọn. */
const GradeSelectDialog = ({ open, onSelect }: { open: boolean; onSelect: (grade: number) => void }) => (
  <Sheet open={open} onOpenChange={() => {}} title="Em học lớp mấy?" locked>
    <div className="onb__g">{SUPPORTED_GRADES.map((g, i) => <button key={g} type="button" aria-label={g === 10 ? 'Ôn thi vào 10' : `Lớp ${g}`} onClick={() => onSelect(g)} className={orn(ORN_COLORS[i % ORN_COLORS.length])} style={ornSize(70)}><b>{g}</b></button>)}</div>
  </Sheet>
);

export default GradeSelectDialog;
