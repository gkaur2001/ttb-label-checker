# 5. Fuzzy matching with three severity tiers

Date: 2026-07-10

## Status

Accepted

## Context

Dave Morrison, a 28-year compliance agent, gives the defining example of the
false-positive trap: a label reading `STONE'S THROW` against an application
reading `Stone's Throw`. "Technically a mismatch? Sure. But it's obviously the
same thing. You need judgment." A tool that flags this as a hard rejection makes
his life harder and will be abandoned, exactly as the 2008 phone system was.

At the same time, not every difference is cosmetic. An ABV of `45%` vs `40%` is a
real mismatch that must stop the label. A binary pass/fail cannot distinguish
"same thing, different casing" from "genuinely wrong number."

The government warning is deliberately **not** subject to this logic — see
[ADR-0004](0004-government-warning-verification.md). For that field, "close
enough" is a compliance failure, not a convenience.

## Decision

For all non-warning fields (brand name, class/type, ABV, net contents, etc.),
normalize case, punctuation, and whitespace before comparing, and report one of
three severity tiers:

- **`pass` (green):** values are equal after that normalization. **Letter case
  never matters here** — an all-caps label against a mixed-case application value
  is a pass (`BLENDED SCOTCH WHISKY` vs `Blended Scotch Whisky`, `STONE'S THROW` vs
  `Stone's Throw`).
- **`warning` (yellow):** the values are clearly the same thing but differ in a way
  that *survives* normalization — an abbreviation vs a spelled-out form
  (`750 mL` vs `750 milliliters`), a small added/dropped word, or reordered tokens.
  A "soft" flag the agent can glance at and clear.
- **`fail` (red):** values differ substantively (different number, different name,
  missing required field).

Every non-`pass` result surfaces both the expected value and what was found so the
agent can adjudicate in one glance.

## Consequences

- `STONE'S THROW` vs `Stone's Throw` passes cleanly — case is normalized away, so
  agents aren't nagged by casing noise. The yellow tier is reserved for
  representation differences worth a second look, keeping it a meaningful signal
  rather than a constant hum.
- Agents get a triage signal (clear the yellows, investigate the reds) rather than
  a wall of undifferentiated mismatches.
- Where the normalize-then-compare boundary sits between "cosmetic" and
  "substantive" is a judgment the model assists with, guided by explicit prompt
  criteria; edge cases can be tuned without code changes to the comparison logic.

## Alternatives considered

- **Binary pass/fail:** rejected — cannot represent the STONE'S THROW case
  without either false-rejecting or silently passing real errors.
- **Exact match for all fields:** rejected — reproduces exactly the brittle
  behavior that makes agents distrust automation.
