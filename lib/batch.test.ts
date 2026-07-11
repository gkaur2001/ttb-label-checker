import { describe, it, expect } from "vitest";
import { basename, matchPairs, parseExpectedValues, runWithConcurrency } from "@/lib/batch";

describe("basename", () => {
  it("strips directory and extension", () => {
    expect(basename("old-tom.png")).toBe("old-tom");
    expect(basename("dir/old-tom.json")).toBe("old-tom");
    expect(basename("no-ext")).toBe("no-ext");
  });
});

describe("matchPairs", () => {
  const f = (name: string) => new File(["x"], name);

  it("pairs image and json by base name", () => {
    const pairs = matchPairs([f("a.png"), f("b.jpg")], [f("a.json"), f("b.json")]);
    expect(pairs.map((p) => p.key)).toEqual(["a", "b"]);
    expect(pairs.every((p) => p.image && p.json)).toBe(true);
  });

  it("surfaces an image with no json and a json with no image", () => {
    const pairs = matchPairs([f("a.png"), f("c.png")], [f("a.json"), f("d.json")]);
    const byKey = Object.fromEntries(pairs.map((p) => [p.key, p]));
    expect(byKey["c"].json).toBeUndefined();
    expect(byKey["d"].image).toBeUndefined();
  });

  it("matches case-insensitively", () => {
    const pairs = matchPairs([f("OLD-TOM.png")], [f("old-tom.json")]);
    expect(pairs).toHaveLength(1);
    expect(pairs[0].image && pairs[0].json).toBeTruthy();
  });

  it("flags duplicate base names instead of silently dropping a file", () => {
    const pairs = matchPairs([f("a.png"), f("a.jpg")], [f("a.json")]);
    expect(pairs).toHaveLength(1);
    expect(pairs[0].duplicate).toBe(true);
  });
});

describe("parseExpectedValues", () => {
  it("extracts known fields, coerces to string, ignores extras", () => {
    const out = parseExpectedValues(
      '{"brand_name":"X","alcohol_content":45,"bottled_by":"Bottled by X Co, KY","extra":"ignore"}',
    );
    expect(out.brand_name).toBe("X");
    expect(out.alcohol_content).toBe("45");
    expect(out.bottled_by).toBe("Bottled by X Co, KY");
    expect("extra" in out).toBe(false);
  });

  it("throws a friendly message on malformed JSON, keeping the raw cause", () => {
    let caught: unknown;
    try {
      parseExpectedValues("{ not json ");
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).toMatch(/valid JSON/i);
    expect((caught as Error).cause).toBeInstanceOf(SyntaxError);
  });

  it("throws on non-object JSON", () => {
    expect(() => parseExpectedValues("[]")).toThrow(/JSON object/i);
  });

  it("throws when none of the recognized fields are present", () => {
    expect(() => parseExpectedValues('{"foo":"bar"}')).toThrow(/expected fields/i);
  });
});

describe("runWithConcurrency", () => {
  it("processes all items and preserves order", async () => {
    const results = await runWithConcurrency([1, 2, 3, 4, 5], 2, async (n) => n * 2);
    expect(results).toEqual([2, 4, 6, 8, 10]);
  });

  it("never exceeds the concurrency limit", async () => {
    let inFlight = 0;
    let max = 0;
    await runWithConcurrency([1, 2, 3, 4, 5, 6], 2, async () => {
      inFlight++;
      max = Math.max(max, inFlight);
      await new Promise((r) => setTimeout(r, 5));
      inFlight--;
    });
    expect(max).toBeLessThanOrEqual(2);
  });

  it("isolates a failing item without rejecting the run", async () => {
    // Worker itself catches; the runner just needs to complete all items.
    const results = await runWithConcurrency([1, 2, 3], 2, async (n) =>
      n === 2 ? "error" : `ok-${n}`,
    );
    expect(results).toEqual(["ok-1", "error", "ok-3"]);
  });
});
