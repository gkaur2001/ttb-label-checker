import { describe, it, expect } from "vitest";
import { buildRunSummary, toCsv, type RunItem } from "@/lib/export";
import type { FieldVerdict } from "@/lib/schema";

const field = (f: string, status: FieldVerdict["status"]): FieldVerdict => ({
  field: f as FieldVerdict["field"],
  label: f,
  expected_value: "x",
  extracted_value: "x",
  status,
  note: "",
});

const items: RunItem[] = [
  {
    label: "old-tom",
    durationMs: 9900,
    result: {
      overall_status: "pass",
      fields: [field("brand_name", "pass"), field("class_type", "pass")],
    },
  },
  {
    label: "crimson-peak",
    durationMs: 7900,
    result: {
      overall_status: "fail",
      fields: [field("brand_name", "pass"), field("alcohol_content", "fail")],
    },
  },
  { label: "orphan-img", durationMs: 5, error: "No matching JSON file for this image." },
];

describe("buildRunSummary", () => {
  it("tallies pass/fail/error and rounds durations", () => {
    const s = buildRunSummary(items, 17800.6);
    expect(s.summary).toMatchObject({ total: 3, pass: 1, warning: 0, fail: 1, error: 1, duration_ms: 17801 });
    expect(typeof s.generated_at).toBe("string");
    expect(s.results[0]).toMatchObject({ label: "old-tom", overall_status: "pass" });
    expect(s.results[2]).toMatchObject({ label: "orphan-img", error: /No matching JSON/ });
  });

  it("omits duration when the run total is unknown", () => {
    expect(buildRunSummary([], null).summary.duration_ms).toBeUndefined();
  });
});

describe("toCsv", () => {
  it("emits a header plus one row per label with per-field status columns", () => {
    const csv = toCsv(items);
    const lines = csv.trimEnd().split("\r\n");
    expect(lines[0]).toBe(
      "label,overall_status,duration_s,brand_name,class_type,alcohol_content,net_contents,bottled_by,government_warning,error",
    );
    expect(lines).toHaveLength(4); // header + 3 rows
    // old-tom: brand_name & class_type pass, others blank, no error
    expect(lines[1]).toBe("old-tom,pass,9.9,pass,pass,,,,,");
    // error row: overall_status "error", field columns blank, message in last column
    expect(lines[3]).toContain("orphan-img,error,0.0");
  });

  it("escapes commas and quotes in the error message", () => {
    const csv = toCsv([{ label: "x", error: 'bad, "weird" json' }]);
    expect(csv).toContain('"bad, ""weird"" json"');
  });
});
