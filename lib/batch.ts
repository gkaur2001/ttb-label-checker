import { USER_FIELDS } from "@/lib/fields";

// Batch input helpers (ADR-0006, ADR-0009). Batch mode pairs one image with one
// JSON file of expected values, matched by base file name, and verifies each
// pair through the existing /api/verify endpoint with bounded concurrency,
// orchestrated client-side. These functions are pure and unit-tested.

/** File name without directory or extension — the key used to pair image ↔ json. */
export function basename(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? name;
  const dot = base.lastIndexOf(".");
  return dot > 0 ? base.slice(0, dot) : base;
}

export interface Pair {
  key: string;
  image?: File;
  json?: File;
}

/** Match images to JSON files by shared base name (old-tom.png ↔ old-tom.json). */
export function matchPairs(images: File[], jsons: File[]): Pair[] {
  const map = new Map<string, Pair>();
  const at = (key: string): Pair => map.get(key) ?? { key };
  for (const image of images) {
    const key = basename(image.name);
    map.set(key, { ...at(key), key, image });
  }
  for (const json of jsons) {
    const key = basename(json.name);
    map.set(key, { ...at(key), key, json });
  }
  return [...map.values()].sort((a, b) => a.key.localeCompare(b.key));
}

/** Extract the known expected-value fields from a JSON string. Throws on invalid JSON/shape. */
export function parseExpectedValues(text: string): Record<string, string> {
  const obj: unknown = JSON.parse(text);
  if (obj === null || typeof obj !== "object" || Array.isArray(obj)) {
    throw new Error("Expected a JSON object of field values.");
  }
  const record = obj as Record<string, unknown>;
  const out: Record<string, string> = {};
  for (const f of USER_FIELDS) {
    const v = record[f.key];
    if (v != null) out[f.key] = String(v);
  }
  return out;
}

/** Run an async worker over items with at most `limit` in flight (ADR-0009). */
export async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
  onResult?: (index: number, result: R) => void,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  async function pump(): Promise<void> {
    while (true) {
      const i = next++;
      if (i >= items.length) return;
      const r = await worker(items[i], i);
      results[i] = r;
      onResult?.(i, r);
    }
  }
  const workers = Math.max(1, Math.min(limit, items.length));
  await Promise.all(Array.from({ length: workers }, () => pump()));
  return results;
}

/** Example expected-values file, shown to the user in batch mode. */
export const EXPECTED_JSON_EXAMPLE = `{
  "brand_name": "OLD TOM DISTILLERY",
  "class_type": "Kentucky Straight Bourbon Whiskey",
  "alcohol_content": "45% Alc./Vol. (90 Proof)",
  "net_contents": "750 mL"
}`;
