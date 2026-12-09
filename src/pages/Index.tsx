import { useCallback } from "react";
import { motion } from "framer-motion";
import { ArrowRight, BookOpen, GraduationCap, MapPin, Phone, Sparkles, Trophy } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import PageShell from "@/components/PageShell";
import { useAuth } from "@/contexts/AuthContext";
import { isOnboarded } from "@/lib/progress";
import { MIDTERM_EXAM_COUNTS, NBPRIMARY_EXAM_COUNTS, NINHBINH_EXAM_COUNTS, NOV2026_EXAM_COUNTS, type ExamGrade } from "@/lib/grade6Exam";
import bearUrl from "@/assets/emoji/bear.png";
import rabbitUrl from "@/assets/emoji/rabbit.png";
import carrotUrl from "@/assets/emoji/carrot-char.svg";
import bookUrl from "@/assets/emoji/open-book.png";
import pencilUrl from "@/assets/emoji/pencil.png";
import rocketUrl from "@/assets/emoji/rocket.png";
import starUrl from "@/assets/emoji/star.png";
import { ChristmasGreeting, SantaHat } from "@/components/Christmas";
import { isChristmasSeason } from "@/lib/season";

const TEACHER = {
  name: "Cô giáo Bùi Yến",
  address: "Xóm 3, Hải Sơn",
  phone: "0344 139948",
  tel: "+84344139948",
};

const smooth = { duration: 0.6, ease: [0.22, 1, 0.36, 1] as const };
const float = (d: number, delay = 0) => ({
  animate: { y: [0, -10, 0] },
  transition: { duration: d, repeat: Infinity, ease: "easeInOut" as const, delay },
});

/**
 * Trang chủ tinh gọn: một "splash" có đúng một nút vào học + linh vật.
 * Điều hướng dùng chung AppNav (qua PageShell) — không còn menu tự chế / section trùng.
 * CTA: chưa tạo tài khoản → /onboarding; đã xong → /dashboard.
 */
