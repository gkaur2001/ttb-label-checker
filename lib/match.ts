// Deterministic comparison helper for the simple (non-warning) fields.
//
// The status tiers (pass/warning/fail) are model-judged, but one case is
// objectively decidable in code: when the label value and the expected value are
// identical apart from letter case and whitespace. Pinning that to `pass` removes
// the model non-determinism reported on all-caps labels. See ADR-0005.
//
// It deliberately normalizes ONLY case and whitespace — NOT punctuation. Folding
// punctuation would make "45%" and "45" compare equal, which is a real
// missing-unit difference the model must be free to flag. Anything beyond
// case/whitespace stays with the model's judgment.

function normalizeCaseSpace(s: string): string {
  return s.replace(/\s+/g, " ").trim().toLowerCase();
}

/**
 * True when `expected` and `extracted` differ only by letter case and/or
 * whitespace (and both are non-empty). Used to force a deterministic `pass`.
 */
export function caseInsensitiveMatch(expected: string, extracted: string): boolean {
  const a = normalizeCaseSpace(expected);
  const b = normalizeCaseSpace(extracted);
  return a.length > 0 && a === b;
}
