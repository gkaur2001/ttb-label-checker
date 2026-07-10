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
- **Rule-based (application code):** the exact-wording and ALL-CAPS check for the
  government warning. A violation here forces that field to `fail` regardless of
  the model's view.

The model is asked to return this same shape via structured outputs so the merge
is a field-by-field reconciliation, not a parse.

## Batch input file (user → app)

For batch mode, expected values arrive as a structured file mapping each image to
its expected fields. Both CSV and JSON are accepted.

**CSV** — one row per label; header keys match the field table:

```csv
image_filename,brand_name,class_type,alcohol_content,net_contents
old-tom-front.jpg,OLD TOM DISTILLERY,Kentucky Straight Bourbon Whiskey,45% Alc./Vol. (90 Proof),750 mL
stones-throw-front.jpg,Stone's Throw,Straight Rye Whiskey,50% Alc./Vol. (100 Proof),750 mL
```

**JSON** — equivalent shape:

```json
[
  {
    "image_filename": "old-tom-front.jpg",
    "brand_name": "OLD TOM DISTILLERY",
    "class_type": "Kentucky Straight Bourbon Whiskey",
    "alcohol_content": "45% Alc./Vol. (90 Proof)",
    "net_contents": "750 mL"
  }
]
```

Rules:

- `image_filename` must match an uploaded image; unmatched rows/images are
  reported as errors for that item and do not abort the batch
  ([ADR-0009](adr/0009-batch-processing-concurrency.md)).
- `government_warning` is intentionally absent — it is checked against the
  canonical text, not a per-row value.
- Missing optional columns are treated as "no expected value provided" for that
  field rather than an error.

## Batch response (API → frontend)

Each item is processed through the single-label flow; the batch result is the
collection, keyed by image so results can stream in as they complete:

```jsonc
{
  "results": [
    { "image_filename": "old-tom-front.jpg", "result": { /* verification response */ } },
    { "image_filename": "bad-scan.jpg", "error": "Image unreadable — request a clearer photo." }
  ]
}
```

Each entry carries **either** `result` **or** `error`, never both.
