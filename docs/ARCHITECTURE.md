# Architecture

A visual overview of how the prototype is put together. The reasoning behind each
choice lives in the [Architecture Decision Records](adr/README.md); this document
shows the shape.

## System and data flow

The agent's browser only ever talks to our public Vercel URL. The Claude API key
lives only in the serverless environment, and the outbound call to Anthropic
originates from Vercel — never from the government network. This is what lets the
prototype sidestep the firewall problem that broke the prior vendor pilot
([ADR-0007](adr/0007-stack-and-deployment.md)).

For the public demo the shared key is spend-capped, and a tester may optionally
supply their own key via an `x-anthropic-key` request header — used only for that
request, never stored or logged (see [README → Deployment & API key](../README.md#deployment--api-key)).
Either way the browser still only talks to our origin; the Anthropic call stays
server-side.

```mermaid
flowchart LR
    subgraph Browser["Agent browser · public URL"]
        UI["React + Tailwind SPA<br/>upload · form · results"]
    end
    subgraph Vercel["Vercel serverless · Next.js API route"]
        API["/api/verify"]
        RULE["Rule-based warning check<br/>exact text + ALL CAPS"]
        KEY[("ANTHROPIC_API_KEY<br/>server-side only")]
    end
    subgraph Anthropic["Anthropic API"]
        CLAUDE["Claude Sonnet 5<br/>vision + structured output"]
    end

    UI -->|"image + expected values"| API
    API --> RULE
    API -->|"single structured call"| CLAUDE
    CLAUDE -->|"per-field JSON verdict"| API
    RULE --> API
    API -->|"merged pass / warning / fail"| UI
    KEY -.->|"used by"| API
```

## Single-label verification flow

One structured call to Claude does extraction and comparison together
([ADR-0002](adr/0002-single-structured-claude-call.md)), while the government
warning's exact-wording and caps check runs deterministically in the API route
([ADR-0004](adr/0004-government-warning-verification.md)). The response is
schema-constrained so the results view always receives parseable data
([ADR-0010](adr/0010-guaranteed-valid-json.md)).

```mermaid
sequenceDiagram
    actor Agent
    participant SPA as React SPA
    participant API as Vercel API route
    participant Claude as Claude Sonnet 5

    Agent->>SPA: Upload label image + expected values
    SPA->>API: POST /api/verify (image, form data)
    Note over API: Government warning —<br/>rule-based exact / caps check
    API->>Claude: Single structured call<br/>(extract + compare + bold/legibility)
    Claude-->>API: Per-field JSON (pass / warning / fail)
    Note over API: Merge rule-based + model verdicts
    API-->>SPA: Field-by-field results
    SPA-->>Agent: Side-by-side view<br/>green ✓ / yellow ⚠ / red ✗
```

## Batch mode

Batch processing reuses the exact single-label flow above, driven from the browser
with **bounded concurrency** (a fixed number of `/api/verify` calls in flight) and
per-item error isolation, so one unreadable image fails its own row without
sinking the run. Expected values arrive as one JSON file per label rather than
manual entry, and the finished run is downloadable as JSON or CSV. See
[ADR-0006](adr/0006-application-form-input.md) and
[ADR-0009](adr/0009-batch-processing-concurrency.md).
