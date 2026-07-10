"use client";

import { useState } from "react";
import { SingleView } from "@/components/SingleView";
import { BatchView } from "@/components/BatchView";

type Mode = "single" | "batch";

export default function Home() {
  const [mode, setMode] = useState<Mode>("single");

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <header className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight">TTB Label Checker</h1>
        <p className="mt-2 text-lg text-slate-600">
          Verify alcohol beverage labels against their application values.
        </p>
      </header>

      <div role="tablist" aria-label="Verification mode" className="mb-8 inline-flex rounded-lg border border-slate-300 bg-white p-1">
        {([
          ["single", "Single label"],
          ["batch", "Batch"],
        ] as const).map(([m, label]) => (
          <button
            key={m}
            role="tab"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={`rounded-md px-4 py-2 text-sm font-semibold transition-colors ${
              mode === m ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === "single" ? <SingleView /> : <BatchView />}
    </main>
  );
}
