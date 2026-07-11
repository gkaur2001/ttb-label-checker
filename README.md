# TTB Label Checker

AI-powered verification for alcohol beverage labels. Upload a label image and the
expected application values; the app reads the label, compares each field, and
flags mismatches — brand name, class/type, alcohol content, net contents, name &
address of the bottler/producer, and the mandatory government health warning.

Built as a standalone proof-of-concept for the TTB Compliance Division's label
review workflow.

## What it does

- **Reads the label** from an image using Claude's vision capability — no separate
  OCR step, and it tolerates moderate glare, angle, and lighting issues.
- **Compares each field** against the expected values and returns a per-field
  verdict: green ✓ pass, yellow ⚠ soft warning (cosmetic difference), red ✗ fail
  (substantive mismatch).
- **Enforces the government warning exactly** — exact statutory wording and
  `GOVERNMENT WARNING:` in all caps are checked deterministically; formatting (bold
  header, non-bold body, single continuous paragraph) and legibility are assessed
  by the model.
- **Handles batches** — upload many labels plus one JSON file of expected values
  per label; they're processed with bounded concurrency, and the run is downloadable
  as JSON or CSV.

## Approach & design

A single structured call to Claude does extraction and comparison together (one
round-trip, to meet the review team's 5-second-per-label expectation). Batch mode
verifies labels with bounded concurrency, so throughput stays high — the ten
[sample labels](sample-labels/) complete in under 20 seconds. The API key
stays server-side, and the model is called from the server — so the browser never
talks to a third-party ML endpoint. The prototype is stateless with no database,
avoiding PII-at-rest.

The full reasoning is documented as decision records:

- [Architecture overview + diagrams](docs/ARCHITECTURE.md)
- [Architecture Decision Records](docs/adr/README.md) — the *why* behind each choice
- [Data Contract](docs/DATA-CONTRACT.md) — verdict schema and batch file format
- [Limitations, Assumptions & Future Work](docs/LIMITATIONS.md)

## Tech stack

- **Frontend:** React + Tailwind CSS (single-page app)
- **Backend:** Next.js API routes (serverless)
- **Model:** Claude Sonnet 5 (vision + structured output)
- **Hosting:** Vercel

## Getting started

Requires Node.js 18.18+ and an Anthropic API key.

```bash
npm install
cp .env.example .env.local   # then set ANTHROPIC_API_KEY in .env.local
npm run dev                  # http://localhost:3000
```

The `ANTHROPIC_API_KEY` is used only server-side in the `/api/verify` route and is
never exposed to the browser.

## Testing

Unit tests run with [Vitest](https://vitest.dev). No API key or network is needed —
the Anthropic SDK is mocked — so the suite is fast and deterministic.

```bash
npm test              # run the suite once
npm run test:watch    # watch mode
npm run typecheck     # tsc --noEmit
npm run build         # production build
```

Tests are colocated with the code they cover (`*.test.ts`):

| Test file | Covers |
|-----------|--------|
| [`app/api/verify/route.test.ts`](app/api/verify/route.test.ts) | API route: input validation, government-warning override, case-only deterministic pass, hybrid API-key handling, upstream error mapping |
| [`lib/warning-check.test.ts`](lib/warning-check.test.ts) | Deterministic government-warning rules (exact wording + ALL-CAPS header) |
| [`lib/match.test.ts`](lib/match.test.ts) | Case/whitespace-insensitive field match (incl. the `45%`-vs-`45` guardrail) |
| [`lib/schema.test.ts`](lib/schema.test.ts) | Verdict schema + worst-of status rollup |
| [`lib/batch.test.ts`](lib/batch.test.ts) | File pairing, expected-value parsing, bounded concurrency |
| [`lib/export.test.ts`](lib/export.test.ts) | JSON / CSV run-summary builders |

## Usage

**Single label:** upload a label image, enter the expected values in the form, and
review the side-by-side results.

**Batch:** switch to the Batch tab and upload label images plus one JSON file of
expected values per label, matched by file name (format shown in-app and in
[DATA-CONTRACT.md](docs/DATA-CONTRACT.md)); results stream in per label. When the
run finishes, download the results as **JSON** (full field-level detail) or **CSV**
(one row per label) for record-keeping.

## Screenshots

Batch mode verifying the ten [sample labels](sample-labels/) — all ten process in
**under 20 seconds** (17.8s here), with the two intentional failures flagged and
the rest passing.

![Batch results — 10 labels, 8 pass, 2 fail, completed in 17.8s](docs/screenshots/batch-overview.png)

A clean pass shows every field matched, including the government warning's
bold / all-caps / continuous-paragraph formatting checks:

![Passing label detail — all six fields pass](docs/screenshots/pass-black-rye.png)

The two failure modes it catches:

**Government warning not in all caps** — the wording is correct, but the
`Government Warning:` header is title case, so it fails the exact-format rule
(other five fields still pass):

![Failing label — government warning header not all caps](docs/screenshots/fail-government-warning.png)

**Alcohol content mismatch** — the label reads 40% (80 proof) while the
application says 45% (90 proof); note the class/type still passes on a pure
case difference:

![Failing label — alcohol content mismatch](docs/screenshots/fail-alcohol-content.png)

## Project structure

```text
app/
  layout.tsx            # root layout
  page.tsx              # mode toggle + API-key prompt, holds shared key state
  api/verify/route.ts   # single structured Claude call -> verdict JSON
components/
  SingleView.tsx        # single-label form + results
  BatchView.tsx         # batch upload, concurrency, per-label results, JSON/CSV export
  ResultsView.tsx       # side-by-side image + field verdicts
  status.tsx            # shared pass / warning / fail badge
  ApiKeyField.tsx       # optional user-supplied API key (save / clear)
  KeyPrompt.tsx         # first-run "your key vs shared demo" modal
lib/
  fields.ts             # label fields in scope
  schema.ts             # verdict schema (zod) + status rollup
  prompt.ts             # system prompt + user-text builder
  warning.ts            # canonical government-warning text
  warning-check.ts      # deterministic warning rules
  match.ts              # case/whitespace-insensitive match for simple fields
  batch.ts              # file matching + bounded-concurrency helpers
  export.ts             # JSON / CSV run-summary builders
  limits.ts             # image-size and batch-count limits
docs/                   # ADRs, architecture, data contract, limitations, screenshots
sample-labels/          # 10 demo labels (images/) + expected values (json/)
```

Unit tests (`*.test.ts`) are colocated with the code they cover.

## Assumptions & limitations

See [LIMITATIONS.md](docs/LIMITATIONS.md). In brief: no COLA integration, no
persistence, government-warning text maintained in code, and requirement coverage
focused on the common label fields rather than every beverage-type variation — all
deliberate scoping choices for a time-boxed prototype.

## Deployment & API key

Deployed on Vercel. Set `ANTHROPIC_API_KEY` as a **Production** environment variable
in the Vercel project — it is used only server-side in `/api/verify` and is never
exposed to the browser. (A local `.env.local` is used only for local dev and does
not ship.)

To share a public URL without unbounded cost, the prototype uses a **hybrid key
model**:

- By default, requests use the shared demo key, which is **spend-capped** in the
  Anthropic console (a single global pool, first-come-first-served).
- A tester can optionally paste **their own** Anthropic key (the "Use your own
  Anthropic API key" panel at the top of the page). It's kept only in their browser
  and sent solely with their own `/api/verify` requests — never persisted
  server-side or written to logs. When the shared quota is exhausted, the app
  prompts them to switch to their own key.

> Deployed application URL is privately shared for API limit considerations.
