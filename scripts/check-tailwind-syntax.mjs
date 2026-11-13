#!/usr/bin/env node
// Fails the build when Tailwind v3 style CSS-variable utilities such as
// text-[--color-primary] appear anywhere. Tailwind v4 turns these into
// invalid CSS (color: --color-primary;) that the browser silently drops.
// Use theme utilities instead: text-primary, bg-primary/12, rounded-control.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, extname } from "node:path";

const ROOTS = ["apps", "packages"];
const EXTS = new Set([".ts", ".tsx", ".css", ".html", ".mdx"]);
const SKIP = new Set(["node_modules", "dist", ".turbo", "coverage"]);
const PATTERN = /\[--[A-Za-z0-9_-]+\]/;

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) yield* walk(full);
    else if (EXTS.has(extname(name))) yield full;
  }
}

const hits = [];
for (const root of ROOTS) {
  try {
    statSync(root);
  } catch {
    continue;
  }
  for (const file of walk(root)) {
    readFileSync(file, "utf8")
      .split("\n")
      .forEach((line, i) => {
        if (PATTERN.test(line)) hits.push(`${file}:${i + 1}: ${line.trim().slice(0, 140)}`);
      });
  }
}

if (hits.length > 0) {
  console.error(`Found ${hits.length} Tailwind v3 css-variable utilities (invalid in v4):`);
  for (const h of hits) console.error("  " + h);
  process.exit(1);
}
console.log("OK: no Tailwind v3 css-variable utilities found.");
