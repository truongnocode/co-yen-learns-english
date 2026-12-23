import { readFileSync } from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";

const SOURCE = "public/data/grade10_tests.json";
const BASE = "data/grade10-tests/";

type Tests = Record<string, { title?: string }>;

/** One small file per paper, plus `index.json` with only the titles for the list page. */
export function splitGrade10Tests(tests: Tests): Map<string, string> {
  const files = new Map<string, string>();
  const titles: Record<string, string> = {};
  for (const [key, test] of Object.entries(tests)) {
    if (!/^[\w-]+$/.test(key) || key === "index") throw new Error(`Bad test key in ${SOURCE}: ${key}`);
    titles[key] = test.title || key;
    files.set(`${key}.json`, JSON.stringify(test));
  }
  files.set("index.json", JSON.stringify(titles));
  return files;
}

/**
 * `grade10_tests.json` stays the single source that the import scripts edit, but it is ~9 MB.
 * The site serves it split by paper; nothing generated is committed.
 */
export function grade10Tests(): Plugin {
  let root = process.cwd();
  const load = () => splitGrade10Tests(JSON.parse(readFileSync(path.join(root, SOURCE), "utf8")));
  return {
    name: "grade10-tests",
    configResolved(config) { root = config.root; },
    configureServer(server) {
      let files: Map<string, string> | undefined;
      server.watcher.on("change", file => { if (path.resolve(file) === path.resolve(root, SOURCE)) files = undefined; });
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split("?")[0] ?? "";
        if (!url.startsWith(`/${BASE}`)) return next();
        const body = (files ??= load()).get(url.slice(BASE.length + 1));
        res.statusCode = body ? 200 : 404;
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.end(body ?? "null");
      });
    },
    generateBundle(options) {
      if (options.format !== "es") return; // plugin-legacy adds a second, SystemJS output
      for (const [name, source] of load()) this.emitFile({ type: "asset", fileName: BASE + name, source });
    },
  };
}
