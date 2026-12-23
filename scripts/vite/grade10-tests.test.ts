import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { splitGrade10Tests } from "./grade10-tests";

const source = JSON.parse(readFileSync("public/data/grade10_tests.json", "utf8")) as Record<string, { title?: string }>;

describe("grade 10 papers split for the site", () => {
  const files = splitGrade10Tests(source);

  it("keeps every paper intact and lists every title", () => {
    const keys = Object.keys(source);
    expect(files.size).toBe(keys.length + 1);
    for (const key of keys) expect(JSON.parse(files.get(`${key}.json`)!)).toEqual(source[key]);
    expect(JSON.parse(files.get("index.json")!)).toEqual(Object.fromEntries(keys.map(key => [key, source[key].title || key])));
  });

  it("keeps the list light: the index stays under 100 KB", () => {
    expect(Buffer.byteLength(files.get("index.json")!)).toBeLessThan(100_000);
  });

  it("rejects keys that cannot be a file name", () => {
    expect(() => splitGrade10Tests({ "../x": {} })).toThrow(/Bad test key/);
    expect(() => splitGrade10Tests({ index: {} })).toThrow(/Bad test key/);
  });
});
