import { useParams } from "react-router-dom";
import { useEffect, useLayoutEffect, useState, useCallback, useRef, useMemo, type ReactNode, type SetStateAction } from "react";
import { Check, ChevronLeft, ChevronRight, LayoutGrid, Search, X } from "lucide-react";
import { loadAllGrade10Titles, loadGrade10Test, loadGrade10Titles } from "@/data/loader";
import {
  type MCQuestion,
  type Grade10Test,
  type Grade10FillIn,
  type Grade10SignQuestion,
} from "@/data/types";
import PageShell from "@/components/PageShell";
import CountdownTimer from "@/components/CountdownTimer";
import ReviewAllAnswers from "@/components/ReviewAllAnswers";
import { ListPage } from "@/components/grade10/lists";
import { McqView, PlayBar, PlayScreen } from "@/components/grade10/play";
import { Result } from "@/components/grade10/result";
import { SettingsPills, SettingsSheet } from "@/components/grade10/settings";
import { useScrollTop } from "@/components/grade10/useScrollTop";
import { matchAnswer } from "@/lib/answerMatch";
import { compactExamText } from "@/lib/compactExamContent";
import ExamSubmission from '@/components/ExamSubmission';
import ExamProgressSync from '@/components/ExamProgressSync';
import ExamStudentStart from '@/components/ExamStudentStart';
import { ORN_COLORS, Sheet, Waiting, orn, ornSize, vnNumber } from '@/noel/ui';
import { grade10AttemptKey, examSignature, newGrade10Attempt, restoreGrade10Attempt, type Grade10Attempt } from '@/lib/grade10Attempt';
import { nextExamRevision, readStudentIdentity, studentIdentityKey, submissionSummary, validIdentity, type StudentIdentity, type SubmittedQuestion } from '@/lib/examSubmissions';

type TestData = Grade10Test;

interface FlatQuestion extends MCQuestion {
  context: string;
  passage?: string;
  sign?: string;
}

// Short display label from a verbose Vietnamese exam title:
//   "Đề thi tuyển sinh lớp 10 THPT - Trường THCS Chính Lý, Xã Lý Nhân, Tỉnh Ninh Bình (2026-2027)" → "THCS Chính Lý, Xã Lý Nhân"
//   "Đề Dự Đoán Kì Thi Vào Lớp 10 – Năm Học 2026-2027 – Đề Số 02 – Tỉnh Ninh Bình" → "Đề dự đoán số 2"
const shortTitle = (title: string): string => {
  const guess = title.match(/Dự\s+đoán.*?đề\s+số\s*0*(\d+)/i);
  if (guess) return `Đề dự đoán số ${guess[1]}`;
  const school = title.match(/(?:TH\s*[&-]\s*)?THC?S\s/);
  let base = school ? title.slice(school.index) : title.replace(/^.*(?:Lớp\s+10|THPT|Tiếng Anh)\s*(?:[-–—]\s*)?/i, "");
  base = base
    .replace(/\s*[-–—,]?\s*\(?(?:Năm\s+học\s+)?20\d{2}\s*[-–—]\s*20\d{2}\)?/gi, "")
    .replace(/\s*\((?:Năm học|Tỉnh|Sở|Đề Ôn|Ninh Bình)[^)]*\)/gi, "")
    .replace(/,\s*(?:Tỉnh\s+)?Ninh Bình\s*$/i, "")
    .replace(/\s*[-–—,]+\s*$/, "")
    .trim();
  const open = base.split("(").length - base.split(")").length;
  if (open > 0) base = `${base.replace(/[\s,]+$/, "")})`;
  if (open < 0) base = base.replace(/\)\s*$/, "");
  return base || title;
};

// Curated collections of test keys grouped by source/publisher.
const COLLECTIONS: Record<string, { title: string; subtitle: string; keys: string[] }> = {
  "du-doan-ninh-binh": {
    title: "Dự đoán vào 10 Ninh Bình",
    subtitle: "Ms Mai Phương · 2026-2027",
    keys: Array.from({ length: 17 }, (_, i) => `test${601 + i}`),
  },
};
const GUESSES = COLLECTIONS["du-doan-ninh-binh"].keys;

type TestState = "done" | "doing";
const STATE_LABEL: Record<TestState, string> = { done: "đã nộp", doing: "đang làm dở" };

