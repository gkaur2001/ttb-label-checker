"use client";

// Optional user-supplied Anthropic key (hybrid model — see README → Deployment).
// The shared demo key funds light testing (spend-capped in the Anthropic console);
// if that runs out, a tester can paste their own key to use their own quota. The
// key is kept only in this browser and sent (over HTTPS) solely with the tester's
// own /api/verify requests; it is never stored on the server or written to logs.

interface Props {
  value: string;
  onChange: (v: string) => void;
}

export function ApiKeyField({ value, onChange }: Props) {
  return (
    <details className="mb-8 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm" open={!!value}>
      <summary className="cursor-pointer font-medium">
        Use your own Anthropic API key <span className="font-normal text-slate-500">(optional)</span>
      </summary>
      <div className="mt-3 space-y-2">
        <p className="text-slate-600">
          Leave blank to use the shared demo quota. If it runs out, paste your own key
          to keep testing — it stays in this browser and is sent only with your own
          verification requests. It is never stored on the server or in logs.
        </p>
        <input
          type="password"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="sk-ant-…"
          autoComplete="off"
          spellCheck={false}
          aria-label="Your Anthropic API key (optional)"
          className="block w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-gov-blue focus:outline-none focus:ring-1 focus:ring-gov-blue"
        />
      </div>
    </details>
  );
}
