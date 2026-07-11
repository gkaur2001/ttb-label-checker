# 3. Model selection: Claude Sonnet 5 with Opus 4.8 fallback

Date: 2026-07-10

## Status

Accepted

## Context

The app needs a vision-capable model to read label artwork and perform
structured comparison. All current Claude models support vision, so the choice is
about balancing three constraints from the brief:

- **Latency:** the 5-second SLA (Sarah Chen). Faster per-token models help.
- **Accuracy:** the warning-statement check must be exact (Jenny Park), and
  false-positive traps like `STONE'S THROW` vs `Stone's Throw` require judgment
  (Dave Morrison). A model that is too weak will produce noise agents can't trust.
- **Cost:** this is a POC that may batch-process 200–300 labels at once, so
  per-label cost should be low enough to be a non-issue.

Current pricing (per 1M tokens) at the time of writing:

| Model | Input | Output | Notes |
|-------|-------|--------|-------|
| Claude Opus 4.8 | $5.00 | $25.00 | Highest accuracy on hard/degraded images |
| Claude Sonnet 5 | $3.00 (intro $2.00 through 2026-08-31) | $15.00 (intro $10.00) | Near-Opus quality; faster |
| Claude Haiku 4.5 | $1.00 | $5.00 | Fastest/cheapest; weakest on subtle checks |

A single label + form is a small request (one image plus short text), so per-label
cost is fractions of a cent on any of these tiers; the deciding factors are
latency and accuracy.

## Decision

Default the verification pipeline to **Claude Sonnet 5** (`claude-sonnet-5`). Its
near-Opus quality covers the exact-warning and fuzzy-match judgment the task needs,
while being fast enough to comfortably meet the 5-second SLA under our single-call
design (ADR-0002).

Reserve **Claude Opus 4.8** (`claude-opus-4-8`) as a fallback for labels that
fail or return low-confidence results on Sonnet — particularly poorly shot images
(glare, angle) that Jenny flagged as a stretch goal.

Haiku 4.5 is not used for verification: the risk of missing a subtle
warning-format violation outweighs its speed/cost advantage for a compliance tool.

## Consequences

- Consistent sub-5-second responses on the common path.
- A clear, cheap escalation path for hard cases without over-paying for every
  label.
- Model IDs and pricing are time-sensitive (the Sonnet intro rate ends
  2026-08-31); revisit if the project ships materially later.
- **Implementation status:** the default Sonnet 5 path is built; the Opus 4.8
  fallback is a documented escalation path, not yet wired into `/api/verify`
  (tracked in [LIMITATIONS](../LIMITATIONS.md) → Future work).

## Alternatives considered

- **Opus 4.8 for everything:** rejected as the default — higher latency and cost
  with no accuracy benefit for the majority of clean labels. Retained as fallback.
- **Haiku 4.5 for everything:** rejected — insufficient reliability for the exact
  government-warning check, which is the most consequential rejection criterion.
