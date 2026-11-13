#!/usr/bin/env node
// Usage: node scripts/verify-css-build.mjs apps/web/dist/assets
// Verifies the production CSS bundle is healthy:
//  1. The scan canary that lives only in packages/ui is present, proving the
//     shared package is scanned by Tailwind (@source directive works).
//  2. No declaration uses a bare custom property name as a value
//     (for example color: --color-primary;), which is invalid CSS.
//  3. Core token utilities exist.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2];
if (!dir) {
  console.error("Usage: node scripts/verify-css-build.mjs <dist-assets-dir>");
  process.exit(2);
}
const css = readdirSync(dir)
  .filter((f) => f.endsWith(".css"))
  .map((f) => readFileSync(join(dir, f), "utf8"))
  .join("\n");
if (!css) {
  console.error("No CSS files found in " + dir);
  process.exit(2);
}

const failures = [];

// 1. Canary declared in packages/ui/src/scanCanary.ts as "outline-offset-[7px]".
if (!/outline-offset-\\\[7px\\\]/.test(css)) {
  failures.push("Scan canary missing: Tailwind is not scanning packages/ui (add @source).");
}

// 2. Bare custom property used as a value.
const bare = css.match(/:\s*--[A-Za-z0-9-]+\s*[;}]/g);
if (bare) failures.push(`Invalid bare custom-property values: ${[...new Set(bare)].slice(0, 5).join(" | ")}`);

// 3. Core utilities.
for (const cls of ["bg-canvas", "bg-surface", "text-fg", "border-line", "bg-primary", "rounded-card"]) {
  if (!css.includes("." + cls)) failures.push(`Missing utility .${cls}`);
}

if (failures.length) {
  console.error("CSS build verification FAILED:\n - " + failures.join("\n - "));
  process.exit(1);
}
console.log("OK: CSS build verification passed.");
