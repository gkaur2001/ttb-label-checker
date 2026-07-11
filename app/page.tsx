"use client";

import { useState } from "react";
import { SingleView } from "@/components/SingleView";
import { BatchView } from "@/components/BatchView";

type Mode = "single" | "batch";

export default function Home() {
  const [mode, setMode] = useState<Mode>("batch");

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

      {mode === "single" ? <SingleView /> : <BatchView />}
    </div>
  );
}
