import type { Status } from "@/lib/schema";

// Shared status visuals — used by the single-label results view and batch rows.
// Status is always conveyed by color AND icon AND word (never color alone).

export const STATUS_UI: Record<
  Status,
  { word: string; symbol: string; card: string; badge: string }
> = {
  pass: {
    word: "Pass",
    symbol: "✓",
    card: "border-green-300 bg-green-50",
    badge: "bg-green-100 text-green-900",
  },
  warning: {
    word: "Warning",
    symbol: "!",
    card: "border-amber-400 bg-amber-50",
    badge: "bg-amber-100 text-amber-950",
  },
  fail: {
    word: "Fail",
    symbol: "✕",
    card: "border-red-400 bg-red-50",
    badge: "bg-red-100 text-red-900",
  },
};

export const OVERALL_UI: Record<Status, { title: string; banner: string; symbol: string }> = {
  pass: { title: "All checks passed", banner: "bg-green-700", symbol: "✓" },
  warning: { title: "Passed with warnings", banner: "bg-amber-600", symbol: "!" },
  fail: { title: "Issues found — review required", banner: "bg-red-700", symbol: "✕" },
};

export function StatusBadge({ status }: { status: Status }) {
  const ui = STATUS_UI[status];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${ui.badge}`}
    >
      <span aria-hidden="true" className="text-base leading-none">
        {ui.symbol}
      </span>
      {ui.word}
    </span>
  );
}
