"use client";

import { useRef, useState } from "react";
import { USER_FIELDS } from "@/lib/fields";
import { MAX_IMAGE_BYTES, MAX_IMAGE_LABEL } from "@/lib/limits";
import type { VerificationResponse } from "@/lib/schema";
import { ResultsView } from "@/components/ResultsView";

// Single-label verification: accessible form + side-by-side results.

export function SingleView({ apiKey }: { apiKey: string }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VerificationResponse | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    setPreviewUrl((old) => {
      if (old) URL.revokeObjectURL(old);
      return file ? URL.createObjectURL(file) : null;
    });
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const form = new FormData(e.currentTarget);
    const image = form.get("image");
    if (image instanceof File && image.size > MAX_IMAGE_BYTES) {
      setError(`Image is too large (max ${MAX_IMAGE_LABEL}). Please use a smaller image.`);
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/verify", {
        method: "POST",
        body: form,
        headers: apiKey ? { "x-anthropic-key": apiKey } : undefined,
      });
      const json = await res.json();
      if (!res.ok) setError(json.error ?? "Verification failed.");
      else setResult(json as VerificationResponse);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function reset() {
    setResult(null);
    setError(null);
    formRef.current?.reset();
    setPreviewUrl((old) => {
      if (old) URL.revokeObjectURL(old);
      return null;
    });
  }

  return (
    <div>
      {error && (
        <div
          role="alert"
          className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-base text-red-800"
        >
          {error}
        </div>
      )}

      {!result ? (
        <form ref={formRef} onSubmit={onSubmit} className="space-y-6">
          <div>
            <label htmlFor="image" className="block text-base font-medium">
              Label image
            </label>
            <input
              id="image"
              name="image"
              type="file"
              accept="image/png,image/jpeg,image/gif,image/webp"
              required
              onChange={onFileChange}
              className="mt-2 block w-full rounded-md border border-slate-300 bg-white p-2 text-base file:mr-4 file:rounded-md file:border-0 file:bg-gov-blue file:px-4 file:py-2 file:text-sm file:font-medium file:text-white"
            />
            {previewUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt="Selected label preview"
                className="mt-3 max-h-56 rounded-md border border-slate-200 bg-white"
              />
            )}
          </div>

          <fieldset className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <legend className="mb-1 text-base font-medium">
              Expected values (from the application)
            </legend>
            {USER_FIELDS.map((f) => (
              <div key={f.key}>
                <label htmlFor={f.key} className="block text-base font-medium">
                  {f.label}
                </label>
                <input
                  id={f.key}
                  name={f.key}
                  type="text"
                  className="mt-1.5 block w-full rounded-md border border-slate-300 px-3 py-2.5 text-base focus:border-gov-blue focus:outline-none focus:ring-1 focus:ring-gov-blue"
                />
              </div>
            ))}
          </fieldset>

          <button
            type="submit"
            disabled={loading}
            className="rounded-md bg-gov-blue px-6 py-3 text-base font-semibold text-white hover:bg-gov-blue-dark disabled:opacity-50"
          >
            {loading ? "Verifying…" : "Verify label"}
          </button>
        </form>
      ) : (
        <section aria-live="polite">
          <ResultsView imageUrl={previewUrl} result={result} />
          <button
            type="button"
            onClick={reset}
            className="mt-8 rounded-md border border-slate-300 bg-white px-6 py-3 text-base font-semibold text-slate-900 hover:bg-slate-50"
          >
            Check another label
          </button>
        </section>
      )}
    </div>
  );
}
