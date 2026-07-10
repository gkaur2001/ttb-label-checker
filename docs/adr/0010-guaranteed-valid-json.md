# 10. Guaranteed-valid JSON via structured outputs

Date: 2026-07-10

## Status

Accepted

## Context

The single-call design ([ADR-0002](0002-single-structured-claude-call.md))
depends on the model returning a structured, per-field verdict that the UI renders
directly. The results view — label image on the left, field-by-field pass/warning/
fail on the right — is the part of the product where the agent actually does their
job, so the data behind it must be reliable.

Asking the model to "return JSON" in free text and then parsing that text is a
known failure mode: it works most of the time and then intermittently returns
prose, a code fence, or a slightly malformed object — which surfaces as a broken
results panel, and is especially embarrassing during a live demo.

## Decision

Constrain the model's response with **structured outputs** rather than parsing
free-text JSON. Use the Claude API's `output_config.format` with a JSON schema
(or strict tool use) so the response is guaranteed to conform to the expected
per-field verdict shape. Both are supported on the chosen model, Claude Sonnet 5
([ADR-0003](0003-model-selection.md)).

## Consequences

- The results view always receives a parseable, well-shaped object — no defensive
  free-text parsing, no intermittent "the model returned prose" failures.
- The schema documents the contract between the model call and the UI in one
  place.
- New schemas incur a one-time compilation cost on first use, then cache; a
  `refusal` or `max_tokens` stop reason can still yield a non-conforming or
  truncated result, which the UI must handle gracefully.

## Alternatives considered

- **Ask for JSON in the prompt and `JSON.parse` the text:** rejected — reliable
  "most of the time" is not reliable enough for the panel the whole product is
  built around.
