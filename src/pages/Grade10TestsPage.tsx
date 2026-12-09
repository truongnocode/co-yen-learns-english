import { useParams } from "react-router-dom";
import { useEffect, useState, useCallback, useRef, useMemo, type SetStateAction } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, ClipboardList, CheckCircle2, XCircle, ChevronRight, Trophy, Search, X, ChevronLeft } from "lucide-react";
import ExplanationBox from "@/components/ExplanationBox";
import { loadGrade10Tests } from "@/data/loader";
import {
  type MCQuestion,
  type Grade10Test,
  type Grade10FillIn,
  type Grade10SignQuestion,
} from "@/data/types";
import { Progress } from "@/components/ui/progress";
import PageShell from "@/components/PageShell";
import PageBack from "@/components/PageBack";
import QuizSettingsBar from "@/components/QuizSettingsBar";
import CountdownTimer from "@/components/CountdownTimer";
import ReviewAllAnswers from "@/components/ReviewAllAnswers";
import { matchAnswer } from "@/lib/answerMatch";
import SignVisual from "@/components/SignVisual";
import { compactExamText } from "@/lib/compactExamContent";
import { examChoiceSize } from "@/lib/examChoiceLayout";
import ExamSubmission from '@/components/ExamSubmission';
import ExamProgressSync from '@/components/ExamProgressSync';
import ExamStudentStart from '@/components/ExamStudentStart';
import { grade10AttemptKey, examSignature, newGrade10Attempt, restoreGrade10Attempt, type Grade10Attempt } from '@/lib/grade10Attempt';
import { nextExamRevision, studentIdentityKey, submissionSummary, type StudentIdentity, type SubmittedQuestion } from '@/lib/examSubmissions';
import './grade6-tests.css';

const smooth = { duration: 0.7, ease: [0.22, 1, 0.36, 1] as const };

type TestData = Grade10Test;

interface FlatQuestion extends MCQuestion {
  context: string;
  passage?: string;
  sign?: string;
}

// Extract a short display label from a verbose Vietnamese exam title.
// Examples:
//   "Đề thi tuyển sinh lớp 10 THPT - Trường THCS Chính Lý, Xã Lý Nhân, Tỉnh Ninh Bình (2026-2027)"
//     → "THCS Chính Lý, Xã Lý Nhân"
//   "Đề Tuyển Sinh Lớp 10 THPT - Trường THCS Lam Hạ, Phường Hà Nam"
//     → "THCS Lam Hạ, Phường Hà Nam"
const shortTitle = (title: string): string => {
  // Take the part after the first "—", "–", "-" that follows a chunk containing "THPT" / "Tiếng Anh" / "Lớp 10".
  // Otherwise, take from "THCS" onwards. Otherwise, fall back to the original.
  const afterDash = title.split(/[-–—]/).slice(1).join(" ").trim();
  const base = afterDash || title;
  // Drop leading "Trường " and trailing "(Năm học ...)", "(2025-2026)", "(Tỉnh Ninh Bình)" noise.
  return base
    .replace(/^Trường\s+/, "")
    .replace(/\s*\((Năm\s+học|Tỉnh|Sở|20\d{2}).*?\)\s*$/i, "")
    .replace(/\s*,\s*Tỉnh\s+[^,]+$/i, "")
    .replace(/\s*–\s*Năm\s+Học\s+.*$/i, "")
    .trim();
};

const PAGE_SIZE = 24;

// Curated collections of test keys grouped by source/publisher.
const COLLECTIONS: Record<string, { title: string; subtitle: string; keys: string[] }> = {
  "du-doan-ninh-binh": {
    title: "25 Đề Dự Đoán Vào 10 Ninh Bình",
    subtitle: "Ms Mai Phương · 2026-2027",
    keys: Array.from({ length: 17 }, (_, i) => `test${601 + i}`),
  },
};

