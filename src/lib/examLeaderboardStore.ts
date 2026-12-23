import { collection, doc, getDoc, getDocsFromServer, limit, query, runTransaction, serverTimestamp, startAfter, where, type QueryDocumentSnapshot } from 'firebase/firestore';
import { db } from './firebase';
import { leaderboardEntrySchema, type LeaderboardEntry, type LeaderboardRecord } from './examLeaderboard';

export async function loadExamLeaderboard(grade: number): Promise<LeaderboardRecord[]> {
  const rows: LeaderboardRecord[] = [];
  let cursor: QueryDocumentSnapshot | undefined;
  // Read every page before ranking: a query limit must never silently exclude older pupils.
  for (;;) {
    // FromServer: offline, getDocs would answer with an empty list instead of an error.
    const page = await getDocsFromServer(query(collection(db, 'exam_leaderboard'), where('grade', '==', grade), ...(cursor ? [startAfter(cursor)] : []), limit(500)));
    for (const item of page.docs) {
      const parsed = leaderboardEntrySchema.safeParse(item.data());
      if (parsed.success) rows.push({ ...parsed.data, id: item.id });
    }
    if (page.size < 500) return rows;
    cursor = page.docs[page.docs.length - 1];
  }
}

// Results the teacher took off the ranking. The rules let only the teacher read them, and refuse to rank them again.
const entryRef = (id: string) => doc(db, 'exam_leaderboard', id);
const hiddenRef = (id: string) => doc(db, 'exam_leaderboard_hidden', id);
export async function isHiddenResult(id: string) { return (await getDoc(hiddenRef(id))).exists(); }
/** Both may be repeated: a try that timed out can still have arrived. */
export function hideResult(id: string, hiddenBy: string): Promise<void> {
  return runTransaction(db, async transaction => {
    if (!(await transaction.get(hiddenRef(id))).exists()) transaction.set(hiddenRef(id), { hiddenAt: serverTimestamp(), hiddenBy });
    transaction.delete(entryRef(id));
  });
}
export function showResult(id: string, entry: LeaderboardEntry): Promise<void> {
  return runTransaction(db, async transaction => {
    transaction.delete(hiddenRef(id));
    transaction.set(entryRef(id), entry);
  });
}