const Index = () => {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const onboarded = isOnboarded(profile);
  const xmas = isChristmasSeason();

  const handleCTA = useCallback(() => {
    navigate(onboarded ? "/dashboard" : "/onboarding");
  }, [onboarded, navigate]);

  return (
    <PageShell>
      <header className="relative overflow-hidden px-4 pb-16 pt-28 sm:pt-32 lg:pb-24 lg:pt-40">
        <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-2">
          {/* ── Text + single CTA ── */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...smooth, delay: 0.1 }}
            className="text-center lg:text-left"
          >
            <ChristmasGreeting className="mb-3 mr-2" />
            <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-xp px-4 py-1.5 text-sm font-extrabold text-xp-foreground shadow-1">
              <Sparkles className="h-4 w-4" aria-hidden /> Cho học sinh lớp 3 – lớp 10
            </div>
            <h1 className="font-display text-fluid-display font-extrabold leading-[1.08] text-foreground">
              Học tiếng Anh<br />
              <span className="bg-gradient-to-r from-accent to-streak bg-clip-text text-transparent">vui như chơi game!</span>
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-base font-medium leading-relaxed text-muted-foreground sm:text-body-lg lg:mx-0">
              Cùng <span className="font-bold text-foreground">Gấu, Thỏ và Cà Rốt</span> học theo sách giáo khoa, luyện nghe – nói và ôn thi vào lớp 10.
            </p>

            {/* mobile mascot row */}
            <div className="relative mt-7 flex items-end justify-center md:hidden">
              <div className="absolute inset-x-8 bottom-2 -z-0 h-20 rounded-[50%] bg-primary/10 blur-sm" aria-hidden />
              <img src={rabbitUrl} alt="Thỏ" className="relative h-24 w-auto -rotate-[6deg] drop-shadow-md" />
              <span className="relative z-10 -mx-3"><img src={bearUrl} alt="Gấu" className="h-28 w-auto drop-shadow-md" /><SantaHat className="-top-7 left-1 w-20 -rotate-[14deg]" /></span>
              <img src={carrotUrl} alt="Cà Rốt" className="relative h-28 w-auto rotate-[6deg] drop-shadow-md" />
            </div>

            <div className="mt-8 flex justify-center lg:justify-start">
              <button
                onClick={handleCTA}
                className="btn-press flex w-full items-center justify-center gap-2 rounded-2xl bg-primary px-8 py-4 font-display text-lg font-extrabold text-primary-foreground sm:w-auto"
              >
                {onboarded ? "Vào lớp học" : "Bắt đầu học"} <ArrowRight className="h-5 w-5" aria-hidden />
              </button>
            </div>

            {/* ── Thông tin cô giáo ── */}
            <div className="mx-auto mt-8 max-w-xl rounded-2xl border-2 border-primary/25 bg-card p-4 text-left shadow-1 sm:p-5 lg:mx-0">
              <div className="flex items-center gap-3">
                <span className="rounded-xl bg-primary/10 p-2.5 text-primary"><GraduationCap className="h-6 w-6" aria-hidden /></span>
                <p className="font-display text-xl font-extrabold text-foreground sm:text-2xl">{TEACHER.name}</p>
              </div>
              <div className="mt-3 flex flex-col gap-2 text-base font-semibold text-foreground sm:flex-row sm:flex-wrap sm:gap-x-6">
                <span className="inline-flex items-center gap-2"><MapPin className="h-5 w-5 shrink-0 text-accent" aria-hidden /> {TEACHER.address}</span>
                <a href={`tel:${TEACHER.tel}`} className="inline-flex items-center gap-2 font-extrabold text-primary hover:underline">
                  <Phone className="h-5 w-5 shrink-0" aria-hidden /> {TEACHER.phone}
                </a>
              </div>
            </div>
          </motion.div>

          {/* ── Mascot stage (desktop) ── */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ ...smooth, delay: 0.25 }}
            className="relative mx-auto hidden h-[420px] w-full max-w-lg md:block"
          >
            <div className="absolute right-4 top-8 -z-0 h-60 w-60 rounded-full bg-primary/10" aria-hidden />
            <div className="absolute left-6 bottom-20 -z-0 h-40 w-40 rounded-full bg-accent/10" aria-hidden />
            <div className="absolute left-1/2 bottom-7 h-9 w-72 -translate-x-1/2 rounded-[50%] bg-foreground/5 blur-md" aria-hidden />

            <motion.img src={bookUrl} alt="" {...float(5)} className="absolute left-0 top-14 z-10 h-16 w-16 -rotate-[14deg] drop-shadow-md" aria-hidden />
            <motion.img src={rocketUrl} alt="" {...float(6, 0.4)} className="absolute right-1 top-1 z-10 h-24 w-24 rotate-[12deg] drop-shadow-md" aria-hidden />
            <motion.img src={pencilUrl} alt="" {...float(5.4, 0.9)} className="absolute right-12 top-40 z-30 h-12 w-12 rotate-[20deg] drop-shadow-sm" aria-hidden />
            <motion.img src={starUrl} alt="" {...float(4.4, 0.2)} className="absolute left-8 top-40 z-10 h-9 w-9 -rotate-12" aria-hidden />
            <img src={starUrl} alt="" className="absolute right-1/3 top-4 z-10 h-6 w-6" aria-hidden />
            {xmas && <>
              <motion.span {...float(5.2, 0.6)} className="absolute bottom-44 left-12 z-30 text-7xl drop-shadow-md" aria-hidden>🎄</motion.span>
              <motion.span {...float(4.2, 1.1)} className="absolute bottom-10 right-4 z-30 text-5xl drop-shadow-md" aria-hidden>🎁</motion.span>
              <motion.span {...float(6.4, 0.2)} className="absolute left-[38%] top-0 z-10 text-5xl drop-shadow-sm" aria-hidden>⛄</motion.span>
            </>}
            <img src={starUrl} alt="" className="absolute left-1/4 bottom-28 z-0 h-5 w-5 opacity-80" aria-hidden />

            <div className="absolute inset-x-0 bottom-6 z-20 flex items-end justify-center">
              <motion.img src={rabbitUrl} alt="Thỏ" {...float(4.6, 0.3)} className="relative z-10 h-36 w-auto -rotate-[6deg] drop-shadow-xl" />
              <motion.span {...float(5, 0)} className="relative z-20 -mx-4"><img src={bearUrl} alt="Gấu" className="h-52 w-auto drop-shadow-xl" /><SantaHat className="-top-12 left-3 w-36 -rotate-[14deg]" /></motion.span>
              <motion.img src={carrotUrl} alt="Cà Rốt" {...float(4.8, 0.5)} className="relative z-10 h-52 w-auto rotate-[6deg] drop-shadow-xl" />
            </div>
          </motion.div>
        </div>
      </header>

      <section aria-labelledby="nbprimary-heading" className="px-4 pb-12 sm:px-6">
        <div className="mx-auto max-w-6xl rounded-3xl border border-destructive/25 bg-destructive/5 p-5 sm:p-8">
          <div className="mb-6 flex items-start gap-4">
            <span className="hidden rounded-2xl bg-destructive/10 p-3 text-destructive sm:block"><BookOpen className="h-7 w-7" aria-hidden /></span>
            <div>
              <span className="inline-block rounded-full bg-xp px-3 py-1 text-xs font-extrabold text-xp-foreground">MỚI · CẤP 1 · LỚP 3, 4, 5</span>
              <h2 id="nbprimary-heading" className="mt-3 font-display text-2xl font-extrabold sm:text-3xl">CKI - Ninh Bình · Cấp 1</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">Bài ôn tập và đề luyện cuối học kỳ I năm học 2026-2027 cho các em tiểu học. Có đáp án và giải thích dễ hiểu từng câu.</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {([3, 4, 5] as ExamGrade[]).filter(grade => NBPRIMARY_EXAM_COUNTS[grade]).map(grade => (
              <Link key={grade} to={`/grade/${grade}/cki-ninh-binh`} className="group rounded-2xl border border-border bg-card p-4 shadow-1 transition hover:-translate-y-1 hover:border-primary/40 hover:shadow-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-2xl font-extrabold text-primary">Lớp {grade}</h3>
                  <span className="rounded-full bg-primary/10 p-2 text-primary"><ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden /></span>
                </div>
                <p className="mt-3 text-sm font-semibold text-muted-foreground">{NBPRIMARY_EXAM_COUNTS[grade]} {grade === 5 ? 'đề luyện cuối kỳ I' : 'bài ôn tập cuối kỳ I'}</p>
                <span className="mt-4 inline-block text-sm font-extrabold text-primary">Chọn bài</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="ninhbinh-heading" className="px-4 pb-12 sm:px-6">
        <div className="mx-auto max-w-6xl rounded-3xl border border-success/30 bg-success/10 p-5 sm:p-8">
          <div className="mb-6 flex items-start gap-4">
            <span className="hidden rounded-2xl bg-success/20 p-3 text-success sm:block"><BookOpen className="h-7 w-7" aria-hidden /></span>
            <div>
              <span className="inline-block rounded-full bg-xp px-3 py-1 text-xs font-extrabold text-xp-foreground">MỚI · THCS · LỚP 6, 7, 8, 9</span>
              <h2 id="ninhbinh-heading" className="mt-3 font-display text-2xl font-extrabold sm:text-3xl">CKI - Ninh Bình</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">Đề ôn thi cuối học kỳ I năm học 2026-2027. Có bài nghe, đáp án và giải thích chi tiết từng câu.</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {([6, 7, 8, 9] as ExamGrade[]).filter(grade => NINHBINH_EXAM_COUNTS[grade]).map(grade => (
              <Link key={grade} to={`/grade/${grade}/cki-ninh-binh`} className="group rounded-2xl border border-border bg-card p-4 shadow-1 transition hover:-translate-y-1 hover:border-primary/40 hover:shadow-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-2xl font-extrabold text-primary">Lớp {grade}</h3>
                  <span className="rounded-full bg-primary/10 p-2 text-primary"><ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden /></span>
                </div>
                <p className="mt-3 text-sm font-semibold text-muted-foreground">{NINHBINH_EXAM_COUNTS[grade]} đề cuối kỳ I</p>
                <span className="mt-4 inline-block text-sm font-extrabold text-primary">Chọn đề</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="nov2026-heading" className="px-4 pb-12 sm:px-6">
        <div className="mx-auto max-w-6xl rounded-3xl border border-accent/30 bg-accent/10 p-5 sm:p-8">
          <div className="mb-6 flex items-start gap-4">
            <span className="hidden rounded-2xl bg-accent/20 p-3 text-accent-foreground sm:block"><BookOpen className="h-7 w-7" aria-hidden /></span>
            <div>
              <span className="inline-block rounded-full bg-xp px-3 py-1 text-xs font-extrabold text-xp-foreground">MỚI · LỚP 6, 8, 9</span>
              <h2 id="nov2026-heading" className="mt-3 font-display text-2xl font-extrabold sm:text-3xl">Đề tháng 11/2026 · Ôn thi cuối kỳ I</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">Tiếng Anh · Global Success · VEDEC. Có bài nghe, đáp án và giải thích chi tiết từng câu.</p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
            {([6, 8, 9] as ExamGrade[]).map(grade => (
              <Link key={grade} to={`/grade/${grade}/de-thang-11-2026`} className="group rounded-2xl border border-border bg-card p-4 shadow-1 transition hover:-translate-y-1 hover:border-primary/40 hover:shadow-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-2xl font-extrabold text-primary">Lớp {grade}</h3>
                  <span className="rounded-full bg-primary/10 p-2 text-primary"><ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden /></span>
                </div>
                <p className="mt-3 text-sm font-semibold text-muted-foreground">{NOV2026_EXAM_COUNTS[grade]} đề cuối kỳ I</p>
                <span className="mt-4 inline-block text-sm font-extrabold text-primary">Chọn đề</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="midterm-heading" className="px-4 pb-12 sm:px-6">
        <div className="mx-auto max-w-6xl rounded-3xl border border-primary/15 bg-primary/5 p-5 sm:p-8">
          <div className="mb-6 flex items-start gap-4">
            <span className="hidden rounded-2xl bg-primary/10 p-3 text-primary sm:block"><BookOpen className="h-7 w-7" aria-hidden /></span>
            <div>
              <span className="inline-block rounded-full bg-primary/10 px-3 py-1 text-xs font-extrabold text-primary">LỚP 6–9</span>
              <h2 id="midterm-heading" className="mt-3 font-display text-2xl font-extrabold sm:text-3xl">Ôn thi giữa kỳ I</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">Tiếng Anh · Global Success · VEDEC 2026. Chọn lớp của em để luyện tập hoặc làm bài kiểm tra.</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {([6, 7, 8, 9] as ExamGrade[]).map(grade => (
              <Link key={grade} to={`/grade/${grade}/tests`} className="group rounded-2xl border border-border bg-card p-4 shadow-1 transition hover:-translate-y-1 hover:border-primary/40 hover:shadow-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-2xl font-extrabold text-primary">Lớp {grade}</h3>
                  <span className="rounded-full bg-primary/10 p-2 text-primary"><ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden /></span>
                </div>
                <p className="mt-3 text-sm font-semibold text-muted-foreground">{MIDTERM_EXAM_COUNTS[grade]} đề tham khảo</p>
                <span className="mt-4 inline-block text-sm font-extrabold text-primary">Chọn đề</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 pb-12 sm:px-6" aria-labelledby="leaderboard-heading"><div className="mx-auto max-w-6xl rounded-3xl border border-xp/50 bg-xp/10 p-5 sm:p-8"><div className="flex flex-wrap items-center justify-between gap-4"><div><h2 id="leaderboard-heading" className="flex items-center gap-3 font-display text-2xl font-extrabold"><Trophy className="h-7 w-7 text-primary" aria-hidden /> Bảng xếp hạng</h2><p className="mt-2 text-sm text-muted-foreground">Cùng ghi điểm mỗi ngày · Xem thành tích theo từng khối</p></div><Link to="/leaderboard" className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 font-bold text-primary-foreground">Xem xếp hạng →</Link></div><div className="mt-5 grid grid-cols-4 gap-2 sm:grid-cols-8">{[3, 4, 5, 6, 7, 8, 9, 10].map(g => <Link key={g} to={`/leaderboard?grade=${g}`} className="rounded-xl border bg-card py-3 text-center text-sm font-extrabold text-primary hover:border-primary sm:text-base">Lớp {g}</Link>)}</div></div></section>

      <footer className="border-t border-border py-8 text-center">
        <p className="font-display text-base font-extrabold text-foreground">{TEACHER.name}</p>
        <p className="mt-1 text-sm font-semibold text-muted-foreground">
          {TEACHER.address} · <a href={`tel:${TEACHER.tel}`} className="font-bold text-primary hover:underline">{TEACHER.phone}</a>
        </p>
        {xmas && <p className="mt-3 text-sm font-bold text-destructive">🎄 Cô Yến chúc các em Giáng sinh an lành và học thật giỏi! 🎅</p>}
        <p className="mt-3 text-sm font-semibold text-muted-foreground">© 2026 Học tiếng Anh cùng cô Yến ❤️</p>
      </footer>
    </PageShell>
  );
};

export default Index;
