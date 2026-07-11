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
  key: string; // display base name (original casing of the first file seen)
  image?: File;
  json?: File;
  duplicate?: boolean; // more than one image or json resolved to this name
}

/** Match images to JSON files by base name, case-insensitively (old-tom.png ↔ Old-Tom.json). */
export function matchPairs(images: File[], jsons: File[]): Pair[] {
  const map = new Map<string, Pair>();
  const keyOf = (name: string) => basename(name).toLowerCase();

  for (const image of images) {
    const k = keyOf(image.name);
    const existing = map.get(k);
    if (!existing) map.set(k, { key: basename(image.name), image });
    else if (existing.image) existing.duplicate = true; // two images share a name
    else existing.image = image;
  }
  for (const json of jsons) {
    const k = keyOf(json.name);
    const existing = map.get(k);
    if (!existing) map.set(k, { key: basename(json.name), json });
    else if (existing.json) existing.duplicate = true; // two json files share a name
    else existing.json = json;
  }
  return [...map.values()].sort((a, b) => a.key.localeCompare(b.key));
}

/** Extract the known expected-value fields from a JSON string. Throws on invalid JSON/shape. */
export function parseExpectedValues(text: string): Record<string, string> {
  let obj: unknown;
  try {
    obj = JSON.parse(text);
  } catch (e) {
    // Friendly message for the agent; the raw parser detail is kept on `cause`
    // for server/console debugging (see BatchView).
    throw new Error("This file isn't valid JSON — check for a missing comma, quote, or bracket.", {
      cause: e,
    });
  }
  if (obj === null || typeof obj !== "object" || Array.isArray(obj)) {
    throw new Error("Expected a JSON object of field values.");
  }
  const record = obj as Record<string, unknown>;
  const out: Record<string, string> = {};
  for (const f of USER_FIELDS) {
    const v = record[f.key];
    if (v != null) out[f.key] = String(v);
  }
  if (Object.keys(out).length === 0) {
    throw new Error(
      `JSON has none of the expected fields (${USER_FIELDS.map((f) => f.key).join(", ")}).`,
    );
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
  "net_contents": "750 mL",
  "bottled_by": "Bottled by Old Tom Distillery, Bardstown, KY"
}`;

/** Blank template offered for download in batch mode (keys derived from the field list). */
export const EXPECTED_JSON_TEMPLATE = JSON.stringify(
  Object.fromEntries(USER_FIELDS.map((f) => [f.key, ""])),
  null,
  2,
);