interface TestItem { key: string; title: string; num: string; group: string; state?: TestState }

/** Xếp đề vào nhóm và đặt số cho quả tròn. */
function testGroup(key: string, title: string): { group: string; num: string } {
  const guess = GUESSES.indexOf(key);
  if (guess >= 0) return { group: "Đề dự đoán Ninh Bình", num: String(guess + 1) };
  const n = parseInt(key.replace(/^test/, ""), 10);
  if (isNaN(n)) return { group: "Đề cô thêm", num: "" };
  if (/^practice test/i.test(title)) return { group: "Đề luyện", num: String(n) };
  const from = Math.floor((n - 1) / 100) * 100 + 1;
  return { group: `Đề các trường · ${from}–${from + 99}`, num: String(n) };
}

/** Đề nào em (đang ghi tên trên máy này) đã nộp hoặc làm dở. Chỉ đọc bản lưu trên máy. */
function savedStates(keys: string[]): Map<string, TestState> {
  const states = new Map<string, TestState>();
  const identity = readStudentIdentity();
  if (!validIdentity(identity)) return states;
  keys.forEach(key => {
    try {
      const raw = localStorage.getItem(grade10AttemptKey(key, identity));
      const saved: Grade10Attempt | undefined = raw ? JSON.parse(raw)?.attempt : undefined;
      if (!saved) return;
      if (saved.finishedAt) states.set(key, "done");
      else if (saved.userAnswers?.some(a => a !== null) || saved.partCAnswers?.some(a => a.trim())) states.set(key, "doing");
    } catch { /* Bản lưu hỏng thì coi như chưa làm. */ }
  });
  return states;
}

const SEARCH_STEP = 30;
const NEXT_NAME: Record<string, string> = { "Đề dự đoán Ninh Bình": "đề dự đoán", "Đề luyện": "đề luyện" };

