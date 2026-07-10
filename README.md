<!--
  DRAFT solution README. When ready to submit, this becomes the repo's top-level
  README.md. Note: the current README.md holds the take-home BRIEF — move that to
  docs/BRIEF.md before promoting this file (see the note at the bottom of the
  chat / docs/adr for the recommendation).

  Sections marked TODO depend on the app existing and should be filled in during
  scaffolding.
-->

# TTB Label Checker

AI-powered verification for alcohol beverage labels. Upload a label image and the
expected application values; the app reads the label, compares each field, and
flags mismatches — brand name, class/type, alcohol content, net contents, and the
mandatory government health warning.

Built as a standalone proof-of-concept for the TTB Compliance Division's label
review workflow.

## What it does

- **Reads the label** from an image using Claude's vision capability — no separate
  OCR step, and it tolerates moderate glare, angle, and lighting issues.
- **Compares each field** against the expected values and returns a per-field
  verdict: green ✓ pass, yellow ⚠ soft warning (cosmetic difference), red ✗ fail
  (substantive mismatch).
- **Enforces the government warning exactly** — exact statutory wording and
  `GOVERNMENT WARNING:` in all caps are checked deterministically; bold/legibility
  is assessed by the model.
- **Handles batches** — upload many labels plus a CSV/JSON of expected values and
  review them together, processed with bounded concurrency.

## Approach & design

A single structured call to Claude does extraction and comparison together (one
round-trip, to meet the review team's 5-second-per-label expectation). The API key
stays server-side, and the model is called from the server — so the browser never
talks to a third-party ML endpoint. The prototype is stateless with no database,
avoiding PII-at-rest.

The full reasoning is documented as decision records:

- [Architecture overview + diagrams](ARCHITECTURE.md)
- [Architecture Decision Records](adr/README.md) — the *why* behind each choice
- [Data Contract](DATA-CONTRACT.md) — verdict schema and batch file format
- [Limitations, Assumptions & Future Work](LIMITATIONS.md)

## Tech stack

- **Frontend:** React + Tailwind CSS (single-page app)
- **Backend:** Next.js API routes (serverless)
- **Model:** Claude Sonnet 5 (vision + structured output), Opus 4.8 fallback for
  hard images
- **Hosting:** Vercel

## Getting started

> TODO (fill in during scaffolding)

```bash
# TODO: install
# TODO: set ANTHROPIC_API_KEY
# TODO: run dev server
```

Requires an `ANTHROPIC_API_KEY` in the server environment (never exposed to the
browser).

## Usage

**Single label:** upload a label image, enter the expected values in the form, and
review the side-by-side results.

**Batch:** upload multiple label images plus a CSV or JSON file of expected values
(format in [DATA-CONTRACT.md](DATA-CONTRACT.md)); results appear per label as they
complete.

## Project structure

> TODO (fill in during scaffolding)

## Assumptions & limitations

See [LIMITATIONS.md](LIMITATIONS.md). In brief: no COLA integration, no
persistence, government-warning text maintained in code, and requirement coverage
focused on the common label fields rather than every beverage-type variation — all
deliberate scoping choices for a time-boxed prototype.

## Deployed application

> TODO: add the live URL
