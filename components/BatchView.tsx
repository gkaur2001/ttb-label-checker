"use client";

import { useRef, useState } from "react";
import {
  EXPECTED_JSON_EXAMPLE,
  EXPECTED_JSON_TEMPLATE,
  matchPairs,
  parseExpectedValues,
  runWithConcurrency,
  type Pair,
} from "@/lib/batch";
import { MAX_BATCH_FILES, MAX_IMAGE_BYTES, MAX_IMAGE_LABEL } from "@/lib/limits";
import { buildRunSummary, toCsv, type RunItem } from "@/lib/export";
import type { VerificationResponse } from "@/lib/schema";
import { ResultsView } from "@/components/ResultsView";
import { StatusBadge } from "@/components/status";

// Batch mode: upload N images + N JSON files (matched by name), verify each pair
// through /api/verify with bounded concurrency, streaming results in as they
// complete. See docs/adr/0009-batch-processing-concurrency.md.

const CONCURRENCY = 6;

type RowState =
  | { kind: "pending" }
  | { kind: "running" }
  | { kind: "result"; data: VerificationResponse }
  | { kind: "error"; message: string };

interface Row {
  key: string;
  pair: Pair;
  imageUrl?: string;
  state: RowState;
  durationMs?: number;
}

async function verifyPair(pair: Pair, apiKey: string): Promise<RowState> {
  if (pair.duplicate) {
    return {
      kind: "error",
      message: `More than one file matches the name "${pair.key}". Rename so each label is unique.`,
    };
  }
  if (!pair.image) return { kind: "error", message: "No matching image for this JSON file." };
  if (!pair.json) return { kind: "error", message: "No matching JSON file for this image." };
  if (pair.image.size > MAX_IMAGE_BYTES) {
    return { kind: "error", message: `Image is too large (max ${MAX_IMAGE_LABEL}).` };
  }

  let expected: Record<string, string>;
  try {
    expected = parseExpectedValues(await pair.json.text());
  } catch (e) {
    // Keep the raw parser detail (Error.cause) in the console for debugging;
    // show only the friendly message on the row.
    if (e instanceof Error && e.cause) console.warn(`[batch] ${pair.key}.json:`, e.cause);
    return { kind: "error", message: e instanceof Error ? e.message : "Invalid JSON." };
  }

  const fd = new FormData();
  fd.set("image", pair.image);
  for (const [k, v] of Object.entries(expected)) fd.set(k, v);

  try {
    const res = await fetch("/api/verify", {
      method: "POST",
      body: fd,
      headers: apiKey ? { "x-anthropic-key": apiKey } : undefined,
    });
    const json = await res.json();
    if (!res.ok) return { kind: "error", message: json.error ?? "Verification failed." };
    return { kind: "result", data: json as VerificationResponse };
  } catch {
    return { kind: "error", message: "Network error." };
  }
}

function summarize(rows: Row[]) {
  let pass = 0;
  let warning = 0;
  let fail = 0;
  let error = 0;
  for (const r of rows) {
    if (r.state.kind === "result") {
      const s = r.state.data.overall_status;
      if (s === "pass") pass++;
      else if (s === "warning") warning++;
      else fail++;
    } else if (r.state.kind === "error") {
      error++;
    }
  }
  return { pass, warning, fail, error };
}

function fieldCounts(r: VerificationResponse) {
  let pass = 0;
  let warning = 0;
  let fail = 0;
  for (const f of r.fields) {
    if (f.status === "pass") pass++;
    else if (f.status === "warning") warning++;
    else fail++;
  }
  return { pass, warning, fail, total: r.fields.length };
}