const Grade10TestsPage = () => {
  const { collection } = useParams<{ collection?: string }>();
  const activeCollection = collection ? COLLECTIONS[collection] : undefined;
  const [titles, setTitles] = useState<Record<string, string> | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedTest, setSelectedTest] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "todo" | TestState>("all");
  const [shown, setShown] = useState(SEARCH_STEP);
  const listScroll = useRef(0);

  // Hiện ngay các đề có sẵn; đề cô đăng từ khu quản trị thêm vào khi tải xong.
  useEffect(() => {
    let live = true;
    const show = (next: Record<string, string>) => { if (live) setTitles(next); };
    loadGrade10Titles().then(show, () => { /* báo «Không có dữ liệu» */ }).finally(() => { if (live) setLoading(false); });
    loadAllGrade10Titles().then(show, () => { /* đã báo ở trên */ });
    return () => { live = false; };
  }, []);

  // Vào đề thì lên đầu trang; quay lại danh sách thì về đúng chỗ vừa chọn.
  useLayoutEffect(() => {
    const top = selectedTest ? 0 : listScroll.current;
    if (Math.abs(window.scrollY - top) > 1) window.scrollTo(0, top);
  }, [selectedTest]);

  // Normalize a string for accent-insensitive Vietnamese search.
  const normalize = useCallback((s: string) =>
    s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d"), []);

  const allTests = useMemo(() => {
    if (!titles) return [] as TestItem[];
    const entries = activeCollection
      ? activeCollection.keys
          .filter((k) => titles[k])
          .map((k): [string, string] => [k, titles[k]])
      : Object.entries(titles);
    return entries.sort(([a], [b]) => {
      // Sort by numeric suffix: test001, test002, ... test1, test2, ... legacy at the end.
      const na = parseInt(a.replace(/^test/, ""), 10);
      const nb = parseInt(b.replace(/^test/, ""), 10);
      if (isNaN(na) && isNaN(nb)) return a.localeCompare(b);
      if (isNaN(na)) return 1;
      if (isNaN(nb)) return -1;
      return na - nb;
    }).map(([key, title]): TestItem => ({ key, title, ...testGroup(key, title) }));
  }, [titles, activeCollection]);

  // selectedTest: đọc lại trạng thái mỗi lần quay về danh sách.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const states = useMemo(() => savedStates(allTests.map(t => t.key)), [allTests, selectedTest]);

  const filtered = useMemo(() => {
    const q = normalize(query.trim());
    return allTests.filter(({ key, title }) =>
      (filter === "all" || (states.get(key) ?? "todo") === filter) &&
      (!q || normalize(title).includes(q) || key.toLowerCase().includes(query.trim().toLowerCase())),
    );
  }, [allTests, query, normalize, filter, states]);

  if (loading) return <PageShell><Waiting /></PageShell>;
  if (!titles) return <PageShell><Waiting>Không có dữ liệu.</Waiting></PageShell>;

  if (selectedTest) return <TestPaper key={selectedTest} examId={selectedTest} onBack={() => setSelectedTest(null)} />;

  const open = (key: string) => { listScroll.current = window.scrollY; setSelectedTest(key); };
  const count = (state: "todo" | TestState) => allTests.filter(t => (states.get(t.key) ?? "todo") === state).length;
  const next = allTests.find(t => states.get(t.key) === "doing") ?? allTests.find(t => !states.has(t.key));
  const label = (t: TestItem) => t.num ? `Đề ${t.num}` : "Đề";
  const groups: { name: string; tests: TestItem[] }[] = [];
  filtered.forEach(t => {
    const group = groups.find(g => g.name === t.group);
    if (group) group.tests.push(t); else groups.push({ name: t.group, tests: [t] });
  });
  // Đề dự đoán lên đầu, rồi đề luyện, rồi đề các trường theo số.
  const rank = (name: string) => name.startsWith("Đề dự đoán") ? 0 : name === "Đề luyện" ? 1 : name === "Đề cô thêm" ? 3 : 2;
  groups.sort((a, b) => rank(a.name) - rank(b.name));
  const filters = ([["all", `Tất cả ${allTests.length}`], ["doing", `Đang dở ${count("doing")}`], ["done", `Đã nộp ${count("done")}`], ["todo", `Chưa làm ${count("todo")}`]] as const)
    .filter(([key]) => key === "all" || key === "todo" || count(key) > 0);

  return (
    <ListPage title={activeCollection ? activeCollection.title : "Đề thi thử vào 10"}
      lead={activeCollection ? `${activeCollection.subtitle} · ${allTests.length} đề` : `${allTests.length} đề. Chạm một số để mở đề, hoặc gõ tên trường để tìm.`}>
      {next && !query && filter === "all" && <div className="g10-next">
        <button type="button" className="go" onClick={() => open(next.key)}>{states.get(next.key) === "doing" ? "Làm tiếp " : "Làm "}{next.num ? `${NEXT_NAME[next.group] ?? "đề"} ${next.num}` : "đề mới"}</button>
      </div>}
      <div className="g10-find">
        <Search aria-hidden />
        <input type="text" value={query} onChange={(e) => { setQuery(e.target.value); setShown(SEARCH_STEP); }}
          aria-label="Tìm đề" placeholder={activeCollection ? "Tìm đề…" : "Tên trường, xã, phường…"} />
        {query && <button type="button" onClick={() => setQuery("")} aria-label="Xóa tìm kiếm"><X aria-hidden /></button>}
      </div>
      {states.size > 0 && <div className="pills" role="group" aria-label="Lọc đề">
        {filters.map(([key, text]) => <button key={key} type="button" className={`pill ${filter === key ? "on" : ""}`} aria-pressed={filter === key} onClick={() => setFilter(key)}>{text}</button>)}
      </div>}

      {filtered.length === 0 && <p className="nx-lead" role="status">Không có đề phù hợp{query && ` với «${query}»`}.</p>}

      {query.trim() ? <>
        <div className="rowlist">
          {filtered.slice(0, shown).map((t, i) => <TestRow key={t.key} test={t} color={i} state={states.get(t.key)} onClick={() => open(t.key)} />)}
        </div>
        {filtered.length > shown && <div className="g10-next"><button type="button" className="ghost" onClick={() => setShown(n => n + SEARCH_STEP)}>Xem thêm {filtered.length - shown} đề</button></div>}
      </> : groups.map(group => <section key={group.name}>
        {(groups.length > 1 || !activeCollection) && <h2 className="part">{group.name}<small>{group.tests.length} đề</small></h2>}
        {group.name === "Đề cô thêm"
          ? <div className="rowlist">{group.tests.map((t, i) => <TestRow key={t.key} test={t} color={i} state={states.get(t.key)} onClick={() => open(t.key)} />)}</div>
          : <div className="dots">{group.tests.map(t => {
              const state = states.get(t.key);
              return <button key={t.key} type="button" className={state ?? ""} title={t.title} aria-label={`${label(t)}: ${t.title}${state ? `, ${STATE_LABEL[state]}` : ""}`} onClick={() => open(t.key)}>{t.num}</button>;
            })}</div>}
      </section>)}

      {states.size > 0 && !query.trim() && <div className="legend">
        <span><i style={{ "--c": "var(--gold)" } as React.CSSProperties} />đã nộp</span>
        <span><i style={{ "--c": "transparent", boxShadow: "inset 0 0 0 2px #fff" } as React.CSSProperties} />đang dở</span>
        <span><i />chưa làm</span>
      </div>}
    </ListPage>
  );
};

