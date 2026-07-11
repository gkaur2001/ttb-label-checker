"use client";

import { useEffect, useState } from "react";

// Optional user-supplied Anthropic key (hybrid model — see README → Deployment).
// The shared demo key funds light testing (spend-capped in the Anthropic console);
// if that runs out, a tester can paste their own key to use their own quota. The
// key is kept only in this browser and sent (over HTTPS) solely with the tester's
// own /api/verify requests; it is never stored on the server or written to logs.
//
// The input holds a local draft; nothing is persisted until Save (or removed until
// Clear), so keystrokes don't silently overwrite the active key.

interface Props {
  value: string; // the saved/active key
  onChange: (v: string) => void; // persist on Save, remove on Clear
}

export function ApiKeyField({ value, onChange }: Props) {
  const [draft, setDraft] = useState(value);

  // Reflect external changes (e.g. the first-run prompt saving a key).
  useEffect(() => setDraft(value), [value]);

  const trimmed = draft.trim();
  const isSaved = value !== "" && trimmed === value;

  return (
    <details className="mb-8 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm" open={!!value}>
      <summary className="cursor-pointer font-medium">
        Use your own Anthropic API key <span className="font-normal text-slate-500">(optional)</span>
      </summary>
      <div className="mt-3 space-y-3">
        <p className="text-slate-600">
          Leave blank to use the shared demo quota. If it runs out, paste your own key
          to keep testing — it stays in this browser and is sent only with your own
          verification requests. It is never stored on the server or in logs.
        </p>

        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="password"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="sk-ant-…"
            autoComplete="off"
            spellCheck={false}
            aria-label="Your Anthropic API key (optional)"
            className="flex-1 rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-gov-blue focus:outline-none focus:ring-1 focus:ring-gov-blue"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onChange(trimmed)}
              disabled={!trimmed || isSaved}
              className="rounded-md bg-gov-blue px-4 py-2 text-sm font-semibold text-white hover:bg-gov-blue-dark disabled:opacity-50"
            >
              {isSaved ? "Saved" : "Save"}
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft("");
                onChange("");
              }}
              disabled={!value && !draft}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-50 disabled:opacity-50"
            >
              Clear
            </button>
          </div>
        </div>

        {isSaved && <p className="text-xs font-medium text-green-700">Using your own key.</p>}
      </div>
    </details>
  );
}
