import { FIELD_KEYS, type FieldVerdict, type Status, type VerificationResponse } from "@/lib/schema";

// Downloadable batch-run summaries. Pure builders (no DOM) so they're unit-tested;
// BatchView wraps the output in a Blob download. See docs/LIMITATIONS.md (#7).
//
// Two formats serve two audiences: JSON mirrors the API data contract with full
// field-level fidelity (re-importable / machine hand-off), while the flat CSV is
// one row per label for spreadsheet review.

/** One finished batch row, reduced to a plain (React-free) shape. */
export interface RunItem {
  label: string;
  durationMs?: number;
  result?: VerificationResponse; // present on success
  error?: string; // present on failure
}

export interface RunResultOk {
  label: string;
  overall_status: Status;
  duration_ms?: number;
  fields: FieldVerdict[];
}
export interface RunResultError {
  label: string;
  duration_ms?: number;
  error: string;
}

export interface RunSummary {
  generated_at: string;
  summary: {
    total: number;
    pass: number;
    warning: number;
    fail: number;
    error: number;
    duration_ms?: number;
  };
  results: Array<RunResultOk | RunResultError>;
}

function ms(n: number | undefined): number | undefined {
  return n == null ? undefined : Math.round(n);
}

/** Build the JSON summary object for a finished run. */
export function buildRunSummary(items: RunItem[], totalMs: number | null): RunSummary {
  let pass = 0;
  let warning = 0;
  let fail = 0;
  let error = 0;

  const results = items.map((it): RunResultOk | RunResultError => {
    if (it.result) {
      const s = it.result.overall_status;
      if (s === "pass") pass++;
      else if (s === "warning") warning++;
      else fail++;
      return {
        label: it.label,
        overall_status: s,
        duration_ms: ms(it.durationMs),
        fields: it.result.fields,
      };
    }
    error++;
    return { label: it.label, duration_ms: ms(it.durationMs), error: it.error ?? "Unknown error" };
  });

  return {
    generated_at: new Date().toISOString(),
    summary: {
      total: items.length,
      pass,
      warning,
      fail,
      error,
      duration_ms: totalMs == null ? undefined : Math.round(totalMs),
    },
    results,
  };
}

function csvCell(v: string): string {
  return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

/** Flat, one-row-per-label CSV. Each field column holds that field's status. */
export function toCsv(items: RunItem[]): string {
  const header = ["label", "overall_status", "duration_s", ...FIELD_KEYS, "error"];
  const lines = items.map((it) => {
    const byField: Record<string, string> = {};
    if (it.result) for (const f of it.result.fields) byField[f.field] = f.status;
    const cells = [
      it.label,
      it.result ? it.result.overall_status : "error",
      it.durationMs == null ? "" : (it.durationMs / 1000).toFixed(1),
      ...FIELD_KEYS.map((k) => byField[k] ?? ""),
      it.error ?? "",
    ];
    return cells.map(csvCell).join(",");
  });
  return [header.join(","), ...lines].join("\r\n") + "\r\n";
}
