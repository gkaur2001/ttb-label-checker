# Limitations, Assumptions & Future Work

A scannable summary of what this prototype deliberately does and doesn't do, the
assumptions it rests on, and what production would need next. The *reasoning*
behind each decision lives in the [Architecture Decision Records](adr/README.md);
this document is the map.

This is a time-constrained proof-of-concept. Per the brief, a working core with
clean code is preferred over ambitious-but-incomplete features — the scoping
below is intentional.

## Known limitations

| Limitation | Why | Reference |
|------------|-----|-----------|
| **No persistence or review history** — each session is self-contained; nothing is stored server-side. | Avoids PII-at-rest and document-retention obligations for a POC. | [ADR-0008](adr/0008-stateless-no-database.md) |
| **No COLA integration** — expected values are entered in the UI or uploaded as a file, not pulled from the system of record. | Explicitly out of scope; COLA integration carries its own authorization burden and was quoted at $4.2M. | [ADR-0006](adr/0006-application-form-input.md) |
| **No authentication / multi-user isolation** — the app is a single shared surface with no login. | Not needed to demonstrate the core workflow; would be required before any real deployment. | — |
| **Government-warning text is maintained in code** — the canonical statutory string(s) live in a lookup, not fetched dynamically. | The warning must be matched exactly; a reviewable in-code constant is more auditable than a runtime fetch. Note the required text varies by beverage type. | [ADR-0004](adr/0004-government-warning-verification.md) |
| **Model-dependent edge cases** — a `refusal` or `max_tokens` stop reason can produce a non-conforming or truncated verdict. | Inherent to any LLM call; handled gracefully in the UI rather than assumed away. | [ADR-0010](adr/0010-guaranteed-valid-json.md) |
| **Batch total time scales with size** — the 5-second target is *per label*, not per 300-label batch. | Bounded concurrency avoids rate limits at the cost of a longer wall-clock time for large runs; results stream in as they complete. | [ADR-0009](adr/0009-batch-processing-concurrency.md) |
| **Full batch capacity not tested at scale** — the 500-file cap and the timing/cost figures are extrapolated from small runs, not measured end-to-end. | Full-capacity runs were not executed to avoid the API cost (~$10–15 per 500-file batch) and rate-limit exposure. | [ADR-0009](adr/0009-batch-processing-concurrency.md) |
| **Model IDs and pricing are time-sensitive** — figures are current as of July 2026; the Claude Sonnet 5 introductory rate ends 2026-08-31. | External pricing we don't control. | [ADR-0003](adr/0003-model-selection.md) |
| **Image formats: JPEG/PNG/GIF/WebP only, max 5 MB** — PDF and HEIC (the iPhone default) are rejected with a clear message. | The accepted set matches exactly what Claude vision can read; PDF needs document input and HEIC needs conversion — both are follow-ups, not quick additions. | — |
| **Text matching only — no standards-of-identity, layout, or measurement checks.** The tool matches label text to the application values; it does *not* validate class/type against TTB's controlled vocabulary, check the "same field of vision" placement rule, measure physical type size (mm), or flag the *conditional* disclosures (coloring, sulfites, FD&C Yellow #5, saccharin, age / state of distillation, commodity statement) that apply only to specific products. | These need the full 27 CFR Part 5 rule set plus physical measurements a flat image can't provide (no DPI/scale reference). Text-to-application matching is the mechanism the brief asks us to demonstrate. | [BAM Vol. 2](https://www.ttb.gov/media/66695/download); 27 CFR Parts 5 & 16 |

## Assumptions

- **Expected-value source.** Single-label review takes values typed/pasted into a
  form; batch review takes one JSON file of expected values per image, matched by
  base file name. The batch file format is a contract this project defines.
  ([ADR-0006](adr/0006-application-form-input.md))
- **Image quality.** Labels are assumed to be reasonably legible. Claude Vision
  tolerates moderate glare, angle, and lighting issues, but severely degraded
  images may still need a better photo (see Future work).
- **Field scope.** Verification targets the common TTB mandatory label elements —
  brand name, class/type, alcohol content, net contents, name & address of the
  bottler/producer ("bottled by"), and the government health warning — cross-checked
  against the [Beverage Alcohol Manual Vol. 2 (TTB P 5110.7)](https://www.ttb.gov/media/66695/download)
  for distilled spirits. Requirements vary by beverage type (beer / wine / distilled
  spirits); the prototype demonstrates the mechanism rather than exhaustively encoding
  every variation.
- **Firewall / access model.** The reviewer accesses a public URL; the model call
  originates from the server, not the agent's browser, so the deployment does not
  depend on the government network reaching third-party ML endpoints. The client
  bundle makes **no third-party requests** — no CDN, external fonts, or analytics —
  so the browser only ever talks to the app's own origin, and the single external
  call (to the Claude API) is server-side only.
  ([ADR-0007](adr/0007-stack-and-deployment.md))

## Future work

Roughly in order of value for moving toward production:

1. **COLA integration** — pull expected values directly from the system of record
   instead of manual/file entry, eliminating a data-entry step.
   ([ADR-0006](adr/0006-application-form-input.md))
2. **Audit trail & review history** — persist verdicts (with appropriate PII and
   retention controls) so reviews are reproducible and reportable.
   ([ADR-0008](adr/0008-stateless-no-database.md))
3. **Authentication & per-user isolation** — real access control for a multi-agent
   team.
4. **Beverage-type-aware rule sets** — encode the distinct label requirements for
   beer, wine, and distilled spirits.
5. **Degraded-image handling** — pre-flight quality checks and an escalation path
   (e.g. Opus 4.8 fallback, or a "request a better photo" flow) for hard images.
   ([ADR-0003](adr/0003-model-selection.md))
6. **Server-orchestrated batch jobs** — a job queue for very large runs, so a
   batch survives a browser closing and results are retrievable later.
   ([ADR-0009](adr/0009-batch-processing-concurrency.md))
7. ~~**Export of results**~~ **— done.** A finished batch can be downloaded as a
   JSON summary (full field-level fidelity, mirrors the [data contract](DATA-CONTRACT.md))
   or a flat CSV (one row per label, a status column per field) for spreadsheet
   review — fitting the stateless model by keeping the record on the agent's
   machine rather than server-side.
8. **PDF and HEIC support** — accept PDF label artwork (via Claude document input)
   and HEIC photos (via client-side conversion), the two most likely real-world
   formats we currently reject.
9. **Retry failed batch rows** — re-run only the rows that errored (e.g. after a
   dropped connection) instead of the whole batch.

### Security enhancements

The prototype's baseline is sound (API key server-side only, no PII persisted,
input validation, non-leaky error messages). For the public demo, a **hybrid key
model** bounds cost: a shared demo key with a spend cap, plus an optional
user-supplied key (browser-only, sent transiently, never stored or logged). This is
a cost-control measure, not access control — a shared spend cap is a single global
pool, not a per-user budget. Before production it would need:

10. **Authentication, authorization & rate limiting** — there is no login and no
    per-endpoint throttling today. Production needs access control, request
    quotas / abuse protection on `/api/verify`, and **server-side** enforcement of
    the batch cap (currently a client-side guard only).
11. **Hardened secret & transport posture** — move the API key to a managed secret
    store, add a strict Content-Security-Policy and security headers, and formalize
    a PII / document-retention policy alongside audit logging.

### Performance

Per-label latency is ~10–12s — largely the Sonnet 5 vision + structured-output
call itself (disabling adaptive thinking did **not** change it, so it is left on
for fuzzy-match quality). Bounded concurrency softens this: with ~6 labels running
in parallel, effective throughput is ~2s/label, so a 100-label batch completes in
~3–4 minutes rather than ~20. Further levers to reduce the per-label figure, in
rough order of value:

12. **Image downscaling** — resize large label images before sending. Image tokens
    dominate the request, so this cuts both latency and cost. Downscale
    conservatively — fine print (the government warning) is what must stay legible.
13. **Tiered / fast model path** — for high-volume batches, offer a faster tier
    (e.g. Haiku, or Opus fast mode) that trades some fuzzy-match accuracy for speed,
    selectable per run.
14. **Prompt caching** — of limited value today (the stable prefix — the system
    prompt — is small, while the per-image tokens that dominate can't be cached),
    but worth revisiting if the shared context grows.
15. **Slimmer model output** — the model currently echoes values we already know
    (each field's expected value, including the full canonical warning text).
    Returning only what it read and reconstructing the rest server-side would cut
    output tokens, and output generation appears to dominate per-label latency.
