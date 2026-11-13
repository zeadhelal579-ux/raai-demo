#!/usr/bin/env node
/**
 * Verifies a REAL production build of apps/web (spec §4.8 point 10, §12.1, Phase P8).
 *
 *   npm run verify:prod        (builds into apps/web/dist-prod, then runs this)
 *   node scripts/verify-prod-bundle.mjs apps/web/dist-prod
 *
 * It fails (exit 1) when the output folder ships any of the things only the dev server and the
 * `--mode e2e` build may contain, or when the first load of /login outgrows its budget:
 *
 *   1. mock-only public files: the MSW service worker and the sample media (about 6.6 MB)
 *   2. mock / dev-tool CODE: MSW, the mock fixtures, the /__ui gallery, React Query devtools,
 *      the demo-account password
 *   3. source maps
 *   4. /login first-load JavaScript above 250 kB gzip (the entry script plus every
 *      modulepreload index.html asks for, which is exactly what a cold visit downloads)
 *   5. any single JavaScript chunk above 500 kB (Vite's own warning threshold)
 *
 * Never point it at the output of `npm run build:e2e`: that build keeps the mocks on purpose.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { gzipSync } from "node:zlib";

const LOGIN_BUDGET_KB_GZIP = 250;
const MAX_CHUNK_KB_RAW = 500;

const dist = resolve(process.argv[2] ?? "apps/web/dist-prod");
const failures = [];
const notes = [];

function fail(message) {
  failures.push(message);
}

if (!existsSync(join(dist, "index.html"))) {
  console.error(`FAIL: ${dist}/index.html not found. Build first (npm run verify:prod).`);
  process.exit(1);
}

// 1. Files that exist in public/ only for the mock build.
for (const name of ["mockServiceWorker.js", "mock-media"]) {
  if (existsSync(join(dist, name))) {
    fail(`ships mock-only public file: ${name}`);
  }
}

// Collect every file once.
function walk(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? walk(join(folder, entry.name))
      : [join(folder, entry.name)],
  );
}
const files = walk(dist);

// 3. Source maps.
for (const file of files) {
  if (file.endsWith(".map")) fail(`ships a source map: ${file.slice(dist.length + 1)}`);
}

// 2. Mock / dev-tool code. Each marker is something that exists only in that code, never in
//    translation strings (the i18n bundle legitimately contains the words "Demo accounts").
const FORBIDDEN_MARKERS = [
  ["mockServiceWorker", "the MSW service worker registration"],
  ["setupWorker", "MSW's browser worker"],
  ["demo-password", "the demo-account password"],
  ["Demo Farm A", "mock fixtures (farm names)"],
  ["ReactQueryDevtools", "React Query devtools"],
  ["Component gallery", "the /__ui component gallery"],
];
const jsFiles = files.filter((file) => file.endsWith(".js"));
for (const file of jsFiles) {
  const text = readFileSync(file, "utf8");
  for (const [marker, what] of FORBIDDEN_MARKERS) {
    if (text.includes(marker)) {
      fail(`${file.slice(dist.length + 1)} contains ${what} ("${marker}")`);
    }
  }
}

// 5. Chunk sizes.
for (const file of jsFiles) {
  const kb = statSync(file).size / 1024;
  if (kb > MAX_CHUNK_KB_RAW) {
    fail(
      `${file.slice(dist.length + 1)} is ${kb.toFixed(0)} kB (limit ${MAX_CHUNK_KB_RAW} kB): split it`,
    );
  }
}

// 4. /login first load: the entry script plus every modulepreload.
const html = readFileSync(join(dist, "index.html"), "utf8");
const firstLoad = [
  ...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.js)"/g),
].map((match) => match[1]);
let gzipBytes = 0;
for (const relative of firstLoad) {
  gzipBytes += gzipSync(readFileSync(join(dist, relative))).length;
}
const gzipKb = gzipBytes / 1024;
notes.push(
  `/login first load: ${firstLoad.length} scripts, ${gzipKb.toFixed(1)} kB gzip (budget ${LOGIN_BUDGET_KB_GZIP} kB, headroom ${(LOGIN_BUDGET_KB_GZIP - gzipKb).toFixed(1)} kB)`,
);
if (gzipKb > LOGIN_BUDGET_KB_GZIP) {
  fail(
    `/login first load is ${gzipKb.toFixed(1)} kB gzip, over the ${LOGIN_BUDGET_KB_GZIP} kB budget`,
  );
}

const totalMb = files.reduce((sum, file) => sum + statSync(file).size, 0) / 1024 / 1024;
notes.push(`output folder: ${files.length} files, ${totalMb.toFixed(1)} MB`);

for (const note of notes) console.log(`  ${note}`);
if (failures.length > 0) {
  console.error("\nFAIL: the production bundle is not clean:");
  for (const message of failures) console.error(`  - ${message}`);
  process.exit(1);
}
console.log("OK: production bundle verification passed.");
