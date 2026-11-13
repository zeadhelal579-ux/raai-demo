import { describe, expect, it } from "vitest";
import en from "./en.json";
import ar from "./ar.json";

type Tree = { [key: string]: Tree | string };

function flattenKeys(tree: Tree, prefix = ""): Set<string> {
  const keys = new Set<string>();
  for (const [key, value] of Object.entries(tree)) {
    const full = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "object" && value !== null) {
      for (const nested of flattenKeys(value as Tree, full)) keys.add(nested);
    } else {
      keys.add(full);
    }
  }
  return keys;
}

describe("i18n key parity", () => {
  it("en.json and ar.json declare exactly the same set of keys", () => {
    const enKeys = flattenKeys(en as Tree);
    const arKeys = flattenKeys(ar as Tree);

    const onlyInEn = [...enKeys].filter((k) => !arKeys.has(k)).sort();
    const onlyInAr = [...arKeys].filter((k) => !enKeys.has(k)).sort();

    expect(
      onlyInEn,
      "keys present in en.json but missing from ar.json",
    ).toEqual([]);
    expect(
      onlyInAr,
      "keys present in ar.json but missing from en.json",
    ).toEqual([]);
  });

  it("no translation value is an empty string", () => {
    for (const [name, tree] of [
      ["en", en],
      ["ar", ar],
    ] as const) {
      const empties = [...flattenKeys(tree as Tree)].filter((key) => {
        const value = key
          .split(".")
          .reduce<unknown>((node, part) => (node as Tree)?.[part], tree);
        return typeof value === "string" && value.trim() === "";
      });
      expect(empties, `empty string values in ${name}.json`).toEqual([]);
    }
  });
});
