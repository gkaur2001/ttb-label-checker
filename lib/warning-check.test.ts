import { describe, it, expect } from "vitest";
import { checkGovernmentWarning } from "@/lib/warning-check";
import { CANONICAL_WARNING } from "@/lib/warning";

// Deterministic government-warning rules (ADR-0004) — no model, no key.

describe("checkGovernmentWarning", () => {
  it("passes the exact canonical warning (defers to the model)", () => {
    expect(checkGovernmentWarning(CANONICAL_WARNING).failed).toBe(false);
  });

  it("passes correct wording with different line wrapping", () => {
    const wrapped = CANONICAL_WARNING.replace(/ /g, "\n  ");
    expect(checkGovernmentWarning(wrapped).failed).toBe(false);
  });

  it("fails a title-case header ('Government Warning:')", () => {
    const titleCase = CANONICAL_WARNING.replace("GOVERNMENT WARNING:", "Government Warning:");
    const r = checkGovernmentWarning(titleCase);
    expect(r.failed).toBe(true);
    expect(r.note).toMatch(/capital letters/i);
  });

  it("fails altered wording", () => {
    const r = checkGovernmentWarning("GOVERNMENT WARNING: Drinking alcohol is bad for you.");
    expect(r.failed).toBe(true);
    expect(r.note).toMatch(/statutory wording/i);
  });

  it("fails a missing warning", () => {
    expect(checkGovernmentWarning(null).failed).toBe(true);
  });

  it("fails empty / whitespace-only text", () => {
    expect(checkGovernmentWarning("   \n  ").failed).toBe(true);
  });
});
