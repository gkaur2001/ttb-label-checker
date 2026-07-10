import type { FieldVerdict, VerificationResponse } from "@/lib/schema";
import { OVERALL_UI, STATUS_UI, StatusBadge } from "@/components/status";

// Side-by-side results: label image on the left, field-by-field verdicts on the
// right. See docs/adr/0005-fuzzy-matching-severity-tiers.md.

function FieldResult({ field }: { field: FieldVerdict }) {
  const ui = STATUS_UI[field.status];
  return (
    <div className={`rounded-lg border p-4 ${ui.card}`}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-lg font-semibold text-slate-900">{field.label}</h3>
        <StatusBadge status={field.status} />
      </div>

      {field.status === "pass" ? (
        <p className="mt-2 text-sm text-slate-700">
          <span className="font-medium text-slate-500">Found on label: </span>
          <span className="break-words">{field.extracted_value ?? "—"}</span>
        </p>
      ) : (
        <dl className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="font-medium text-slate-500">Expected</dt>
            <dd className="mt-0.5 break-words text-slate-900">{field.expected_value || "—"}</dd>
          </div>
          <div>
            <dt className="font-medium text-slate-500">Found on label</dt>
            <dd className="mt-0.5 break-words text-slate-900">{field.extracted_value ?? "—"}</dd>
          </div>
        </dl>
      )}

      {field.note ? <p className="mt-3 text-sm text-slate-600">{field.note}</p> : null}
    </div>
  );
}

export function ResultsView({
  imageUrl,
  result,
}: {
  imageUrl: string | null;
  result: VerificationResponse;
}) {
  const overall = OVERALL_UI[result.overall_status];

  return (
    <div>
      <div
        role="status"
        className={`flex items-center gap-3 rounded-lg px-4 py-3 text-lg font-semibold text-white ${overall.banner}`}
      >
        <span aria-hidden="true" className="text-xl leading-none">
          {overall.symbol}
        </span>
        {overall.title}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div>
          <h2 className="text-sm font-medium text-slate-500">Label</h2>
          {imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageUrl}
              alt="Uploaded alcohol label"
              className="mt-2 w-full rounded-lg border border-slate-200 bg-white"
            />
          ) : (
            <div className="mt-2 rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-400">
              No image preview
            </div>
          )}
        </div>

        <div>
          <h2 className="text-sm font-medium text-slate-500">Field checks</h2>
          <div className="mt-2 space-y-3">
            {result.fields.map((f) => (
              <FieldResult key={f.field} field={f} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