const TestRow = ({ test, color, state, onClick }: { test: TestItem; color: number; state?: TestState; onClick: () => void }) => (
  <button type="button" onClick={onClick}>
    <span className={orn(ORN_COLORS[color % ORN_COLORS.length])} style={ornSize(46)} aria-hidden>{test.num}</span>
    <span className="grow"><b>{shortTitle(test.title)}</b>{state ? <small>{STATE_LABEL[state]}</small> : test.num && <small>Đề {test.num}</small>}</span>
    <ChevronRight className="ico" aria-hidden />
  </button>
);

/** Tải nội dung một đề khi em mở đề đó. */
function TestPaper({ examId, onBack }: { examId: string; onBack: () => void }) {
  const [test, setTest] = useState<TestData | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let live = true;
    setFailed(false);
    loadGrade10Test(examId).then(paper => { if (live) setTest(paper); }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [examId, tries]);
  if (test) return <TestExamGate examId={examId} test={test} onBack={onBack} />;
  return <PageShell><main className="nx-wrap g10">
    <button type="button" className="nx-back" onClick={onBack}><ChevronLeft aria-hidden /> Chọn đề khác</button>
    {failed
      ? <div className="g10-next"><p role="alert">Chưa tải được đề. Em kiểm tra mạng rồi thử lại nhé.</p><button type="button" className="go" onClick={() => setTries(n => n + 1)}>Thử lại</button></div>
      : <Waiting />}
  </main></PageShell>;
}

