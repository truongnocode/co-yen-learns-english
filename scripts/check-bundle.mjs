// Fails the build when the first visit gets heavier than the budget (gzip KB).
// First visit = the scripts and styles index.html loads directly. Usage: node scripts/check-bundle.mjs [dist]
import { readFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";

const BUDGET = { js: 300, css: 45 };

const dist = process.argv[2] ?? "dist";
const html = readFileSync(path.join(dist, "index.html"), "utf8");
const tags = html.match(/<(?:script|link)\b[^>]*>/g) ?? [];
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
const files = { js: [], css: [] };
for (const tag of tags) {
  const url = attr(tag, "src") ?? attr(tag, "href");
  // The nomodule scripts are for browsers without ES modules; nobody downloads both.
  if (!url?.startsWith("/assets/") || /\snomodule\b/.test(tag)) continue;
  if (url.endsWith(".js")) files.js.push(url);
  else if (url.endsWith(".css")) files.css.push(url);
}

let failed = false;
for (const [kind, urls] of Object.entries(files)) {
  const sizes = [...new Set(urls)].map(url => [url, gzipSync(readFileSync(path.join(dist, url))).length / 1024]);
  const total = sizes.reduce((sum, [, kb]) => sum + kb, 0);
  const over = total > BUDGET[kind] || !sizes.length;
  failed ||= over;
  console.log(`${over ? "✗" : "✓"} ${kind}: ${total.toFixed(1)} / ${BUDGET[kind]} KB gzip`);
  for (const [url, kb] of sizes) console.log(`    ${kb.toFixed(1).padStart(6)}  ${url}`);
}
if (failed) {
  console.error("First visit is over budget. Load the new code with lazy()/import(), or raise BUDGET on purpose.");
  process.exit(1);
}