const Grade10TestsPage = () => {
  const { collection } = useParams<{ collection?: string }>();
  const activeCollection = collection ? COLLECTIONS[collection] : undefined;
  const [data, setData] = useState<Record<string, TestData> | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedTest, setSelectedTest] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    loadGrade10Tests().then(d => setData(d as Record<string, TestData>)).finally(() => setLoading(false));
  }, []);

  // Normalize a string for accent-insensitive Vietnamese search.
  const normalize = useCallback((s: string) =>
    s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d"), []);

  const allTests = useMemo(() => {
    if (!data) return [] as [string, TestData][];
    const entries = activeCollection
      ? activeCollection.keys
          .filter((k) => data[k])
          .map((k) => [k, data[k]] as [string, TestData])
      : Object.entries(data);
    return entries.sort(([a], [b]) => {
      // Sort by numeric suffix: test001, test002, ... test1, test2, ... legacy at the end.
      const na = parseInt(a.replace(/^test/, ""), 10);
      const nb = parseInt(b.replace(/^test/, ""), 10);
      if (isNaN(na) && isNaN(nb)) return a.localeCompare(b);
      if (isNaN(na)) return 1;
      if (isNaN(nb)) return -1;
      return na - nb;
    });
  }, [data, activeCollection]);

  const filtered = useMemo(() => {
    if (!query.trim()) return allTests;
    const q = normalize(query.trim());
    return allTests.filter(([key, t]) =>
      normalize(t.title).includes(q) || key.toLowerCase().includes(q.toLowerCase()),
    );
  }, [allTests, query, normalize]);

  // Reset to page 1 whenever the search query changes.
  useEffect(() => { setPage(1); }, [query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageSafe = Math.min(page, totalPages);
  const visible = useMemo(
    () => filtered.slice((pageSafe - 1) * PAGE_SIZE, pageSafe * PAGE_SIZE),
    [filtered, pageSafe],
  );

  if (loading) return <PageShell><div className="flex items-center justify-center pt-40 text-muted-foreground">Đang tải...</div></PageShell>;
  if (!data) return <PageShell><div className="flex items-center justify-center pt-40 text-muted-foreground">Không có dữ liệu.</div></PageShell>;

  if (!selectedTest) {
    return (
      <PageShell>
        <div className="max-w-3xl mx-auto px-5 pt-28 pb-20">
          <PageBack className="mb-4" />
          <div className="mb-6">
            <p className="font-display font-extrabold text-sm text-foreground">Ôn thi vào lớp 10</p>
            <p className="text-xs text-muted-foreground">{activeCollection ? activeCollection.title : "Đề thi thử"}</p>
          </div>

          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={smooth}
            className="bg-accent text-accent-foreground rounded-2xl p-6 mb-6 relative overflow-hidden shadow-2">
            <ClipboardList className="h-8 w-8 mb-2 opacity-80 relative z-10" />
            <h1 className="font-display font-extrabold text-2xl relative z-10">{activeCollection ? activeCollection.title : "Đề thi thử vào 10"}</h1>
            <p className="text-accent-foreground/80 text-sm relative z-10">
              {activeCollection
                ? `${activeCollection.subtitle} · ${allTests.length} đề`
                : `${allTests.length} đề thi từ các trường THCS`}
            </p>
          </motion.div>

          {/* Search bar */}
          <div className="relative mb-5">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm theo tên trường, xã, phường, hoặc mã đề..."
              className="w-full bg-card border border-border rounded-2xl pl-11 pr-11 py-3 text-base text-foreground shadow-1 focus:outline-none focus:border-primary transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-muted transition-colors"
                aria-label="Xóa tìm kiếm"
              >
                <X className="h-4 w-4 text-muted-foreground" />
              </button>
            )}
          </div>

          {/* Result count / pagination summary */}
          <div className="flex items-center justify-between mb-3 px-1">
            <p className="text-xs text-muted-foreground">
              {filtered.length === 0
                ? "Không tìm thấy đề phù hợp"
                : `Hiển thị ${(pageSafe - 1) * PAGE_SIZE + 1}–${Math.min(pageSafe * PAGE_SIZE, filtered.length)} trên ${filtered.length} đề`}
            </p>
            {totalPages > 1 && (
              <p className="text-xs text-muted-foreground">Trang {pageSafe}/{totalPages}</p>
            )}
          </div>

          {/* Compact grid */}
          {visible.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground text-sm">
              Không có đề phù hợp với từ khóa "{query}".
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {visible.map(([key, test]) => {
                // Test number badge: "test002" → "002", "test12" → "12"
                const num = key.replace(/^test/, "");
                return (
                  <motion.button
                    key={key}
                    whileHover={{ scale: 1.02, y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setSelectedTest(key)}
                    className="bg-card rounded-2xl p-4 text-left border border-border shadow-1 transition-all hover:-translate-y-0.5 hover:shadow-2 hover:border-primary/30 flex items-start gap-3"
                  >
                    <div className="shrink-0 w-11 h-11 rounded-xl bg-accent text-accent-foreground flex items-center justify-center font-display font-extrabold text-xs">
                      #{num}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-display font-bold text-foreground text-sm leading-snug line-clamp-2">
                        {shortTitle(test.title)}
                      </h3>
                      <p className="text-[11px] text-muted-foreground mt-1">3 phần · Part A, B, C</p>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0 mt-2" />
                  </motion.button>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-1 sm:gap-2 mt-6">
              <motion.button
                whileTap={{ scale: 0.95 }}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={pageSafe === 1}
                className="p-2 rounded-xl bg-card shadow-1 border border-border disabled:opacity-40 disabled:cursor-not-allowed"
                aria-label="Trang trước"
              >
                <ChevronLeft className="h-4 w-4 text-foreground" />
              </motion.button>

              {/* Page number buttons: first, current ± 1, last */}
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter((n) => n === 1 || n === totalPages || Math.abs(n - pageSafe) <= 1)
                .map((n, i, arr) => (
                  <div key={n} className="flex items-center gap-2">
                    {i > 0 && arr[i - 1] !== n - 1 && <span className="text-muted-foreground text-xs px-1">…</span>}
                    <motion.button
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setPage(n)}
                      className={`min-w-[1.75rem] h-8 px-2 text-xs sm:min-w-[2.25rem] sm:h-9 sm:px-3 sm:text-sm rounded-xl shadow-1 border font-display font-bold transition-colors ${
                        n === pageSafe
                          ? "bg-primary text-primary-foreground border-transparent"
                          : "bg-card border-border text-foreground hover:border-primary/30"
                      }`}
                    >
                      {n}
                    </motion.button>
                  </div>
                ))}

              <motion.button
                whileTap={{ scale: 0.95 }}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={pageSafe === totalPages}
                className="p-2 rounded-xl bg-card shadow-1 border border-border disabled:opacity-40 disabled:cursor-not-allowed"
                aria-label="Trang sau"
              >
                <ChevronRight className="h-4 w-4 text-foreground" />
              </motion.button>
            </div>
          )}
        </div>
      </PageShell>
    );
  }

  return <TestExamGate key={selectedTest} examId={selectedTest} test={data[selectedTest]} onBack={() => setSelectedTest(null)} />;
};

function flattenQuestions(test: TestData) {
  const result: FlatQuestion[] = [];
  test.partA.questions.forEach(q => result.push({ ...q, context: "Part A: Ngữ pháp & Từ vựng" }));
  if (test.partB.cloze) test.partB.cloze.questions.forEach(q => result.push({ ...q, context: "Part B: Điền từ vào đoạn văn", passage: test.partB.cloze.passage }));
  if (test.partB.signs) test.partB.signs.forEach((s: Grade10SignQuestion) => result.push({ q: s.q, opts: s.opts, ans: s.ans, explain: s.explain, context: "Part B: Đọc biển báo", sign: s.sign }));
  [test.partB.reading1, test.partB.reading2].forEach(r => {
    if (r) r.questions.forEach(q => result.push({ ...q, context: `Part B: Đọc hiểu · ${r.title}`, passage: r.passage }));
  });

  return result;
}
function TestExamGate({ test, examId, onBack }: { test: TestData; examId: string; onBack: () => void }) {
  const [identity, setIdentity] = useState<StudentIdentity | null>(null);
  const [restart, setRestart] = useState(false);
  const signature = useMemo(() => examSignature(test), [test]);
  const options = useMemo(() => flattenQuestions(test).map(q => q.opts), [test]);
  if (!identity) return <PageShell><main className="mx-auto max-w-3xl px-5 pb-20 pt-28"><button className="font-bold text-primary" onClick={onBack}>← Chọn đề khác</button><ExamStudentStart title={test.title} saved={student => { const saved = restoreGrade10Attempt(grade10AttemptKey(examId, student), signature, options, test.partC?.fill_in?.length || 0); return saved ? { answered: saved.userAnswers.filter(a => a !== null).length + saved.partCAnswers.filter(a => a.trim()).length, submitted: !!saved.finishedAt } : null; }} onStart={(student, _unnamed, fresh) => { setRestart(fresh); setIdentity(student); }} /></main></PageShell>;
  return <TestExam key={studentIdentityKey(identity)} test={test} examId={examId} student={identity} restart={restart} onBack={onBack} onChangeStudent={() => setIdentity(null)} />;
}
const TestExam = ({ test, examId, student, restart = false, onBack, onChangeStudent }: { test: TestData; examId: string; student: StudentIdentity; restart?: boolean; onBack: () => void; onChangeStudent: () => void }) => {
  const allQuestions = useMemo(() => flattenQuestions(test), [test]);
  const signature = useMemo(() => examSignature(test), [test]);
  const storageKey = grade10AttemptKey(examId, student);
  const [attempt, setAttempt] = useState<Grade10Attempt>(() => (restart ? null : restoreGrade10Attempt(storageKey, signature, allQuestions.map(q => q.opts), test.partC?.fill_in?.length || 0)) ?? newGrade10Attempt(allQuestions.length, student));
  const [storageError, setStorageError] = useState(false);
  const { current, selected, submitted, score, finished, partCAnswers, partCSubmitted, showPartC, partCScore, reviewMode, timeLimit, userAnswers, timerStarted, finishedAt } = attempt;
  const setters = useMemo(() => {
    function setter<K extends keyof Grade10Attempt>(key: K) {
      return (value: SetStateAction<Grade10Attempt[K]>) => setAttempt(previous => ({ ...previous, [key]: typeof value === 'function' ? (value as (v: Grade10Attempt[K]) => Grade10Attempt[K])(previous[key]) : value, revision: nextExamRevision(previous.revision), ...(key === 'timerStarted' && value === true && !previous.timerStartedAt ? { timerStartedAt: Date.now() } : {}) }));
    }
    return { setCurrent: setter('current'), setSelected: setter('selected'), setSubmitted: setter('submitted'), setScore: setter('score'), setFinished: setter('finished'), setPartCAnswers: setter('partCAnswers'), setPartCSubmitted: setter('partCSubmitted'), setShowPartC: setter('showPartC'), setPartCScore: setter('partCScore'), setReviewMode: setter('reviewMode'), setTimeLimit: setter('timeLimit'), setUserAnswers: setter('userAnswers'), setTimerStarted: setter('timerStarted'), setFinishedAt: setter('finishedAt') };
  }, []);
  const { setCurrent, setSelected, setSubmitted, setScore, setFinished, setPartCAnswers, setPartCSubmitted, setShowPartC, setPartCScore, setReviewMode, setTimeLimit, setUserAnswers, setTimerStarted, setFinishedAt } = setters;
  useEffect(() => {
    const save = () => { try { localStorage.setItem(storageKey, JSON.stringify({ signature, attempt })); setStorageError(false); } catch { setStorageError(true); } };
    save(); window.addEventListener('beforeunload', save);
    return () => window.removeEventListener('beforeunload', save);
  }, [attempt, storageKey, signature]);
  const autoAdvanceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const totalMCQ = allQuestions.length;
  const q = allQuestions[current];
  const choiceLayout = examChoiceSize(q?.opts.map(compactExamText) ?? []);
  const progress = ((current + 1) / totalMCQ) * 100;
  const partCQuestions = useMemo(() => test.partC?.fill_in || [], [test]);
  const complete = partCSubmitted || finished && partCQuestions.length === 0;
  useEffect(() => { if (complete && !finishedAt) setFinishedAt(Date.now()); }, [complete, finishedAt, setFinishedAt]);
  const submissionQuestions: SubmittedQuestion[] = useMemo(() => [
    ...allQuestions.map((item, i) => ({ id: `mc-${i}`, number: String(i + 1), section: item.context, prompt: compactExamText(item.q), context: compactExamText([item.passage, item.sign].filter(Boolean).join('\n')), options: item.opts.map((opt, j) => `${String.fromCharCode(65 + j)}. ${compactExamText(opt)}`), answer: userAnswers[i] === null ? '' : `${String.fromCharCode(65 + userAnswers[i]!)}. ${item.opts[userAnswers[i]!]}`, expected: [`${String.fromCharCode(65 + item.ans)}. ${item.opts[item.ans]}`], status: userAnswers[i] === item.ans ? 'correct' as const : 'incorrect' as const })),
    ...partCQuestions.map((item, i) => ({ id: `writing-${i}`, number: String(totalMCQ + i + 1), section: 'Part C: Viết', prompt: compactExamText(item.q), context: '', options: [], answer: partCAnswers[i] || '', expected: item.answer || [], status: !item.answer?.length ? 'manual' as const : matchAnswer(partCAnswers[i] || '', item.answer) ? 'correct' as const : 'incorrect' as const })),
  ], [allQuestions, partCQuestions, userAnswers, partCAnswers, totalMCQ]);
  const submissionValue = useMemo(() => ({ version: 1 as const, grade: 10, examId, examTitle: test.title, mode: reviewMode === 'instant' ? 'practice' as const : 'test' as const, startedAt: attempt.startedAt, finishedAt: finishedAt || attempt.revision, state: complete ? 'submitted' as const : 'in_progress' as const, revision: attempt.revision, answered: submissionQuestions.filter(q => q.answer.trim()).length, ...submissionSummary(submissionQuestions), questions: submissionQuestions }), [attempt, complete, examId, test.title, reviewMode, finishedAt, submissionQuestions]);
  const submissionPanel = complete && finishedAt ? <ExamSubmission id={attempt.id} identity={attempt.identity} autoSend value={submissionValue} /> : null;
  const progressPanel = <div className="mb-4 rounded-xl border border-border bg-card p-3 text-left"><div className="flex flex-wrap justify-between gap-2 text-sm"><strong>{attempt.identity.studentName} · {attempt.identity.className}</strong><button onClick={onChangeStudent} className="font-bold text-primary">Đổi học sinh</button></div><p className="mt-1 text-xs text-muted-foreground">{storageError ? 'Không lưu được trên máy này' : 'Đã lưu bài trên máy này'}</p>{!complete && <ExamProgressSync id={attempt.id} value={submissionValue} identity={attempt.identity} />}</div>;


  const handleTimeUp = useCallback(() => {
    // Calculate score from answered questions
    let s = 0;
    userAnswers.forEach((ans, i) => {
      if (ans !== null && ans === allQuestions[i].ans) s++;
    });
    setScore(s);
    setFinished(true);
  }, [userAnswers, allQuestions, setFinished, setScore]);

  // Handle "after" mode selection: auto-advance after 500ms
  const handleAfterModeSelect = useCallback((idx: number) => {
    if (submitted) return;
    setSelected(idx);
    // Track answer
    setUserAnswers(prev => { const n = [...prev]; n[current] = idx; return n; });
    // Start timer on first interaction
    if (!timerStarted) setTimerStarted(true);

    if (autoAdvanceRef.current) clearTimeout(autoAdvanceRef.current);
    autoAdvanceRef.current = setTimeout(() => {
      if (current < totalMCQ - 1) {
        setCurrent(c => c + 1);
        setSelected(null);
      } else {
        // Calculate score
        const updatedAnswers = [...userAnswers];
        updatedAnswers[current] = idx;
        let s = 0;
        updatedAnswers.forEach((a, i) => {
          if (a !== null && a === allQuestions[i].ans) s++;
        });
        setScore(s);
        setFinished(true);
      }
    }, 500);
  }, [current, totalMCQ, submitted, userAnswers, allQuestions, timerStarted, setCurrent, setFinished, setScore, setSelected, setTimerStarted, setUserAnswers]);

  // Cleanup auto-advance on unmount
  useEffect(() => {
    return () => { if (autoAdvanceRef.current) clearTimeout(autoAdvanceRef.current); };
  }, []);

  if (finished && !showPartC && partCQuestions.length > 0) {
    return (
      <PageShell>
        <div className="max-w-3xl mx-auto px-5 pt-28 pb-20 text-center">
          {progressPanel}
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
            className="bg-card rounded-2xl p-8 shadow-2 border border-border">
            <h2 className="font-display font-extrabold text-2xl text-foreground mb-2">Part A & B hoàn thành!</h2>
            <p className="text-4xl font-display font-bold text-primary my-4">{score}/{totalMCQ}</p>
            {reviewMode === "after" && (
              <ReviewAllAnswers
                questions={allQuestions.map((aq, i) => ({
                  q: compactExamText(aq.q),
                  opts: aq.opts.map(compactExamText),
                  ans: aq.ans,
                  explain: aq.explain,
                  selected: userAnswers[i],
                  sign: aq.sign,
                }))}
              />
            )}
            <p className="text-muted-foreground text-sm mb-6 mt-4">Tiếp tục với Part C (Viết)</p>
            <motion.button whileTap={{ scale: 0.95 }} onClick={() => { setShowPartC(true); setPartCAnswers(new Array(partCQuestions.length).fill("")); }}
              className="bg-accent text-accent-foreground px-8 py-3 rounded-2xl font-display font-extrabold">Làm Part C →</motion.button>
          </motion.div>
        </div>
      </PageShell>
    );
  }

  if (showPartC) {
    return (
      <PageShell>
        <div className="max-w-3xl mx-auto px-5 pt-28 pb-20">
          {progressPanel}
          <div className="flex items-center gap-3 mb-5">
            <motion.button whileTap={{ scale: 0.9 }} onClick={onBack}
              className="p-2.5 rounded-xl bg-card shadow-1 text-foreground border border-border">
              <ArrowLeft className="h-5 w-5" />
            </motion.button>
            <p className="font-display font-extrabold text-sm text-foreground flex-1">Part C: Viết</p>
          </div>
          {partCSubmitted ? (
            <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
              className="bg-card rounded-2xl p-8 shadow-2 border border-border text-center">
              <div className="text-5xl mb-3">📝</div>
              <h3 className="font-display font-extrabold text-2xl text-foreground mb-4">Kết quả tổng hợp</h3>
              <p className="text-muted-foreground text-sm">Trắc nghiệm: <span className="font-bold text-foreground">{score}/{totalMCQ}</span></p>
              <p className="text-muted-foreground text-sm">Tự luận: <span className="font-bold text-foreground">{partCScore}/{partCQuestions.length}</span></p>
              <p className="text-4xl font-display font-bold text-primary my-4">{score + partCScore}/{totalMCQ + partCQuestions.length}</p>
              {submissionPanel}
              <div className="flex items-center justify-center gap-2 bg-energy/10 border border-energy/20 rounded-2xl p-3 mb-4 max-w-xs mx-auto">
                <Trophy className="h-5 w-5 text-energy" />
                <span className="font-display font-extrabold text-lg text-energy">Điểm: {(((score + partCScore) / (totalMCQ + partCQuestions.length)) * 10).toFixed(1)}/10</span>
              </div>
              <motion.button whileTap={{ scale: 0.95 }} onClick={onBack}
                className="bg-primary text-primary-foreground px-8 py-3 rounded-2xl font-display font-extrabold">Chọn đề khác</motion.button>
            </motion.div>
          ) : (
            <div className="flex flex-col gap-4">
              {partCQuestions.map((pq: Grade10FillIn, i: number) => (
                <div key={i} className="bg-card rounded-2xl p-5 shadow-1 border border-border">
                  <p className="font-medium text-foreground text-base mb-3 whitespace-pre-line">{compactExamText(pq.q)}</p>
                  <input maxLength={10000} value={partCAnswers[i] || ""} onChange={e => { const a = [...partCAnswers]; a[i] = e.target.value; setPartCAnswers(a); }}
                    placeholder="Nhập đáp án..."
                    className="w-full bg-card border-2 border-border rounded-xl px-4 py-3 text-foreground text-base focus:outline-none focus:border-primary transition-colors" />
                </div>
              ))}
              <motion.button whileTap={{ scale: 0.95 }} onClick={() => {
                let s = 0;
                partCQuestions.forEach((pq: Grade10FillIn, i: number) => {
                  if (pq.answer?.some((a: string) => matchAnswer(partCAnswers[i] || "", [a]))) s++;
                });
                setPartCScore(s); setPartCSubmitted(true);
              }} className="bg-primary text-primary-foreground py-3.5 rounded-2xl font-display font-extrabold text-sm btn-press">Nộp bài</motion.button>
            </div>
          )}
        </div>
      </PageShell>
    );
  }

  if (finished) {
    const pct = Math.round((score / totalMCQ) * 100);
    return (
      <PageShell>
        <div className="max-w-3xl mx-auto px-5 pt-28 pb-20 text-center">
          {progressPanel}
          <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
            className="bg-card rounded-2xl p-8 shadow-2 border border-border">
            <div className="text-5xl mb-3">{pct >= 80 ? "🎉" : pct >= 50 ? "👍" : "💪"}</div>
            <h2 className="font-display font-extrabold text-2xl text-foreground mb-2">{test.title}</h2>
            {submissionPanel}
            <p className="text-4xl font-display font-bold text-primary my-4">{score}/{totalMCQ}</p>
            <div className="flex items-center justify-center gap-2 bg-energy/10 border border-energy/20 rounded-2xl p-3 mb-6 max-w-xs mx-auto">
              <Trophy className="h-5 w-5 text-energy" />
              <span className="font-display font-extrabold text-lg text-energy">Điểm: {((score / totalMCQ) * 10).toFixed(1)}/10</span>
            </div>
            {reviewMode === "after" && (
              <ReviewAllAnswers
                questions={allQuestions.map((aq, i) => ({
                  q: compactExamText(aq.q),
                  opts: aq.opts.map(compactExamText),
                  ans: aq.ans,
                  explain: aq.explain,
                  selected: userAnswers[i],
                  sign: aq.sign,
                }))}
              />
            )}
            <motion.button whileTap={{ scale: 0.95 }} onClick={onBack}
              className="bg-primary text-primary-foreground px-8 py-3 rounded-2xl font-display font-extrabold mt-4">Chọn đề khác</motion.button>
          </motion.div>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <div className="max-w-3xl mx-auto px-5 pt-28 pb-20">
          {progressPanel}
        <div className="flex items-center gap-3 mb-5">
          <motion.button whileTap={{ scale: 0.9 }} onClick={onBack}
            className="p-2.5 rounded-xl bg-card shadow-1 text-foreground border border-border">
            <ArrowLeft className="h-5 w-5" />
          </motion.button>
          <div className="flex-1">
            <p className="font-display font-extrabold text-sm text-foreground">{test.title}</p>
            <p className="text-xs text-muted-foreground">{q.context}</p>
          </div>
          {timeLimit > 0 && (
            <CountdownTimer minutes={timeLimit} onTimeUp={handleTimeUp} started={timerStarted} deadline={attempt.timerStartedAt && timeLimit > 0 ? attempt.timerStartedAt + timeLimit * 60000 : undefined} />
          )}
        </div>

        {/* Settings bar: show only before first question and not yet submitted */}
        {current === 0 && !submitted && !timerStarted && (
          <QuizSettingsBar
            reviewMode={reviewMode}
            onReviewModeChange={setReviewMode}
            timeLimit={timeLimit}
            onTimeLimitChange={setTimeLimit}
          />
        )}

        <Progress value={progress} className="h-2 rounded-full mb-1" />
        <p className="text-xs text-muted-foreground text-right mb-4">Câu {current + 1}/{totalMCQ}</p>

        {q.passage && (
          <div className="bg-card rounded-2xl p-4 mb-4 text-base text-foreground leading-relaxed max-h-64 overflow-y-auto border border-border shadow-1 whitespace-pre-line">
            {(() => {
              // Check if question references a word in the passage (e.g., 'The word "their" refers to...')
              const refMatch = q.q.match(/[Tt]he\s+word\s+"([^"]+)"/);
              const passage = compactExamText(q.passage);
              if (!refMatch) return passage;
              const refWord = refMatch[1];
              // Highlight all occurrences of the referenced word in passage
              const regex = new RegExp(`\\b(${refWord})\\b`, "gi");
              const parts = passage.split(regex);
              return parts.map((part, i) =>
                regex.test(part) ? (
                  <span key={i} className="underline decoration-2 decoration-primary font-bold text-primary">{part}</span>
                ) : part
              );
            })()}
          </div>
        )}

        {q.sign && <SignVisual sign={q.sign} />}

        <motion.div key={current} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
          className="exam-question bg-card rounded-2xl p-4 shadow-2 border border-border">
          <p className="font-display font-bold text-foreground text-lg mb-4 leading-relaxed">{compactExamText(q.q)}</p>
          <div className={`exam-choices exam-choices-${choiceLayout.size}${choiceLayout.tiny ? ' exam-choices-tiny' : ''}`}>
            {q.opts.map((opt, idx) => {
              let cls = "bg-secondary/50 border-2 border-transparent text-foreground hover:border-primary/30";
              if (reviewMode === "after") {
                // "after" mode: just highlight selected in primary color
                if (selected === idx) cls = "bg-primary/10 border-2 border-primary text-primary shadow-1";
              } else {
                // "instant" mode: show correct/incorrect after submit
                if (submitted) {
                  if (idx === q.ans) cls = "bg-success/10 border-2 border-success text-success";
                  else if (idx === selected && idx !== q.ans) cls = "bg-destructive/10 border-2 border-destructive text-destructive";
                  else cls = "bg-secondary/30 border-2 border-transparent text-muted-foreground opacity-50";
                } else if (selected === idx) cls = "bg-primary/10 border-2 border-primary text-primary shadow-1";
              }
              return (
                <button key={idx} onClick={() => {
                  if (reviewMode === "after") {
                    handleAfterModeSelect(idx);
                  } else {
                    if (!submitted) { setSelected(idx); setUserAnswers(previous => { const answers = [...previous]; answers[current] = idx; return answers; }); }
                  }
                }} className={`min-h-11 px-3 py-2.5 rounded-xl text-left font-medium transition-all ${cls}`}>
                  <span className="font-bold mr-2">{String.fromCharCode(65 + idx)}.</span>{compactExamText(opt)}
                </button>
              );
            })}
          </div>

          {/* Instant mode buttons */}
          {reviewMode === "instant" && (
            <div className="mt-6">
              {!submitted ? (
                <button onClick={() => {
                  if (selected === null) return;
                  setSubmitted(true);
                  if (!timerStarted) setTimerStarted(true);
                  setUserAnswers(prev => { const n = [...prev]; n[current] = selected; return n; });
                  if (selected === q.ans) setScore(s => s + 1);
                }} disabled={selected === null}
                  className={`w-full py-3.5 rounded-2xl font-display font-extrabold text-sm transition-all ${selected === null ? "bg-muted text-muted-foreground" : "bg-primary text-primary-foreground"}`}>Kiểm tra</button>
              ) : (
                <button onClick={() => { if (current < totalMCQ - 1) { setCurrent(c => c + 1); setSelected(null); setSubmitted(false); } else setFinished(true); }}
                  className="w-full py-3.5 rounded-2xl font-display font-extrabold text-sm bg-accent text-accent-foreground">
                  {current < totalMCQ - 1 ? "Câu tiếp →" : "Hoàn thành"}
                </button>
              )}
            </div>
          )}

          {/* Instant mode feedback */}
          {reviewMode === "instant" && submitted && (
            <>
              <div className={`mt-4 flex items-center gap-2 text-sm font-medium ${selected === q.ans ? "text-success" : "text-destructive"}`}>
                {selected === q.ans ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                {selected === q.ans ? "Chính xác!" : `Đáp án: ${String.fromCharCode(65 + q.ans)}. ${q.opts[q.ans]}`}
              </div>
              <ExplanationBox
                explain={q.explain}
                isCorrect={selected === q.ans}
                correctAnswer={q.opts[q.ans]}
                correctIndex={q.ans}
                opts={q.opts}
                selectedIndex={selected}
              />
            </>
          )}
        </motion.div>
      </div>
    </PageShell>
  );
};

export default Grade10TestsPage;
