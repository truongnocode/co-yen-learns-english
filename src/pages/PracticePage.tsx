import { useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList } from 'lucide-react';
import PageShell from '@/components/PageShell';
import ExamCollections from '@/components/ExamCollections';
import { useAuth } from '@/contexts/AuthContext';
import type { EmojiPic, NoelPic } from '@/noel/pics';
import { Emo, Pic, Sheet, orn, type OrnColor } from '@/noel/ui';

interface Game { label: string; to: string; noel?: NoelPic; emo?: EmojiPic; color: OrnColor; phone: [x: number, y: number, size: number]; wide: [x: number, y: number, size: number] }
const games = (grade: number): Game[] => [
  { label: 'Nối từ', emo: 'books', color: 'gold', to: `/practice/word-match/${grade}`, phone: [28, 100, 150], wide: [15, 150, 190] },
  { label: 'Nghe chọn tranh', noel: 'picture', color: 'ice', to: `/practice/listen-picture/${grade}`, phone: [74, 120, 124], wide: [35, 100, 150] },
  { label: 'Lật thẻ', emo: 'joystick', color: 'pink', to: `/practice/flashcard-match/${grade}`, phone: [50, 250, 114], wide: [54, 150, 170] },
  { label: 'Xếp câu', emo: 'pencil', color: 'pine', to: `/practice/sentence-puzzle/${grade}`, phone: [19, 312, 118], wide: [73, 100, 150] },
  { label: 'Luyện nói theo', emo: 'mic', color: 'violet', to: `/practice/shadowing/${grade}`, phone: [77, 345, 126], wide: [90, 210, 160] },
  { label: 'Ôn từ sắp quên', emo: 'star', color: 'red', to: '/practice/srs-review', phone: [46, 445, 126], wide: [28, 310, 165] },
  { label: 'Giơ tay chọn đáp án', noel: 'camera', color: 'ice', to: `/practice/camera/${grade}`, phone: [19, 555, 118], wide: [47, 360, 150] },
  { label: 'Tự tạo đề', emo: 'rocket', color: 'gold', to: '/test/custom', phone: [78, 575, 122], wide: [65, 310, 155] },
  { label: 'Nghe chọn nghĩa', noel: 'headphones', color: 'pine', to: `/practice/listen/${grade}`, phone: [49, 675, 124], wide: [9, 380, 150] },
  { label: 'Đọc theo video', emo: 'movie', color: 'pink', to: '/video-lessons', phone: [20, 790, 124], wide: [84, 420, 150] },
];

/** «Chơi»: mỗi trò một quả châu. */
export default function PracticePage() {
  const { profile } = useAuth();
  const grade = profile?.grade || 6;
  const [exams, setExams] = useState(false);
  return <PageShell>
    <main className="nx-top">
      <div className="head"><h1>Chơi mà học</h1><p>Chạm một quả châu. Mỗi lượt khoảng 3 phút.</p></div>
      <div className="pond">
        {games(grade).map((g, i) => <Link key={g.label} to={g.to} className={orn(g.color, 'gm')} style={{ '--mx': `${g.phone[0]}%`, '--my': `${g.phone[1]}px`, '--ms': `${g.phone[2]}px`, '--dx': `${g.wide[0]}%`, '--dy': `${g.wide[1]}px`, '--ds': `${g.wide[2]}px`, '--d': `${2.4 + (i % 4) * 0.5}s` } as CSSProperties}>
          {g.noel ? <Pic name={g.noel} /> : <Emo name={g.emo!} />}<b>{g.label}</b>
        </Link>)}
      </div>
      <div className="extras"><button type="button" className="ghost" onClick={() => setExams(true)}><ClipboardList aria-hidden /> Làm đề {grade === 10 ? 'vào 10' : `lớp ${grade}`}</button></div>
    </main>
    <Sheet open={exams} onOpenChange={setExams} title={grade === 10 ? 'Đề ôn vào 10' : `Đề của lớp ${grade}`}><ExamCollections grade={grade} onPick={() => setExams(false)} /></Sheet>
  </PageShell>;
}
