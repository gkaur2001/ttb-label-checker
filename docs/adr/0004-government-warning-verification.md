# 4. Hybrid government-warning verification

Date: 2026-07-10

## Status

Accepted

## Context

Jenny Park's interview singles out the government warning as the trickiest and
most consequential check: it must be **exact**, word-for-word, with
`GOVERNMENT WARNING:` in all caps and bold. She has rejected labels for using
`Government Warning` in title case. People "try to get creative with the warning
all the time — smaller font, different wording, burying it in tiny text."

This is the least ambiguous rejection criterion in the whole system, which makes
it a poor fit for fuzzy, probabilistic matching. But it has a subtlety: the
warning has three distinct properties to verify, and they are not all the same
kind of check.

- **Exact wording** — the full warning is a fixed statutory string. This is a
  deterministic text comparison.
- **ALL CAPS on `GOVERNMENT WARNING:`** — also determinable from extracted text.
- **Bold** — boldness is a *visual* property. It does not survive OCR into text,
  so no amount of string matching can verify it.

Treating the whole thing as "one rule" or, worse, delegating it entirely to the
model's judgment would either be impossible (bold from text) or too soft (exact
wording deserves a hard, unambiguous check).

## Decision

Verify the government warning with a **hybrid** approach:

1. **Rule-based, in application code:** compare the extracted warning text against
   the canonical statutory string (normalized for whitespace) and assert that
   `GOVERNMENT WARNING:` is present in all caps. A mismatch here is a hard `fail`.
   This check is deterministic and does not rely on model judgment.
2. **Vision-based, via the model:** ask Claude to assess the visual formatting it
   can see but text cannot capture. Per the BAM (27 CFR § 16.21) these are:
   `GOVERNMENT WARNING:` rendered **bold**, the **body not bold**, the statement
   set as a **single continuous paragraph**, and the whole thing **legible** rather
   than buried in tiny print.

The government warning is explicitly **excluded** from the fuzzy-matching path in
[ADR-0005](0005-fuzzy-matching-severity-tiers.md).

## Consequences

- The exact-wording and caps requirements are enforced deterministically, so they
  cannot drift with model temperature or phrasing.
- The bold/legibility judgment is handled where it must be — by the vision model —
  rather than being silently dropped because it isn't representable as text.
- We must maintain the canonical warning string(s) in code. The statutory text can
  vary by beverage type, so this is a small, reviewable lookup rather than a
  hardcoded constant.

## Alternatives considered

- **Fuzzy-match the warning like any other field:** rejected — this is exactly
  the case where a false "close enough" match is a compliance failure.
- **Ask the model to do the whole check:** rejected for the exact-wording and
  caps portions — a deterministic rule is more trustworthy and auditable there.
