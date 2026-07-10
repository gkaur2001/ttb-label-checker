// The mandatory TTB government health warning, verbatim (27 CFR § 16.21).
// The exact-wording and ALL-CAPS check for "GOVERNMENT WARNING:" is enforced
// deterministically in code (added in Stage 2); the model additionally assesses
// bold/legibility. See docs/adr/0004-government-warning-verification.md.

export const CANONICAL_WARNING =
  "GOVERNMENT WARNING: (1) According to the Surgeon General, women should not " +
  "drink alcoholic beverages during pregnancy because of the risk of birth defects. " +
  "(2) Consumption of alcoholic beverages impairs your ability to drive a car or " +
  "operate machinery, and may cause health problems.";
