# 9. Bounded-concurrency batch processing

Date: 2026-07-10

## Status

Accepted

## Context

Sarah describes the peak-season scenario: big importers "dump 200, 300 label
applications on us at once," processed one at a time today. Batch upload "would be
huge," and Janet in Seattle has asked for it for years.

The naive way to parallelize is to fire all requests at once (e.g.
`Promise.all` over 300 images). This fails in practice: hundreds of simultaneous
calls to the Claude API will hit rate limits and return `429`s, and a single
rejected or malformed image can reject the whole batch, losing all results.

The 5-second SLA is a **per-label** expectation (Sarah's point was about
responsiveness per label vs. the old 30–40s vendor). A 300-label batch is
inherently going to take longer than 5 seconds in total; what matters is that
results stream in steadily and no single failure sinks the run.

## Decision

Process batches with **bounded concurrency**: a fixed number of in-flight requests
(e.g. a `p-limit`-style limiter, ~5–10 concurrent) rather than firing all at once.
Each label is processed with **per-item error isolation** so that one failed or
unreadable image is reported as a failure for that row and does not abort the
batch. Results are surfaced incrementally as they complete.

## Consequences

- Avoids rate-limit `429`s that a naive fan-out of 300 requests would trigger.
- One bad image yields one failed row, not a lost batch — important for a
  300-item peak-season run.
- Total batch time scales with size, which is acceptable as long as per-label
  latency stays fast and progress is visible; sets expectations correctly against
  the per-label 5-second target.
- The concurrency limit is a tunable knob against the account's rate limits.

## Alternatives considered

- **`Promise.all` over the whole batch:** rejected — rate-limit failures and
  all-or-nothing error behavior make it unusable at 200–300 items.
- **Strictly sequential processing:** rejected — needlessly slow for large batches
  when the API comfortably handles modest concurrency.
