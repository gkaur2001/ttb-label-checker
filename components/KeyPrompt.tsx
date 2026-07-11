"use client";

import { useState } from "react";

// First-run choice: bring your own Anthropic key (runs on your quota) or continue
// on the shared demo key (spend-capped). Shown once, then remembered. This is the
// entry point for the hybrid key model; the panel at the top of the page lets a
// user change the key later. See README → Deployment & API key.

interface Props {
  initialValue: string;
  onUseKey: (key: string) => void;
  onSkip: () => void;
}

export function KeyPrompt({ initialValue, onUseKey, onSkip }: Props) {
  const [key, setKey] = useState(initialValue);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="key-prompt-title"
      onKeyDown={(e) => {
        if (e.key === "Escape") onSkip();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
    >
      <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
        <h2 id="key-prompt-title" className="text-lg font-bold text-slate-900">
          Choose how to run this demo
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Label verification uses Claude. Enter your own Anthropic API key to run on
          your own quota, or continue on the shared demo key — which has a limited
          spend cap and may run out.
        </p>

        <label htmlFor="modal-key" className="mt-5 block text-sm font-medium text-slate-900">
          Your Anthropic API key
        </label>
        <input
          id="modal-key"
          type="password"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder="sk-ant-…"
          autoComplete="off"
          spellCheck={false}
          className="mt-1.5 block w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-gov-blue focus:outline-none focus:ring-1 focus:ring-gov-blue"
        />
        <p className="mt-1.5 text-xs text-slate-500">
          Stored only in this browser and sent only with your own requests — never
          saved on the server or in logs.
        </p>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row-reverse">
          <button
            type="button"
            onClick={() => onUseKey(key.trim())}
            disabled={!key.trim()}
            className="rounded-md bg-gov-blue px-5 py-2.5 text-sm font-semibold text-white hover:bg-gov-blue-dark disabled:opacity-50"
          >
            Use my key
          </button>
          <button
            type="button"
            onClick={onSkip}
            className="rounded-md border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-50"
          >
            Continue with limited spend
          </button>
        </div>
      </div>
    </div>
  );
}
