# 8. Stateless prototype, no database

Date: 2026-07-10

## Status

Accepted

## Context

The app processes label images and application data, produces a verdict, and
displays it. The question is whether any of this needs to be persisted.

Marcus raises the relevant constraints: **"there's PII considerations, document
retention policies, the usual federal compliance stuff. But for a prototype? Just
don't do anything crazy. We're not storing anything sensitive for this exercise."**
Label applications can contain producer names, addresses, and other PII.

Nothing in the core workflow requires cross-session state: each review — single or
batch — stands alone and produces an immediate result. Adding a database would
introduce PII-at-rest, retention-policy questions, and operational overhead for no
functional benefit within the prototype's scope.

## Decision

The prototype is **stateless**. There is no database. Each session is
self-contained: images and form data are processed in-request and results are
returned to the browser; nothing is written to persistent storage server-side.

CSV export of results (a convenience for the agent) writes to the user's own
machine on demand, not to a server-side store.

## Consequences

- **No PII at rest**, sidestepping the retention and compliance questions Marcus
  flagged — a deliberate scope choice, not an oversight.
- Simpler architecture and deployment; nothing to provision, secure, or migrate.
- No audit trail or history of past reviews within the prototype. This is an
  accepted limitation for a POC and would be an explicit follow-up decision if the
  tool moved toward production.

## Alternatives considered

- **Persist results/history in a database:** rejected for the prototype — adds
  PII-at-rest and retention obligations with no benefit to the demonstrated
  workflow.
