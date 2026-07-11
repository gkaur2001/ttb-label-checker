import { describe, it, expect } from "vitest";
import { caseInsensitiveMatch } from "@/lib/match";

// Deterministic case/whitespace match for simple fields (ADR-0005) — no model.

describe("caseInsensitiveMatch", () => {
  it("matches an all-caps label against a mixed-case expected value", () => {
    expect(caseInsensitiveMatch("Blended Scotch Whisky", "BLENDED SCOTCH WHISKY")).toBe(true);
    expect(caseInsensitiveMatch("Stone's Throw", "STONE'S THROW")).toBe(true);
  });

  it("ignores surrounding and collapsed whitespace", () => {
    expect(caseInsensitiveMatch("750 mL", "  750   mL ")).toBe(true);
  });

  it("does NOT fold punctuation or units — 45% and 45 stay distinct", () => {
    expect(caseInsensitiveMatch("45%", "45")).toBe(false);
    expect(caseInsensitiveMatch("45% Alc./Vol.", "45")).toBe(false);
  });

  it("is false for genuinely different values", () => {
    expect(caseInsensitiveMatch("Bourbon", "Rye")).toBe(false);
  });

  it("is false when the expected value is empty", () => {
    expect(caseInsensitiveMatch("", "")).toBe(false);
    expect(caseInsensitiveMatch("   ", "anything")).toBe(false);
  });
});