function fmtDuration(ms: number): string {
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${Math.round(ms)}ms`;
}

function downloadTemplate() {
  const blob = new Blob([EXPECTED_JSON_TEMPLATE + "\n"], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "label-template.json";
  a.click();
  URL.revokeObjectURL(url);
}

export function BatchView({ apiKey }: { apiKey: string }) {
  const [images, setImages] = useState<File[]>([]);
  const [jsons, setJsons] = useState<File[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [running, setRunning] = useState(false);
  const [totalMs, setTotalMs] = useState<number | null>(null);
  const urlsRef = useRef<string[]>([]);
  const formRef = useRef<HTMLFormElement>(null);

  function revokeUrls() {
    urlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    urlsRef.current = [];
  }

  function clearAll() {
    revokeUrls();
    setImages([]);
    setJsons([]);
    setRows([]);
    setTotalMs(null);
    formRef.current?.reset();
  }

  function downloadRun(format: "json" | "csv") {
    const items: RunItem[] = rows
      .filter((r) => r.state.kind === "result" || r.state.kind === "error")
      .map((r) => ({
        label: r.key,
        durationMs: r.durationMs,
        result: r.state.kind === "result" ? r.state.data : undefined,
        error: r.state.kind === "error" ? r.state.message : undefined,
      }));
    const content =
      format === "json"
        ? JSON.stringify(buildRunSummary(items, totalMs), null, 2) + "\n"
        : toCsv(items);
    const blob = new Blob([content], {
      type: format === "json" ? "application/json" : "text/csv",
    });
    const stamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, "-");
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `label-check-results-${stamp}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function onRun(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    revokeUrls();
    setTotalMs(null);

    const pairs = matchPairs(images, jsons);
    const initial: Row[] = pairs.map((pair) => {
      let imageUrl: string | undefined;
      if (pair.image) {
        imageUrl = URL.createObjectURL(pair.image);
        urlsRef.current.push(imageUrl);
      }
      return { key: pair.key, pair, imageUrl, state: { kind: "pending" } };
    });
    setRows(initial);
    setRunning(true);
    const runStart = performance.now();

    await runWithConcurrency(
      initial,
      CONCURRENCY,
      async (row, i) => {
        const start = performance.now();
        setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, state: { kind: "running" } } : r)));
        const state = await verifyPair(row.pair, apiKey);
        return { state, durationMs: performance.now() - start };
      },
      (i, { state, durationMs }) =>
        setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, state, durationMs } : r))),
    );

    setTotalMs(performance.now() - runStart);
    setRunning(false);
  }

  const done = rows.filter((r) => r.state.kind === "result" || r.state.kind === "error").length;
  const counts = summarize(rows);
  const tooMany = images.length > MAX_BATCH_FILES || jsons.length > MAX_BATCH_FILES;
  const canRun = !running && images.length > 0 && jsons.length > 0 && !tooMany;

  return (
    <div>
      <form ref={formRef} onSubmit={onRun} className="space-y-6">
        <details className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
          <summary className="cursor-pointer font-medium">Expected file format</summary>
          <div className="mt-3 space-y-2 text-slate-700">
            <p>
              Upload one image and one JSON file per label. They are matched by file name — e.g.{" "}
              <code className="rounded bg-white px-1">old-tom.png</code> pairs with{" "}
              <code className="rounded bg-white px-1">old-tom.json</code>.
            </p>
            <p>Each JSON file holds the application values (the government warning is checked automatically):</p>
            <pre className="overflow-x-auto rounded-md bg-slate-900 p-3 text-xs text-slate-100">
              {EXPECTED_JSON_EXAMPLE}
            </pre>
            <button
              type="button"
              onClick={downloadTemplate}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 hover:bg-slate-50"
            >
              Download JSON template
            </button>
          </div>
        </details>

        <p className="text-sm text-slate-500">
          Labels are processed several at a time — about 100 images takes ~3–4 minutes. You can
          upload up to {MAX_BATCH_FILES} files per batch. Keep this tab open while the batch runs.
        </p>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="images" className="block text-base font-medium">
              Label images
            </label>
            <input
              id="images"
              type="file"
              multiple
              accept="image/png,image/jpeg,image/gif,image/webp"
              onChange={(e) => setImages(Array.from(e.target.files ?? []))}
              className="mt-2 block w-full rounded-md border border-slate-300 bg-white p-2 text-sm file:mr-4 file:rounded-md file:border-0 file:bg-gov-blue file:px-4 file:py-2 file:text-sm file:font-medium file:text-white"
            />
            <p className="mt-1 text-sm text-slate-500">{images.length} image(s) selected</p>
          </div>
          <div>
            <label htmlFor="jsons" className="block text-base font-medium">
              Expected-value JSON files
            </label>
            <input
              id="jsons"
              type="file"
              multiple
              accept="application/json,.json"
              onChange={(e) => setJsons(Array.from(e.target.files ?? []))}
              className="mt-2 block w-full rounded-md border border-slate-300 bg-white p-2 text-sm file:mr-4 file:rounded-md file:border-0 file:bg-gov-blue file:px-4 file:py-2 file:text-sm file:font-medium file:text-white"
            />
            <p className="mt-1 text-sm text-slate-500">{jsons.length} file(s) selected</p>
          </div>
        </div>

        {tooMany && (
          <p role="alert" className="text-sm font-medium text-red-700">
            Batches are limited to {MAX_BATCH_FILES} files at a time. Please split this into smaller
            batches.
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={!canRun}
            className="rounded-md bg-gov-blue px-6 py-3 text-base font-semibold text-white hover:bg-gov-blue-dark disabled:opacity-50"
          >
            {running ? `Verifying… (${done}/${rows.length})` : "Verify batch"}
          </button>
          {(images.length > 0 || jsons.length > 0 || rows.length > 0) && (
            <button
              type="button"
              onClick={clearAll}
              disabled={running}
              className="rounded-md border border-slate-300 bg-white px-6 py-3 text-base font-semibold text-slate-900 hover:bg-slate-50 disabled:opacity-50"
            >
              Clear all
            </button>
          )}
        </div>
      </form>

      {rows.length > 0 && (
        <div className="mt-8">
          <div className="flex flex-wrap items-center gap-3 text-sm" aria-live="polite">
            <span className="font-medium">
              {done}/{rows.length} processed
            </span>
            <span className="rounded-full bg-green-100 px-3 py-1 font-semibold text-green-900">
              ✓ {counts.pass} pass
            </span>
            <span className="rounded-full bg-amber-100 px-3 py-1 font-semibold text-amber-950">
              ! {counts.warning} warning
            </span>
            <span className="rounded-full bg-red-100 px-3 py-1 font-semibold text-red-900">
              ✕ {counts.fail} fail
            </span>
            {counts.error > 0 && (
              <span className="rounded-full bg-slate-200 px-3 py-1 font-semibold text-slate-700">
                ⚠ {counts.error} error
              </span>
            )}
            {!running && totalMs != null && (
              <span className="text-slate-500">completed in {fmtDuration(totalMs)}</span>
            )}
            {!running && totalMs != null && (
              <div className="ml-auto flex gap-2">
                <button
                  type="button"
                  onClick={() => downloadRun("json")}
                  className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 hover:bg-slate-50"
                >
                  Download JSON
                </button>
                <button
                  type="button"
                  onClick={() => downloadRun("csv")}
                  className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 hover:bg-slate-50"
                >
                  Download CSV
                </button>
              </div>
            )}
          </div>

          <ul className="mt-4 space-y-3">
            {rows.map((row) => {
              const fc = row.state.kind === "result" ? fieldCounts(row.state.data) : null;
              return (
                <li key={row.key} className="rounded-lg border border-slate-200 bg-white">
                  <div className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <div className="truncate font-medium text-slate-900">{row.key}</div>
                      {fc && (
                        <div className="mt-0.5 text-xs text-slate-500">
                          {fc.pass}/{fc.total} fields matched
                          {fc.warning > 0 && ` · ${fc.warning} warning`}
                          {fc.fail > 0 && ` · ${fc.fail} failed`}
                          {row.durationMs != null && ` · ${fmtDuration(row.durationMs)}`}
                        </div>
                      )}
                      {row.state.kind === "error" && row.durationMs != null && (
                        <div className="mt-0.5 text-xs text-slate-500">{fmtDuration(row.durationMs)}</div>
                      )}
                    </div>

                    <div className="shrink-0">
                      {row.state.kind === "pending" && <span className="text-sm text-slate-400">Pending…</span>}
                      {row.state.kind === "running" && <span className="text-sm text-slate-500">Verifying…</span>}
                      {row.state.kind === "result" && <StatusBadge status={row.state.data.overall_status} />}
                      {row.state.kind === "error" && (
                        <span className="rounded-full bg-red-100 px-3 py-1 text-sm font-semibold text-red-900">
                          Error
                        </span>
                      )}
                    </div>
                  </div>

                  {row.state.kind === "error" && (
                    <p className="border-t border-slate-100 px-4 py-2 text-sm text-red-700">
                      {row.state.message}
                    </p>
                  )}

                  {row.state.kind === "result" && (
                    <details className="border-t border-slate-100 px-4 py-3">
                      <summary className="cursor-pointer text-sm font-medium text-slate-600">Details</summary>
                      <div className="mt-4">
                        <ResultsView imageUrl={row.imageUrl ?? null} result={row.state.data} />
                      </div>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
