/**
 * Content loader: JSON shipped with the site, plus what the teacher published to Firestore.
 *
 * The JSON files in `/data/` are the baseline and are never deleted (`feedback_no_delete_data`).
 * A unit, topic or paper found in Firestore replaces the shipped one with the same key. Pages get
 * one merged object. When Firestore is slow or unreachable they get the shipped content.
 */

import {
  collection,
  getDocsFromServer,
} from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import type {
  SGKData,
  Grade10Test,
  Grade10VocabData,
  Grade10GrammarData,
  Grade10WritingData,
} from "./types";

const cache = new Map<string, Promise<unknown>>();

/** Run `load` once per key. Concurrent callers share the request; a failure is not kept. */
function once<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit) return hit as Promise<T>;
  const pending = load();
  cache.set(key, pending);
  pending.catch(() => { if (cache.get(key) === pending) cache.delete(key); });
  return pending;
}

const fetchJSON = <T>(path: string): Promise<T> => once(path, async () => {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`Failed to load ${path}`);
  return await res.json() as T;
});

// ─── Firestore on top of the shipped content ───────────────────────────────

const CLOUD_WAIT_MS = 5_000;

/** The security rules only let signed-in users read, guests included. */
async function signedIn(): Promise<void> {
  if (auth.currentUser) return;
  let stop = () => {};
  await new Promise<void>((resolve) => {
    stop = onAuthStateChanged(auth, (user) => { if (user) resolve(); });
  });
  stop();
}

/**
 * What the teacher saved in a collection, by id. Rejects when offline instead of answering "empty".
 * Copies made by scripts/migrate-json-to-firestore.mjs (`seededFrom`) are left out: they are old
 * versions of the shipped files and would hide later corrections. Saving from /admin replaces the
 * whole document, so it drops that mark.
 */
async function readCloud(path: string): Promise<[id: string, data: Record<string, unknown>][]> {
  await signedIn();
  const snap = await getDocsFromServer(collection(db, path));
  return snap.docs
    .map((d): [string, Record<string, unknown>] => [d.id, d.data()])
    .filter(([, data]) => !data.seededFrom);
}

/**
 * `shipped` with the Firestore documents of `path` merged in. Waits CLOUD_WAIT_MS at most, counted
 * from the first caller: after that pages get `shipped` at once, and the merged content as soon as
 * it has arrived. A failed read is tried again next time, unless the rules refuse it.
 */
async function withCloud<T>(path: string, shipped: T, merge: (docs: [string, Record<string, unknown>][]) => T): Promise<T> {
  const merged = once(`cloud:${path}`, async () => {
    try {
      const docs = await readCloud(path);
      return docs.length ? merge(docs) : shipped;
    } catch (e) {
      console.warn(`Firestore read failed for ${path}, using the shipped content:`, e);
      if ((e as { code?: string })?.code === "permission-denied") return shipped;
      throw e;
    }
  });
  const waited = once(`wait:${path}`, () => new Promise<void>((done) => { setTimeout(done, CLOUD_WAIT_MS); }));
  try {
    return await Promise.race([merged, waited.then(() => shipped)]);
  } catch {
    cache.delete(`wait:${path}`);
    return shipped;
  }
}

// ─── SGK grades 3-9 ────────────────────────────────────────────────────────

type SGKUnit = SGKData["units"][string];

export async function loadSGKData(grade: number): Promise<SGKData> {
  const shipped = await fetchJSON<SGKData>(`/data/sgk_eng${grade}_data.json`);
  return withCloud(`sgk/grade${grade}/units`, shipped, (docs) => {
    const units = { ...(shipped.units ?? {}) };
    for (const [id, data] of docs as [string, Partial<SGKUnit> & { unitKey?: string }][]) {
      if (!data.title || !data.vocabulary || !data.exercises) continue;
      units[data.unitKey ?? id] = {
        title: data.title,
        vocabulary: data.vocabulary,
        grammar: data.grammar ?? [],
        grammar_notes: data.grammar_notes ?? "",
        exercises: data.exercises,
      };
    }
    return { ...shipped, units };
  });
}

// ─── Grade 10 datasets ─────────────────────────────────────────────────────

/** Topics keyed by id, each with a name and one list (`field`) of questions or exercises. */
async function loadTopics<T extends object>(collectionName: string, field: string): Promise<T> {
  const shipped = await fetchJSON<T>(`/data/${collectionName}.json`);
  return withCloud(collectionName, shipped, (docs) => ({
    ...shipped,
    ...Object.fromEntries(docs.map(([id, data]) => [id, { name: String(data.name ?? id), [field]: data[field] }])),
  }));
}

export const loadGrade10Vocab = () => loadTopics<Grade10VocabData>("grade10_vocab", "questions");
export const loadGrade10Grammar = () => loadTopics<Grade10GrammarData>("grade10_grammar", "exercises");

// The practice papers are ~9 MB together, so the site serves a title index plus one file per
// paper (split from grade10_tests.json at build time by scripts/vite/grade10-tests.ts).
const GRADE10_TESTS = "/data/grade10-tests";

/** Papers the teacher added or edited in /admin. They win over the shipped ones. */
const publishedGrade10Tests = () => withCloud("exams/grade10/tests", new Map<string, Grade10Test>(),
  (docs) => new Map(docs.map(([id, data]) => [id, data as unknown as Grade10Test])));

/** Titles by paper key, shipped papers only: enough to show the list straight away. */
export const loadGrade10Titles = () => fetchJSON<Record<string, string>>(`${GRADE10_TESTS}/index.json`);

/** Titles by paper key, including papers published from /admin. */
export async function loadAllGrade10Titles(): Promise<Record<string, string>> {
  const [shipped, published] = await Promise.all([loadGrade10Titles(), publishedGrade10Tests()]);
  return { ...shipped, ...Object.fromEntries([...published].map(([key, test]) => [key, test.title || key])) };
}

/** One full paper. Rejects when neither Firestore nor the site has it. */
export async function loadGrade10Test(key: string): Promise<Grade10Test> {
  const shipped = fetchJSON<Grade10Test>(`${GRADE10_TESTS}/${encodeURIComponent(key)}.json`);
  shipped.catch(() => { /* reported below unless a published paper replaces it */ });
  return (await publishedGrade10Tests()).get(key) ?? shipped;
}

export async function loadGrade10Reading(): Promise<Record<string, unknown>> {
  return fetchJSON("/data/grade10_reading.json");
}

export async function loadGrade10Writing(): Promise<Grade10WritingData> {
  return fetchJSON<Grade10WritingData>("/data/grade10_writing.json");
}

// ─── Helpers ────────────────────────────────────────────────────────────────
/** Clear the in-memory cache (useful after admin saves new content). */
export function clearContentCache() {
  cache.clear();
}
