# 1. Use Architecture Decision Records

Date: 2026-07-10

## Status

Accepted

## Context

This is a time-constrained take-home prototype that will be reviewed by others.
The brief explicitly asks for "brief documentation of approach, tools used,
assumptions made" and lists "appropriate technical choices for the scope" and
"code quality and organization" among the evaluation criteria. Several decisions
(model choice, how the government-warning check works, why there is no database)
are non-obvious and driven by specific stakeholder constraints rather than
personal preference.

Capturing the *why* behind each decision — not just the *what* — makes the
reasoning legible to a reviewer and to a future maintainer, and demonstrates that
the choices were deliberate trade-offs against the requirements.

## Decision

We record significant architecture and design decisions as Architecture Decision
Records (ADRs) in `docs/adr/`, using a lightweight Nygard-style format. ADRs are
numbered sequentially, immutable once accepted, and superseded (never edited) when
a decision changes.

## Consequences

- Reviewers can trace each technical choice back to a stakeholder need.
- The overhead is small and front-loaded during planning.
- Decisions and their justifications live in version control alongside the code,
  not in a separate document that can drift.
