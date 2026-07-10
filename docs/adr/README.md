# Architecture Decision Records

This directory records the significant architecture and design decisions for the
AI-Powered Alcohol Label Verification prototype, along with the context and
justification behind each. See [ADR-0001](0001-use-architecture-decision-records.md)
for why we keep these records.

Each ADR is immutable once accepted. To change a decision, add a new ADR that
supersedes the old one rather than editing history.

For a visual overview of the system, see [Architecture](../ARCHITECTURE.md). For a
scannable summary of what the prototype does and doesn't do, see
[Limitations, Assumptions & Future Work](../LIMITATIONS.md).

## Index

| ADR | Title | Status |
|-----|-------|--------|
| [0001](0001-use-architecture-decision-records.md) | Use Architecture Decision Records | Accepted |
| [0002](0002-single-structured-claude-call.md) | Single structured Claude call for extraction and verification | Accepted |
| [0003](0003-model-selection.md) | Model selection: Claude Sonnet 5 with Opus 4.8 fallback | Accepted |
| [0004](0004-government-warning-verification.md) | Hybrid government-warning verification | Accepted |
| [0005](0005-fuzzy-matching-severity-tiers.md) | Fuzzy matching with three severity tiers | Accepted |
| [0006](0006-application-form-input.md) | Manual / file application-form input, no COLA integration | Accepted |
| [0007](0007-stack-and-deployment.md) | Frontend and deployment: React + Tailwind + serverless on Vercel | Accepted |
| [0008](0008-stateless-no-database.md) | Stateless prototype, no database | Accepted |
| [0009](0009-batch-processing-concurrency.md) | Bounded-concurrency batch processing | Accepted |
| [0010](0010-guaranteed-valid-json.md) | Guaranteed-valid JSON via structured outputs | Accepted |

## Format

Each record follows a lightweight structure: **Status**, **Context**,
**Decision**, **Consequences**, and where useful **Alternatives considered**.
Context is drawn from the stakeholder discovery notes in the project
[README](../../README.md).
