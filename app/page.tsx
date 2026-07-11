"use client";

import { useEffect, useState } from "react";
import { SingleView } from "@/components/SingleView";
import { BatchView } from "@/components/BatchView";
import { ApiKeyField } from "@/components/ApiKeyField";
import { KeyPrompt } from "@/components/KeyPrompt";

type Mode = "single" | "batch";

const KEY_STORAGE = "ttb-anthropic-key";
const PROMPT_SEEN = "ttb-key-prompt-seen";

export default function Home() {
  const [mode, setMode] = useState<Mode>("batch");
  const [apiKey, setApiKey] = useState("");
  const [showPrompt, setShowPrompt] = useState(false);

  // Persist the optional key in this browser only (never sent anywhere but the
  // user's own /api/verify requests). Offer the first-run key choice once.
  useEffect(() => {
    const saved = localStorage.getItem(KEY_STORAGE);
    if (saved) setApiKey(saved);
    if (!localStorage.getItem(PROMPT_SEEN)) setShowPrompt(true);
  }, []);

  function updateKey(v: string) {
    setApiKey(v);
    if (v) localStorage.setItem(KEY_STORAGE, v);
    else localStorage.removeItem(KEY_STORAGE);
  }

  function dismissPrompt() {
    setShowPrompt(false);
    localStorage.setItem(PROMPT_SEEN, "1");
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div
        role="tablist"
        aria-label="Verification mode"
        className="mb-8 inline-flex rounded-lg border border-slate-300 bg-white p-1"
      >
        {(
          [
            ["batch", "Batch"],
            ["single", "Single label"],
          ] as const
        ).map(([m, label]) => (
          <button
            key={m}
            role="tab"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={`rounded-md px-4 py-2 text-sm font-semibold transition-colors ${
              mode === m ? "bg-navy text-white" : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <ApiKeyField value={apiKey} onChange={updateKey} />

      {mode === "single" ? <SingleView apiKey={apiKey} /> : <BatchView apiKey={apiKey} />}

      {showPrompt && (
        <KeyPrompt
          initialValue={apiKey}
          onUseKey={(k) => {
            updateKey(k);
            dismissPrompt();
          }}
          onSkip={dismissPrompt}
        />
      )}
    </div>
  );
}
