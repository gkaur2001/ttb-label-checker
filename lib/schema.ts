// Zod v4 subpath — matches what the Anthropic SDK's zodOutputFormat() expects.
import * as z from "zod/v4";

// The verification data contract. See docs/DATA-CONTRACT.md.
//
// The MODEL returns `fields[]` (extracted values + per-field verdicts). The API
// route computes `overall_status` (the rollup) and — from Stage 2 — overrides the
// government-warning verdict with the deterministic rule-based check before
// returning `VerificationResponse` to the frontend.

export const STATUSES = ["pass", "warning", "fail"] as const;
export type Status = (typeof STATUSES)[number];

export const FIELD_KEYS = [
  "brand_name",
  "class_type",
  "alcohol_content",
  "net_contents",
  "government_warning",
] as const;

export const FieldVerdictSchema = z.object({
  field: z.enum(FIELD_KEYS),
  label: z.string(),
  expected_value: z.string(),
  extracted_value: z.string().nullable(),
  status: z.enum(STATUSES),
  note: z.string(),
});
export type FieldVerdict = z.infer<typeof FieldVerdictSchema>;

/** What the model is constrained to return (structured output). */
export const ModelOutputSchema = z.object({
  fields: z.array(FieldVerdictSchema),
});
export type ModelOutput = z.infer<typeof ModelOutputSchema>;

/** What the API route returns to the frontend. */
export interface VerificationResponse {
  overall_status: Status;
  fields: FieldVerdict[];
}

/** overall_status = the worst field status (fail > warning > pass). */
export function rollup(fields: FieldVerdict[]): Status {
  if (fields.some((f) => f.status === "fail")) return "fail";
  if (fields.some((f) => f.status === "warning")) return "warning";
  return "pass";
}
