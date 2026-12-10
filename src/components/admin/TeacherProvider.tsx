import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { buildGroups, buildPupils, checkReviews, loadTeacherRows, needsTeacher, type Basis, type TeacherBundle } from '@/lib/teacherData';
import { readReviewed, readTeacherCache, rememberReviewed, writeTeacherCache } from '@/lib/teacherCache';
import { REVIEW_SAVED, TeacherContext, type TeacherState } from './teacherContext';

const BASIS_KEY = 'coyen:teacher-basis';
const REVIEW_BATCH = 60;
const EMPTY: TeacherBundle['rows'] = [];
const readBasis = (): Basis => { try { return localStorage.getItem(BASIS_KEY) === 'test' ? 'test' : 'all'; } catch { return 'all'; } };

/** Dữ liệu chung của khu cô giáo. `active` = màn hiện tại có dùng số liệu bài nộp. */
export default function TeacherProvider({ active, children }: { active: boolean; children: ReactNode }) {
  const { user } = useAuth();
  const client = useQueryClient();
  const uid = user?.uid ?? '';
  const [basis, chooseBasis] = useState<Basis>(readBasis);
  const [gradePractice, setGradePractice] = useState(false);
  const [limit, setLimit] = useState(REVIEW_BATCH);
  const [reviews, setReviews] = useState<Record<string, boolean>>(() => Object.fromEntries(readReviewed().map(id => [id, true])));
  const [checkError, setCheckError] = useState(false);
  const [checking, setChecking] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const { data, isFetching, isError, refetch } = useQuery<TeacherBundle>({
    queryKey: ['teacher-rows', uid],
    enabled: active && !!uid,
    staleTime: 5 * 60_000, gcTime: 60 * 60_000, refetchOnWindowFocus: false, retry: 1, structuralSharing: false,
    queryFn: async ({ queryKey }) => {
      let previous = client.getQueryData<TeacherBundle>(queryKey) ?? null;
      if (!previous) {
        previous = await readTeacherCache(uid);
        if (previous) client.setQueryData(queryKey, previous);
      }
      const bundle = await loadTeacherRows(previous, part => client.setQueryData(queryKey, part));
      void writeTeacherCache(uid, bundle);
      return bundle;
    },
  });

  const rows = data?.rows ?? EMPTY;
  const pupils = useMemo(() => buildPupils(rows), [rows]);
  const groups = useMemo(() => buildGroups(pupils), [pupils]);
  const candidates = useMemo(() => rows.filter(row => needsTeacher(row, gradePractice)), [rows, gradePractice]);

  // Chỉ hỏi lời chấm của các bài viết mới nhất: mỗi bài hỏi một lần, tối đa 4 bài một lúc.
  const wanted = useRef<string[]>([]);
  const asked = useRef(new Set<string>());
  const running = useRef(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const pendingKey = candidates.slice(0, limit).filter(row => reviews[row.id] === undefined).map(row => row.id).join(',');
  useEffect(() => {
    if (!active) return;
    wanted.current = pendingKey ? pendingKey.split(',').filter(id => !asked.current.has(id)) : [];
    if (running.current || !wanted.current.length) return;
    running.current = true; setChecking(true); setCheckError(false);
    void (async () => {
      while (alive.current && wanted.current.length) {
        const batch = wanted.current.splice(0, 12);
        const found: Record<string, boolean> = {};
        batch.forEach(id => asked.current.add(id));
        try {
          await checkReviews(batch, (id, reviewed) => { found[id] = reviewed; if (reviewed) rememberReviewed(id); });
        } catch {
          // Lỗi thì đợi cô bấm làm mới, không tự hỏi lại.
          batch.forEach(id => { if (found[id] === undefined) asked.current.delete(id); });
          wanted.current = [];
          if (alive.current) setCheckError(true);
        }
        if (alive.current) setReviews(old => ({ ...old, ...found }));
      }
      running.current = false;
      if (alive.current) setChecking(false);
    })();
  }, [active, pendingKey, attempt]);

  const markReviewed = useCallback((id: string) => { rememberReviewed(id); setReviews(old => ({ ...old, [id]: true })); }, []);
  useEffect(() => {
    const onSaved = (event: Event) => markReviewed((event as CustomEvent<string>).detail);
    window.addEventListener(REVIEW_SAVED, onSaved);
    return () => window.removeEventListener(REVIEW_SAVED, onSaved);
  }, [markReviewed]);

  const waiting = useMemo(() => candidates.filter(row => reviews[row.id] === false), [candidates, reviews]);
  const waitingIds = useMemo(() => new Set(waiting.map(row => row.id)), [waiting]);
  const refresh = useCallback(() => {
    // Bài chưa chấm có thể vừa được chấm ở máy khác: quên đi để hỏi lại.
    asked.current.clear();
    setReviews(old => Object.fromEntries(Object.entries(old).filter(([, done]) => done)));
    setCheckError(false); setAttempt(n => n + 1);
    void refetch();
  }, [refetch]);
  const setBasis = useCallback((next: Basis) => { chooseBasis(next); try { localStorage.setItem(BASIS_KEY, next); } catch { /* chỉ nhớ trong phiên này */ } }, []);

  const value: TeacherState = {
    rows, pupils, groups, loading: !data && !isError, fetching: isFetching, error: isError, truncated: !!data?.truncated, loadedAt: data?.loadedAt ?? 0, refresh,
    basis, setBasis, waiting, waitingIds, checking, checkError,
    unchecked: Math.max(0, candidates.length - limit), checkMore: () => setLimit(n => n + REVIEW_BATCH),
    gradePractice, setGradePractice, markReviewed,
  };
  return <TeacherContext.Provider value={value}>{children}</TeacherContext.Provider>;
}
