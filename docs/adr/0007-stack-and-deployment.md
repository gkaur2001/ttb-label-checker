# 7. Frontend and deployment: React + Tailwind + serverless on Vercel

Date: 2026-07-10

## Status

Accepted

## Context

The deliverables include a **deployed application URL** the reviewers can access
and test. Several constraints shape the stack:

- **Ease of use is paramount.** Sarah's benchmark is her 73-year-old mother; half
  the team is over 50; Dave still prints his emails. The UI must be "clean,
  obvious, no hunting for buttons."
- **The API key must not be exposed.** Calling Claude from the browser would leak
  the key. The call has to happen server-side.
- **Marcus's firewall.** The government network "blocks outbound traffic to a lot
  of domains" — half the previous vendor's features broke because the firewall
  blocked their ML endpoints. Whatever we build must not depend on the agent's
  browser reaching third-party ML endpoints.

## Decision

- **Frontend:** React + Tailwind CSS — a single-page app with drag-and-drop image
  upload and a clean results panel. Tailwind lets us hit the accessibility bar
  (large text, obvious buttons, clear pass/warning/fail colors) quickly.
- **Backend:** serverless API routes (Next.js API routes on Vercel) that hold the
  Claude API key and make the model call server-side.
- **Deployment:** Vercel, exposing a single public URL for both the static
  frontend and the API routes.

## Consequences

- **The firewall concern is structurally avoided.** The agent's browser only ever
  talks to our public Vercel URL; the outbound call to Anthropic originates from
  Vercel, not from the government network. This directly answers the concern that
  sank the prior pilot, and is worth stating explicitly in the write-up.
- The API key lives only in the serverless environment, never in client code.
- One deployment target, one language across frontend and API routes, no separate
  backend host to manage — appropriate for the prototype's scope.
- Vercel's serverless function timeout is comfortably above our 5-second target.

## Alternatives considered

- **FastAPI (Python) backend:** a reasonable alternative and a strong fit if the
  verification logic grows. Rejected for the prototype in favor of Next.js API
  routes to keep a single language and a single deploy. Revisit if the backend
  logic outgrows serverless routes.
- **Browser-side Claude call:** rejected — exposes the API key and reintroduces
  exactly the firewall dependency that broke the last vendor.
