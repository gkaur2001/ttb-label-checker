import { CANONICAL_WARNING } from "@/lib/warning";

// Deterministic portion of the government-warning check (ADR-0004). The exact
// statutory wording and the ALL-CAPS "GOVERNMENT WARNING:" header are verified
// here, in code, and are authoritative over the model. Boldness and legibility
// are visual properties that do not survive OCR into text, so they stay with the
// model's vision assessment.

const CAPS_HEADER = "GOVERNMENT WARNING:";

function normalizeWhitespace(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

export interface WarningRuleResult {
  /** true when a deterministic check fails, forcing the field to `fail`. */
  failed: boolean;
  /** Reason, when failed; empty string when the rules pass. */
  note: string;
}

/**
 * Verify the warning text read from the label against the two deterministic
 * rules. Returns `{ failed: true, note }` on any violation. Returns
 * `{ failed: false }` when both rules pass — in which case the model's
 * bold/legibility verdict for this field stands.
 *
 * Wording is compared case-insensitively (the ALL-CAPS requirement applies only
 * to the header) and whitespace-normalized (labels wrap the text differently),
 * but is otherwise exact — no fuzzy tolerance, per ADR-0004.
 */
export function checkGovernmentWarning(extracted: string | null): WarningRuleResult {
  if (!extracted || normalizeWhitespace(extracted).length === 0) {
    return { failed: true, note: "Government warning is missing or unreadable." };
  }

  const normExtracted = normalizeWhitespace(extracted);

  const wordingMatches =
    normExtracted.toLowerCase() === normalizeWhitespace(CANONICAL_WARNING).toLowerCase();
  if (!wordingMatches) {
    return {
      failed: true,
      note: "Warning text does not match the required statutory wording.",
    };
  }

  // Catches e.g. "Government Warning:" in title case.
  if (!normExtracted.includes(CAPS_HEADER)) {
    return {
      failed: true,
      note: `"${CAPS_HEADER}" must appear in all capital letters.`,
    };
  }

  return { failed: false, note: "" };
}