function flattenQuestions(test: TestData) {
  const result: FlatQuestion[] = [];
  const { cloze } = test.partB;
  test.partA.questions.forEach(q => result.push({ ...q, context: "Part A: Ngữ pháp & Từ vựng" }));
  if (cloze) cloze.questions.forEach(q => result.push({ ...q, context: "Part B: Điền từ vào đoạn văn", passage: cloze.passage }));
  if (test.partB.signs) test.partB.signs.forEach((s: Grade10SignQuestion) => result.push({ q: s.q, opts: s.opts, ans: s.ans, explain: s.explain, context: "Part B: Đọc biển báo", sign: s.sign, image: s.image }));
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
  if (!identity) return <PageShell><main className="nx-wrap g10"><button type="button" className="nx-back" onClick={onBack}><ChevronLeft aria-hidden /> Chọn đề khác</button><ExamStudentStart title={test.title} saved={student => { const saved = restoreGrade10Attempt(grade10AttemptKey(examId, student), [signature, ...test.formerSignatures ?? []], options, test.partC?.fill_in?.length || 0); return saved ? { answered: saved.userAnswers.filter(a => a !== null).length + saved.partCAnswers.filter(a => a.trim()).length, submitted: !!saved.finishedAt } : null; }} onStart={(student, _unnamed, fresh) => { setRestart(fresh); setIdentity(student); }} /></main></PageShell>;
  return <TestExam key={studentIdentityKey(identity)} test={test} examId={examId} student={identity} restart={restart} onBack={onBack} onChangeStudent={() => setIdentity(null)} />;
}
const TestExam = ({ test, examId, student, restart = false, onBack, onChangeStudent }: { test: TestData; examId: string; student: StudentIdentity; restart?: boolean; onBack: () => void; onChangeStudent: () => void }) => {
  const allQuestions = useMemo(() => flattenQuestions(test), [test]);
  const signature = useMemo(() => examSignature(test), [test]);
  const storageKey = grade10AttemptKey(examId, student);
  const [attempt, setAttempt] = useState<Grade10Attempt>(() => (restart ? null : restoreGrade10Attempt(storageKey, [signature, ...test.formerSignatures ?? []], allQuestions.map(q => q.opts), test.partC?.fill_in?.length || 0)) ?? newGrade10Attempt(allQuestions.length, student));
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
  const partCQuestions = useMemo(() => test.partC?.fill_in || [], [test]);
  const complete = partCSubmitted || finished && partCQuestions.length === 0;
  useEffect(() => { if (complete && !finishedAt) setFinishedAt(Date.now()); }, [complete, finishedAt, setFinishedAt]);
  const submissionQuestions: SubmittedQuestion[] = useMemo(() => [
    ...allQuestions.map((item, i) => ({ id: `mc-${i}`, number: String(i + 1), section: item.context, prompt: compactExamText(item.q), context: compactExamText([item.passage, item.sign].filter(Boolean).join('\n')), options: item.opts.map((opt, j) => `${String.fromCharCode(65 + j)}. ${compactExamText(opt)}`), answer: userAnswers[i] === null ? '' : `${String.fromCharCode(65 + userAnswers[i]!)}. ${item.opts[userAnswers[i]!]}`, expected: [`${String.fromCharCode(65 + item.ans)}. ${item.opts[item.ans]}`], status: userAnswers[i] === item.ans ? 'correct' as const : 'incorrect' as const })),
    ...partCQuestions.map((item, i) => ({ id: `writing-${i}`, number: String(totalMCQ + i + 1), section: 'Part C: Viết', prompt: compactExamText(item.q), context: '', options: [], answer: partCAnswers[i] || '', expected: item.answer || [], status: !item.answer?.length ? 'manual' as const : matchAnswer(partCAnswers[i] || '', item.answer) ? 'correct' as const : 'incorrect' as const })),
  ], [allQuestions, partCQuestions, userAnswers, partCAnswers, totalMCQ]);
  const submissionValue = useMemo(() => ({ version: 1 as const, grade: 10, examId, examTitle: test.title, mode: reviewMode === 'instant' ? 'practice' as const : 'test' as const, startedAt: attempt.startedAt, finishedAt: Math.max(attempt.startedAt, finishedAt || attempt.revision), state: complete ? 'submitted' as const : 'in_progress' as const, revision: attempt.revision, answered: submissionQuestions.filter(q => q.answer.trim()).length, ...submissionSummary(submissionQuestions), questions: submissionQuestions }), [attempt, complete, examId, test.title, reviewMode, finishedAt, submissionQuestions]);
  const submissionPanel = complete && finishedAt ? <ExamSubmission id={attempt.id} identity={attempt.identity} autoSend value={submissionValue} /> : null;
  const progressPanel = <div className="g10-who">
    <strong>{attempt.identity.studentName} · {attempt.identity.className}</strong>
    <button type="button" onClick={onChangeStudent} className="txt">Đổi học sinh</button>
    <p>{storageError ? 'Không lưu được trên máy này' : 'Đã lưu bài trên máy này'}</p>
    {!complete && <ExamProgressSync id={attempt.id} value={submissionValue} identity={attempt.identity} />}
  </div>;

  const [sheet, setSheet] = useState<'map' | 'settings' | 'submit' | null>(null);
  const [reviewing, setReviewing] = useState<number | null>(null);
  useScrollTop(`${current}:${finished}:${showPartC}:${partCSubmitted}`);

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
        setSelected(userAnswers[current + 1] ?? null);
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

  // Câu đã chốt = đã trả lời (xem đáp án khi xong) hoặc đã bấm «Kiểm tra» (xem từng câu).
  // Bài đi lần lượt nên mọi câu khác câu đang mở mà có đáp án đều đã chốt; em chỉ lùi lại được trong các câu đó.
  const settled = (i: number) => userAnswers[i] !== null && (i !== current || reviewMode === 'after' || submitted);
  const firstOpen = userAnswers.findIndex((_, i) => !settled(i));
  const frontier = firstOpen < 0 ? totalMCQ - 1 : firstOpen;
  const goTo = (i: number) => {
    setSheet(null);
    if (i === current || i < 0 || i > frontier) return;
    if (autoAdvanceRef.current) clearTimeout(autoAdvanceRef.current);
    // Đang chọn dở mà chưa kiểm tra thì bỏ lựa chọn đó, để lúc quay lại em vẫn kiểm tra được.
    if (!settled(current)) setUserAnswers(prev => { const n = [...prev]; n[current] = null; return n; });
    setCurrent(i);
    setSelected(userAnswers[i]);
    setSubmitted(reviewMode === 'instant' && userAnswers[i] !== null);
  };

  const partACount = test.partA.questions.length;
  const parts = [
    { name: 'Phần A', note: 'Ngữ pháp, từ vựng', start: 0, count: partACount },
    { name: 'Phần B', note: 'Đọc hiểu', start: partACount, count: totalMCQ - partACount },
    { name: 'Phần C', note: 'Viết', start: totalMCQ, count: partCQuestions.length },
  ].filter(part => part.count > 0);
  const answeredAt = (i: number) => i < totalMCQ ? settled(i) : !!partCAnswers[i - totalMCQ]?.trim();
  const here = showPartC ? totalMCQ : current;
  const segs = <div className="segs">{parts.map(part => {
    const done = Array.from({ length: part.count }, (_, i) => part.start + i).filter(answeredAt).length;
    return <button key={part.name} type="button" className={`qseg ${here >= part.start && here < part.start + part.count ? 'on' : ''}`} style={{ '--w': part.count } as React.CSSProperties} onClick={() => setSheet('map')} aria-label={`${part.name}: làm ${done}/${part.count} câu. Mở bản đồ câu hỏi`}>
      <i><u style={{ width: `${(done / part.count) * 100}%` }} /></i><span>{part.name}</span>
    </button>;
  })}</div>;

  const mapSheet = <Sheet open={sheet === 'map'} onOpenChange={open => setSheet(open ? 'map' : null)} title="Bản đồ câu hỏi">
    <div className="g10-sheet">
      {parts.map(part => <div key={part.name}>
        <p className="part">{part.name} · {part.note}</p>
        <div className="dots">{Array.from({ length: part.count }, (_, k) => part.start + k).map(i => {
          const now = i === current && !showPartC;
          return <button key={i} type="button" className={now ? 'now' : answeredAt(i) ? 'done' : ''} disabled={showPartC || i >= totalMCQ || (i > frontier && !now)} aria-current={now || undefined}
            aria-label={`Câu ${i + 1}, ${now ? 'đang làm' : answeredAt(i) ? 'đã làm' : 'chưa làm'}`} onClick={() => goTo(i)}>{i + 1}</button>;
        })}</div>
      </div>)}
      <div className="legend"><span><i style={{ '--c': 'var(--gold)' } as React.CSSProperties} />đã làm</span><span><i style={{ '--c': 'transparent', boxShadow: 'inset 0 0 0 2px #fff' } as React.CSSProperties} />đang làm</span><span><i />chưa làm</span></div>
    </div>
  </Sheet>;

  const reviewList = reviewMode === "after" && (
    <div className="g10-wide"><ReviewAllAnswers
      questions={allQuestions.map((aq, i) => ({
        q: compactExamText(aq.q),
        opts: aq.opts.map(compactExamText),
        ans: aq.ans,
        explain: aq.explain,
        selected: userAnswers[i],
        sign: aq.sign,
        image: aq.image,
      }))}
    /></div>
  );

  // Hạt đèn từng câu theo phần; chạm hạt chưa đúng để xem lại.
  const beads = <>
    <div className="beads">{parts.filter(part => part.start < totalMCQ || partCSubmitted).map(part => {
      const rows = submissionQuestions.slice(part.start, part.start + part.count);
      return <div key={part.name} className="beads__row"><span>{part.name}</span><div>{rows.map((row, k) => row.status === 'correct'
        ? <span key={row.id} className="bead" />
        : <button key={row.id} type="button" className={`bead ${row.answer.trim() && row.status === 'incorrect' ? 'bad' : 'wait'}`} aria-label={`Xem lại câu ${row.number}`} onClick={() => setReviewing(part.start + k)} />)}</div>
        <span className="num">{rows.filter(row => row.status === 'correct').length}/{part.count}</span></div>;
    })}</div>
    <div className="legend"><span><i style={{ '--c': 'var(--gold)' } as React.CSSProperties} />đúng</span><span><i style={{ '--c': 'var(--red)' } as React.CSSProperties} />sai, chạm để xem</span><span><i style={{ '--c': 'transparent', boxShadow: 'inset 0 0 0 2px rgba(255,255,255,.6)' } as React.CSSProperties} />chưa làm</span></div>
    {reviewing !== null && <ReviewSheet row={submissionQuestions[reviewing]} explain={allQuestions[reviewing]?.explain} onClose={() => setReviewing(null)} />}
  </>;

  const firstName = attempt.identity.studentName.trim().split(/\s+/).pop();
  const mark = (right: number, all: number) => `${vnNumber((right / all) * 10)}/10 điểm`;

  if (finished && !showPartC && partCQuestions.length > 0) {
    return (
      <PlayScreen night onExit={onBack}>
        <Result score={score} total={totalMCQ} showTotal headline="Xong phần A và B" note={`Còn ${partCQuestions.length} câu viết. Làm xong Part C thì bài mới tới cô.`}>
          <div className="fin__acts">
            <button type="button" className="go" onClick={() => { setShowPartC(true); setPartCAnswers(new Array(partCQuestions.length).fill("")); }}>Làm Part C →</button>
          </div>
          {reviewMode === 'after' ? <>{beads}{reviewList}</> : beads}
          {progressPanel}
        </Result>
      </PlayScreen>
    );
  }

  if (showPartC && !partCSubmitted) {
    const submitPartC = () => {
      let s = 0;
      partCQuestions.forEach((pq: Grade10FillIn, i: number) => {
        if (pq.answer?.some((a: string) => matchAnswer(partCAnswers[i] || "", [a]))) s++;
      });
      setPartCScore(s); setPartCSubmitted(true);
    };
    const blank = partCQuestions.filter((_, i) => !partCAnswers[i]?.trim()).length;
    return (
      <PlayScreen onExit={onBack} exitLabel="Thoát, bài đã lưu" top={segs}>
        <main className="stage">
          <p className="kick">Part C: Viết</p>
          {partCQuestions.map((pq: Grade10FillIn, i: number) => (
            <div key={i} className="g10-write">
              <span className="num">Câu {totalMCQ + i + 1}</span>
              <p>{compactExamText(pq.q)}</p>
              <input maxLength={10000} value={partCAnswers[i] || ""} onChange={e => { const a = [...partCAnswers]; a[i] = e.target.value; setPartCAnswers(a); }}
                aria-label={`Câu ${totalMCQ + i + 1}`} placeholder="Gõ câu trả lời…" className="g10-input" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
            </div>
          ))}
          {progressPanel}
        </main>
        <PlayBar><button type="button" className="go" onClick={() => { if (blank) setSheet('submit'); else submitPartC(); }}>Nộp bài</button></PlayBar>
        {mapSheet}
        <Sheet open={sheet === 'submit'} onOpenChange={open => setSheet(open ? 'submit' : null)} title="Nộp bài cho cô nhé?">
          <div className="g10-sheet">
            <p className="dim">Còn {blank} câu em chưa viết.</p>
            <div className="sheet__acts">
              <button type="button" className="go go--wide" onClick={() => { setSheet(null); submitPartC(); }}>Nộp luôn</button>
              <button type="button" className="ghost" onClick={() => setSheet(null)}>Viết tiếp</button>
            </div>
          </div>
        </Sheet>
      </PlayScreen>
    );
  }

  if (showPartC || finished) {
    const right = showPartC ? score + partCScore : score;
    const all = showPartC ? totalMCQ + partCQuestions.length : totalMCQ;
    return (
      <PlayScreen night onExit={onBack}>
        <Result score={right} total={all} showTotal name={firstName} note={`${mark(right, all)} · ${shortTitle(test.title)}`}>
          <div className="g10-wide g10-sent">{submissionPanel}</div>
          <div className="fin__acts">
            <button type="button" className="go" onClick={onBack}>Chọn đề khác</button>
          </div>
          {beads}
          {reviewList}
          {progressPanel}
        </Result>
      </PlayScreen>
    );
  }

  const passage = q.passage ? compactExamText(q.passage) : undefined;
  // "Part B: Đọc hiểu · FAMILY…" → dạng bài ở dòng trên, tên bài ở đầu bài đọc.
  const [topic, passageTitle] = q.context.replace(/^Part [A-C]: /, '').split(' · ');
  const last = current === totalMCQ - 1;
  const action: ReactNode = reviewMode === 'instant'
    ? !submitted
      ? <button type="button" className="go" disabled={selected === null} onClick={() => {
          if (selected === null) return;
          setSubmitted(true);
          if (!timerStarted) setTimerStarted(true);
          setUserAnswers(prev => { const n = [...prev]; n[current] = selected; return n; });
          if (selected === q.ans) setScore(s => s + 1);
        }}>Kiểm tra</button>
      : <button type="button" className="go" onClick={() => { if (!last) goTo(current + 1); else setFinished(true); }}>{last ? "Hoàn thành" : "Câu tiếp →"}</button>
    : <button type="button" className="go" disabled={userAnswers[current] === null} onClick={() => { if (!last) goTo(current + 1); else { if (autoAdvanceRef.current) clearTimeout(autoAdvanceRef.current); handleTimeUp(); } }}>{last ? "Hoàn thành" : "Câu tiếp →"}</button>;

  return (
    <PlayScreen onExit={onBack} exitLabel="Thoát, bài đã lưu" top={segs}
      timer={timeLimit > 0 ? <CountdownTimer minutes={timeLimit} onTimeUp={handleTimeUp} started={timerStarted} deadline={attempt.timerStartedAt && timeLimit > 0 ? attempt.timerStartedAt + timeLimit * 60000 : undefined} /> : undefined}>
      <main className={`stage ${passage ? 'stage--read' : ''}`}>
        <p className="kick"><span className="num">Câu {current + 1}/{totalMCQ}</span><span className="g10-ctx">{topic}</span>{!storageError && <span className="saved"><Check aria-hidden className="ico" />Đã lưu</span>}</p>
        <McqView q={compactExamText(q.q)} opts={q.opts.map(compactExamText)} ans={q.ans} explain={q.explain} sign={q.sign} image={q.image} passage={passage} passageTitle={passageTitle}
          selected={selected} submitted={submitted} reviewMode={reviewMode}
          onPick={idx => {
            if (reviewMode === "after") {
              handleAfterModeSelect(idx);
            } else {
              if (!submitted) { setSelected(idx); setUserAnswers(previous => { const answers = [...previous]; answers[current] = idx; return answers; }); }
            }
          }} />
        {/* Cách làm bài: chỉ đổi được trước câu đầu tiên. */}
        {current === 0 && !submitted && !timerStarted && <SettingsPills reviewMode={reviewMode} timeLimit={timeLimit} onOpen={() => setSheet('settings')} />}
        {progressPanel}
      </main>
      <PlayBar>
        <button type="button" className="round" aria-label="Câu trước" disabled={current === 0} onClick={() => goTo(current - 1)}><ChevronLeft aria-hidden /></button>
        {action}
        <button type="button" className="round" aria-label="Bản đồ câu hỏi" onClick={() => setSheet('map')}><LayoutGrid aria-hidden /></button>
      </PlayBar>
      {mapSheet}
      <SettingsSheet open={sheet === 'settings'} onOpenChange={open => setSheet(open ? 'settings' : null)} reviewMode={reviewMode} onReviewModeChange={setReviewMode} timeLimit={timeLimit} onTimeLimitChange={setTimeLimit} />
    </PlayScreen>
  );
};

/** Xem lại một câu chưa đúng sau khi nộp. */
const ReviewSheet = ({ row, explain, onClose }: { row: SubmittedQuestion; explain?: string; onClose: () => void }) => (
  <Sheet open onOpenChange={open => { if (!open) onClose(); }} title={`Câu ${row.number}`}>
    <div className="g10-sheet">
      <p className="g10-sheet__q">{row.prompt}</p>
      {row.context && <details><summary>Xem bài đọc</summary><p>{row.context}</p></details>}
      <div className="rowlist">
        <div><span className="bb bb--red" style={ornSize(44)} aria-hidden><X /></span><span className="grow"><small>Em trả lời</small><b>{row.answer.trim() || 'Chưa làm'}</b></span></div>
        <div><span className="bb bb--pine" style={ornSize(44)} aria-hidden><Check /></span><span className="grow"><small>Đáp án</small><b>{row.expected.length ? row.expected.join(' / ') : 'Cô sẽ chấm'}</b>{explain && <small>{explain}</small>}</span></div>
      </div>
    </div>
  </Sheet>
);

export default Grade10TestsPage;
