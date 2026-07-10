# 2. Single structured Claude call for extraction and verification

Date: 2026-07-10

## Status

Accepted

## Context

The core job of the app is to compare what appears on a label image against the
values in an application form and flag mismatches. A naive implementation would
make two model calls: one to OCR/extract the label fields, then a second to
compare the extracted values against the form.

Sarah Chen's interview sets a hard constraint: **"If we can't get results back in
about 5 seconds, nobody's going to use it."** The previous scanning vendor was
abandoned precisely because it took 30–40 seconds per label. Every avoidable
network round-trip to the model is latency and cost we cannot afford.

Claude's vision capability makes OCR nearly free as a step — the difficulty is in
the verification and presentation, not the reading. There is no reason to split
extraction and comparison across two calls.

## Decision

Send the label image **and** the application form data together in a single
prompt. Ask Claude to, in one response, extract each required field from the label,
compare it against the corresponding form value, and return a structured verdict
per field (`status: pass | warning | fail`, plus the extracted value, expected
value, and a short note).

The structured-output mechanism that guarantees this response is parseable is
covered separately in [ADR-0010](0010-guaranteed-valid-json.md).

## Consequences

- One round-trip per label instead of two — roughly halves latency and cost,
  which is the primary lever for meeting the 5-second SLA.
- The model has both the label and the expected values in context at once, so it
  can produce comparison reasoning directly rather than us re-joining two
  separate outputs.
- The prompt is doing more work in one shot, so prompt design and the output
  schema must be precise. This is mitigated by structured outputs (ADR-0010).
- Rule-based checks that must not be delegated to the model (see
  [ADR-0004](0004-government-warning-verification.md)) run in application code
  around this call, not inside it.

## Alternatives considered

- **Two calls (extract, then verify):** rejected — doubles round-trips against a
  5-second budget for no accuracy benefit.
