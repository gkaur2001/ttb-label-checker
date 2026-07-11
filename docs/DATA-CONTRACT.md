# Data Contract

The interfaces that sit between the frontend, the API route, and the model's
structured output. Defining these before implementation keeps the three consumers
in agreement. Reasoning: [ADR-0006](adr/0006-application-form-input.md) (batch
input), [ADR-0010](adr/0010-guaranteed-valid-json.md) (verdict schema).

## Fields in scope

The prototype verifies the common TTB label elements. The government warning is
handled specially (see below); the rest are ordinary compared fields.

| Field key | Label | Source of expected value |
|-----------|-------|--------------------------|
| `brand_name` | Brand Name | application form / batch file |
| `class_type` | Class / Type | application form / batch file |
| `alcohol_content` | Alcohol Content | application form / batch file |
| `net_contents` | Net Contents | application form / batch file |
| `bottled_by` | Name & Address (Bottled By) | application form / batch file |
| `government_warning` | Government Health Warning | canonical statutory text (not user-supplied) |

The government warning is **not** a per-row expected value — its expected text is
the fixed statutory string maintained in code
([ADR-0004](adr/0004-government-warning-verification.md)). The form/batch file
only supplies the variable fields above.

## Verification response (API → frontend)

The `/api/verify` route returns one result object per label. This is the contract
the results view renders.

```jsonc
{
  "overall_status": "fail",        // worst of all field statuses (see rollup below)
  "fields": [
    {
      "field": "brand_name",       // stable key from the table above
      "label": "Brand Name",       // human-readable name
      "expected_value": "Stone's Throw",
      "extracted_value": "STONE'S THROW",
      "status": "warning",         // "pass" | "warning" | "fail"
      "note": "Case differs only; same brand."
    },
    {
      "field": "alcohol_content",
      "label": "Alcohol Content",
      "expected_value": "45% Alc./Vol.",
      "extracted_value": "40% Alc./Vol.",
      "status": "fail",
      "note": "ABV mismatch: expected 45%, found 40%."
    },
    {
      "field": "government_warning",
      "label": "Government Health Warning",
      "expected_value": "GOVERNMENT WARNING: (1) According to the Surgeon General…",
      "extracted_value": "Government Warning: (1) According to the Surgeon General…",
      "status": "fail",
      "note": "\"GOVERNMENT WARNING:\" must be all caps; found title case."
    }
  ]
}
```

### Field verdict shape

| Property | Type | Notes |
|----------|------|-------|
| `field` | string | Stable key (see fields table). |
| `label` | string | Human-readable field name. |
| `expected_value` | string | What the form/batch file (or canonical text) says. |
| `extracted_value` | string \| null | What the model read from the label; `null` if absent/unreadable. |
| `status` | `"pass"` \| `"warning"` \| `"fail"` | Severity tier ([ADR-0005](adr/0005-fuzzy-matching-severity-tiers.md)). |
| `note` | string | Short human explanation of the verdict. |

### Status semantics

- **`pass`** — values match after normalizing case/punctuation.
- **`warning`** — cosmetic difference only (case, punctuation, spacing).
- **`fail`** — substantive mismatch, missing required field, or a
  government-warning rule violation (exact wording / caps).

`overall_status` is the **worst** field status: `fail` if any field fails, else
`warning` if any warns, else `pass`.

### Provenance (where each verdict comes from)

The API route merges two sources before returning ([ADR-0002](adr/0002-single-structured-claude-call.md),
[ADR-0004](adr/0004-government-warning-verification.md)):

- **Model (single structured call):** all `extracted_value`s, and the
  `status`/`note` for every field *except* the exact-text and caps portions of the
  government warning. For the warning, the model contributes the bold/legibility
  assessment.
- **Rule-based (application code):** two deterministic overrides. (1) The
  exact-wording and ALL-CAPS check for the government warning — a violation forces
  that field to `fail` regardless of the model's view ([ADR-0004](adr/0004-government-warning-verification.md)).
  (2) For the simple fields, a label value that differs from the expected value
  only in letter case or whitespace is forced to `pass`, removing model
  non-determinism on all-caps labels ([ADR-0005](adr/0005-fuzzy-matching-severity-tiers.md)).
  Punctuation/units are left to the model (so `45%` vs `45` can still fail).

The model is asked to return this same shape via structured outputs so the merge
is a field-by-field reconciliation, not a parse.

## Batch input (user → app)

For batch mode, upload **one image and one JSON file per label**. Each image is
paired with the JSON file that shares its base name — e.g. `old-tom.png` pairs
with `old-tom.json`. Directories and extensions are ignored when matching.

Each JSON file holds the application values (the government warning is
verified against canonical text, not supplied per label):

```json
{
  "brand_name": "OLD TOM DISTILLERY",
  "class_type": "Kentucky Straight Bourbon Whiskey",
  "alcohol_content": "45% Alc./Vol. (90 Proof)",
  "net_contents": "750 mL",
  "bottled_by": "Bottled by Old Tom Distillery, Bardstown, KY"
}
```

Rules:

- Matching is by base file name. An image with no matching JSON (or a JSON with
  no matching image) is reported as an error on that row and does not abort the
  batch ([ADR-0009](adr/0009-batch-processing-concurrency.md)).
- Unknown keys are ignored; missing keys are treated as "no expected value" for
  that field, not an error. `government_warning` is intentionally not accepted
  here — it is checked against the canonical text.
- Values are coerced to strings.

## Batch processing (client-orchestrated)

Batch mode does **not** use a separate endpoint. The browser matches the pairs,
reads each JSON, and calls `POST /api/verify` once per label with bounded
concurrency (default 6 in flight), streaming each result into the UI as it
completes. Each label returns the same single-label `VerificationResponse` above;
a per-item failure (bad JSON, unmatched file, upstream error) surfaces on that
row only. See [ADR-0009](adr/0009-batch-processing-concurrency.md).
