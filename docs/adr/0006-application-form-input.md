# 6. Manual / file application-form input, no COLA integration

Date: 2026-07-10

## Status

Accepted

## Context

The app compares a label against "the application form." The obvious question is
where that form data comes from. The existing system of record is COLA (the .NET
system that went online in 2003).

Marcus Williams (IT) is explicit: **"For this prototype, we're not looking to
integrate with COLA directly — that's a whole different beast with its own
authorization requirements. Think of this as a standalone proof-of-concept."** A
full COLA integration was quoted at $4.2M and "went nowhere."

So the expected values must be supplied to the prototype some other way. There are
two distinct usage shapes to support:

- **Single label:** an agent reviewing one application wants to type or paste the
  expected values.
- **Batch (200–300 labels):** Sarah and Janet's peak-season scenario. Hand-typing
  expected values 300 times is not viable — the expected data must arrive as a
  structured file.

## Decision

Do **not** integrate with COLA. Supply expected values to the prototype directly:

- **Single-label mode:** a simple input form in the UI where the agent enters or
  pastes the expected field values. A JSON file may pre-populate the form for demo
  purposes.
- **Batch mode:** the expected values arrive as a **structured file** (CSV or
  JSON) mapping each label image to its expected fields, uploaded alongside the
  images.

## Consequences

- The prototype is fully standalone and carries none of COLA's authorization or
  FedRAMP burden — matching Marcus's explicit scope.
- The single-label and batch paths have genuinely different input surfaces (a form
  vs a file upload), which must be designed for up front rather than bolted on.
- The batch file format becomes a small contract we define and document; it is the
  actual thing Janet in Seattle has been asking for.

## Alternatives considered

- **Integrate with COLA:** rejected — explicitly out of scope, high authorization
  cost, and years away per the stakeholders.
- **Manual entry for batch too:** rejected — unusable at 200–300 labels, defeating
  the primary batch use case.
