import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fs = vi.hoisted(() => ({ getDocs: vi.fn(), auth: { currentUser: { uid: "guest" } as { uid: string } | null }, listeners: [] as ((user: unknown) => void)[] }));
vi.mock("@/lib/firebase", () => ({ auth: fs.auth, db: {} }));
vi.mock("firebase/auth", () => ({ onAuthStateChanged: (_auth: unknown, fn: (user: unknown) => void) => { fs.listeners.push(fn); return () => {}; } }));
vi.mock("firebase/firestore", () => ({ collection: vi.fn(), getDocsFromServer: fs.getDocs }));

const files: Record<string, unknown> = {
  "/data/grade10-tests/index.json": { test1: "Đề 1", test2: "Đề 2" },
  "/data/grade10-tests/test1.json": { title: "Đề 1", partA: { questions: [] } },
  "/data/grade10-tests/test2.json": { title: "Đề 2", partA: { questions: [] } },
  "/data/sgk_eng6_data.json": { units: {} },
  "/data/grade10_vocab.json": { topic1: { name: "Chủ đề 1", questions: [] } },
};
const fetchMock = vi.fn(async (path: string) => ({ ok: path in files, json: async () => files[path] }));
const docs = (entries: Record<string, unknown>) => ({ docs: Object.entries(entries).map(([id, data]) => ({ id, data: () => data })) });

let loader: typeof import("./loader");
beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  fs.auth.currentUser = { uid: "guest" };
  fs.listeners.length = 0;
  fs.getDocs.mockResolvedValue(docs({}));
  loader = await import("./loader");
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("grade 10 papers", () => {
  it("opens one paper without downloading the others", async () => {
    expect(await loader.loadGrade10Test("test2")).toEqual(files["/data/grade10-tests/test2.json"]);
    expect(fetchMock.mock.calls.map(([path]) => path)).toEqual(["/data/grade10-tests/test2.json"]);
  });

  it("lists and opens papers published from /admin, which win over shipped ones", async () => {
    const edited = { title: "Đề 1 (sửa)", partA: { questions: [] } };
    fs.getDocs.mockResolvedValue(docs({ test1: edited, "cô-thêm": { partA: { questions: [] } } }));
    expect(await loader.loadAllGrade10Titles()).toEqual({ test1: "Đề 1 (sửa)", test2: "Đề 2", "cô-thêm": "cô-thêm" });
    expect(await loader.loadGrade10Test("test1")).toEqual(edited);
    expect(await loader.loadGrade10Test("cô-thêm")).toEqual({ partA: { questions: [] } });
    expect(fs.getDocs).toHaveBeenCalledTimes(1);
  });

  it("falls back to shipped papers when Firestore fails, then asks Firestore again next time", async () => {
    fs.getDocs.mockRejectedValueOnce(new Error("offline"));
    expect(await loader.loadGrade10Test("test1")).toEqual(files["/data/grade10-tests/test1.json"]);
    await loader.loadGrade10Test("test1");
    expect(fs.getDocs).toHaveBeenCalledTimes(2);
  });

  it("rejects for a paper nobody has", async () => {
    await expect(loader.loadGrade10Test("missing")).rejects.toThrow(/Failed to load/);
  });

  it("waits for the guest sign-in before reading Firestore, but not forever", async () => {
    vi.useFakeTimers();
    fs.auth.currentUser = null;
    const titles = loader.loadAllGrade10Titles();
    await vi.advanceTimersByTimeAsync(0);
    expect(fs.getDocs).not.toHaveBeenCalled();
    fs.listeners[0](null);
    fs.listeners[0]({ uid: "guest" });
    await titles;
    expect(fs.getDocs).toHaveBeenCalledTimes(1);

    loader.clearContentCache();
    const offline = loader.loadGrade10Test("test1");
    await vi.advanceTimersByTimeAsync(5_000);
    expect(await offline).toEqual(files["/data/grade10-tests/test1.json"]);
    expect(fs.getDocs).toHaveBeenCalledTimes(1);
  });
});

describe("published units and topics", () => {
  const unit = { title: "Unit 1 (sửa)", vocabulary: [{ en: "cat" }], exercises: [] };

  it("replaces a shipped unit and skips an incomplete one", async () => {
    fs.getDocs.mockResolvedValue(docs({ unit1: unit, unit2: { title: "Thiếu từ vựng" } }));
    expect(await loader.loadSGKData(6)).toEqual({ units: { unit1: { ...unit, grammar: [], grammar_notes: "" } } });
  });

  it("ignores old copies of the shipped files, which would hide later corrections", async () => {
    const copy = { seededFrom: "public/data", seededAt: 1 };
    fs.getDocs.mockResolvedValue(docs({ unit1: { ...unit, ...copy }, unit2: unit }));
    expect(Object.keys((await loader.loadSGKData(6)).units)).toEqual(["unit2"]);
    fs.getDocs.mockResolvedValue(docs({ test1: { title: "Bản cũ", ...copy } }));
    expect(await loader.loadGrade10Test("test1")).toEqual(files["/data/grade10-tests/test1.json"]);
  });

  it("shows shipped content when Firestore is slow, then the published content once it has arrived", async () => {
    vi.useFakeTimers();
    let answer = (_: unknown) => {};
    fs.getDocs.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
    const first = loader.loadSGKData(6);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(await first).toEqual({ units: {} });
    // The wait is not repeated on the next page.
    expect(await loader.loadSGKData(6)).toEqual({ units: {} });
    answer(docs({ unit1: unit }));
    await vi.advanceTimersByTimeAsync(0);
    expect(Object.keys((await loader.loadSGKData(6)).units)).toEqual(["unit1"]);
    expect(fs.getDocs).toHaveBeenCalledTimes(1);
  });

  it("asks only once when the rules refuse the read", async () => {
    fs.getDocs.mockRejectedValue(Object.assign(new Error("denied"), { code: "permission-denied" }));
    expect(await loader.loadGrade10Vocab()).toEqual({ topic1: { name: "Chủ đề 1", questions: [] } });
    await loader.loadGrade10Vocab();
    expect(fs.getDocs).toHaveBeenCalledTimes(1);
  });
});

describe("shared requests", () => {
  it("downloads a dataset once for callers that ask at the same time", async () => {
    const [a, b] = await Promise.all([loader.loadSGKData(6), loader.loadSGKData(6)]);
    expect(a).toBe(b);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not remember a failed download", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, json: async () => null });
    await expect(loader.loadSGKData(6)).rejects.toThrow();
    await expect(loader.loadSGKData(6)).resolves.toEqual({ units: {} });
  });
});
