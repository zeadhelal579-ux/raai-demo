import { describe, expect, it } from "vitest";
import en from "../../../packages/i18n/src/en.json";
import ar from "../../../packages/i18n/src/ar.json";
import { DISEASE_CLASSES } from "./workspaces/research/diseaseClasses";

/**
 * Every literal `t("namespace.key")` in the app must exist in en.json (and so,
 * through the parity test in @raai/i18n, in ar.json). A missing key renders
 * as its raw key name to the user, which no type check can catch.
 *
 * Sources are read with Vite's `import.meta.glob` (as raw text), so the test
 * needs no Node typings.
 */
const modules = import.meta.glob<string>(
  [
    "./**/*.ts",
    "./**/*.tsx",
    "!./**/*.test.ts",
    "!./**/*.test.tsx",
  ],
  { query: "?raw", import: "default", eager: true },
);

function has(key: string, source: unknown = en): boolean {
  let node: unknown = source;
  for (const part of key.split(".")) {
    if (typeof node !== "object" || node === null || !(part in node))
      return false;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === "string";
}

describe("i18n keys used in the app", () => {
  const missing: string[] = [];
  let scanned = 0;
  for (const [file, text] of Object.entries(modules)) {
    for (const match of text.matchAll(
      /\bt\(\s*"([A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)+)"/g,
    )) {
      scanned++;
      if (!has(match[1])) missing.push(`${file}: ${match[1]}`);
    }
  }

  it("scans a meaningful number of keys", () => {
    expect(Object.keys(modules).length).toBeGreaterThan(50);
    expect(scanned).toBeGreaterThan(300);
  });

  it("finds every literal key in en.json", () => {
    expect(missing).toEqual([]);
  });
});

/**
 * Keys built at run time (`t(`labeling.diseases.${key}`)`) cannot be found by
 * the scan above, so each family is listed here against the values that can
 * actually reach it, in both languages.
 */
describe("i18n key families built at run time", () => {
  const families: Record<string, readonly string[]> = {
    "labeling.diseases": DISEASE_CLASSES.map((d) => d.key),
    "labeling.postures": ["STANDING", "LYING", "WALKING", "UNKNOWN"],
    "labeling.suggested": [],
    "labeling.edited": [],
    "models.stage": ["label", "development", "staging", "production"],
    "analytics.metrics": [
      "avg_weight",
      "avg_confidence",
      "alerts_per_day",
      "anomaly_rate",
    ],
    "systemLogs.levels": ["info", "warning", "error"],
    "admin.devices.tiers": ["Tier1", "Tier2", "Tier3"],
    roles: ["ADMIN", "VET", "RESEARCHER", "FARMER"],
    permissions: [
      "viewDashboard",
      "manageDevices",
      "viewHealth",
      "addVetNotes",
      "runReports",
      "exportData",
      "limited",
      "anonymized",
      "read",
      "yes",
      "no",
    ],
    "audit.actions.user": [
      "create",
      "deactivate",
      "activate",
      "farm_access",
      "password_change",
    ],
    "audit.actions.farm": ["create", "update"],
    "audit.actions.animal": ["note_add"],
    "audit.actions.device": ["register", "rotate_key", "revoke_key"],
    "audit.actions.camera": ["update"],
    "audit.actions.model": ["promote"],
  };

  for (const [family, members] of Object.entries(families)) {
    it(`${family} exists in English and Arabic`, () => {
      const keys = members.length ? members.map((m) => `${family}.${m}`) : [family];
      for (const key of keys) {
        expect(has(key, en), `en: ${key}`).toBe(true);
        expect(has(key, ar), `ar: ${key}`).toBe(true);
      }
    });
  }
});
