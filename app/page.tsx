"use client";

import { useState } from "react";
import { USER_FIELDS } from "@/lib/fields";
import type { VerificationResponse } from "@/lib/schema";

// Stage 1: dead-simple UI to exercise the end-to-end path (upload -> /api/verify
// -> structured result). The polished side-by-side results view is Stage 3.

export default function Home() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VerificationResponse | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);

    const form = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/verify", { method: "POST", body: form });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Verification failed.");
      } else {
        setResult(json as VerificationResponse);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-semibold">TTB Label Checker</h1>
      <p className="mt-1 text-slate-600">
        Upload a label image and the expected application values.
      </p>

      <form onSubmit={onSubmit} className="mt-8 space-y-5">
        <div>
          <label htmlFor="image" className="block text-sm font-medium">
            Label image
          </label>
          <input
            id="image"
            name="image"
            type="file"
            accept="image/png,image/jpeg,image/gif,image/webp"
            required
            className="mt-1 block w-full text-sm"
          />
        </div>

        {USER_FIELDS.map((f) => (
          <div key={f.key}>
            <label htmlFor={f.key} className="block text-sm font-medium">
              {f.label}
            </label>
            <input
              id={f.key}
              name={f.key}
              type="text"
              className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        ))}

        <button
          type="submit"
          disabled={loading}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {loading ? "Verifying…" : "Verify label"}
        </button>
      </form>

      {error && (
        <div className="mt-6 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {result && (
        <div className="mt-6">
          <p className="text-sm font-medium">
            Overall: <span className="uppercase">{result.overall_status}</span>
          </p>
          <pre className="mt-2 overflow-x-auto rounded-md bg-slate-900 p-4 text-xs text-slate-100">
            {JSON.stringify(result, null, 2)}
          </pre>
        </div>
      )}
    </main>
  );
}
