import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { ModelOutputSchema, rollup, type FieldVerdict, type VerificationResponse } from "@/lib/schema";
import { SYSTEM_PROMPT, buildUserText } from "@/lib/prompt";
import { checkGovernmentWarning } from "@/lib/warning-check";
import { caseInsensitiveMatch } from "@/lib/match";
import { MAX_IMAGE_BYTES, MAX_IMAGE_LABEL } from "@/lib/limits";

// Single-label verification. Accepts multipart/form-data: an `image` file plus
// the five expected field values. Makes one structured Claude call and returns
// the VerificationResponse. See docs/DATA-CONTRACT.md.
//
// The Claude API key lives only here, server-side — never sent to the browser.
// See docs/adr/0007-stack-and-deployment.md.

export const runtime = "nodejs";
export const maxDuration = 30;

// Constructed lazily so a missing key doesn't break `next build` or module load.
let _client: Anthropic | null = null;
function getClient(): Anthropic {
  if (!_client) _client = new Anthropic();
  return _client;
}

type MediaType = "image/jpeg" | "image/png" | "image/gif" | "image/webp";
const ALLOWED: MediaType[] = ["image/jpeg", "image/png", "image/gif", "image/webp"];

function field(form: FormData, key: string): string {
  const v = form.get(key);
  return typeof v === "string" ? v.trim() : "";
}

export async function POST(req: NextRequest) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart/form-data." }, { status: 400 });
  }

  const image = form.get("image");
  if (!(image instanceof File) || image.size === 0) {
    return NextResponse.json({ error: "No image uploaded." }, { status: 400 });
  }
  if (!ALLOWED.includes(image.type as MediaType)) {
    return NextResponse.json(
      { error: `Unsupported image type: ${image.type || "unknown"}. Use JPEG, PNG, GIF, or WebP.` },
      { status: 400 },
    );
  }
  if (image.size > MAX_IMAGE_BYTES) {
    return NextResponse.json(
      { error: `Image is too large (max ${MAX_IMAGE_LABEL}). Please use a smaller image.` },
      { status: 413 },
    );
  }

  const expected = {
    brand_name: field(form, "brand_name"),
    class_type: field(form, "class_type"),
    alcohol_content: field(form, "alcohol_content"),
    net_contents: field(form, "net_contents"),
    bottled_by: field(form, "bottled_by"),
  };

  const data = Buffer.from(await image.arrayBuffer()).toString("base64");

  // Hybrid key model (README → Deployment): a tester may supply their own Anthropic
  // key via the x-anthropic-key header; otherwise fall back to the shared demo key
  // (spend-capped in the Anthropic console). The key is used only for this request
  // and is never logged or stored.
  const userKey = req.headers.get("x-anthropic-key")?.trim();
  let client: Anthropic;
  try {
    client = userKey ? new Anthropic({ apiKey: userKey }) : getClient();
  } catch {
    return NextResponse.json(
      { error: "No API key available. Open “Use your own Anthropic API key” and paste a key to run a verification." },
      { status: 400 },
    );
  }

  try {
    const message = await client.messages.parse({
      model: "claude-sonnet-5",
      max_tokens: 4096,
      // Adaptive thinking (Sonnet 5 default). Disabling it did NOT improve latency
      // in testing (~12s either way — the cost is the vision + structured-output
      // call itself), so we keep it for fuzzy-match quality on ambiguous labels.
      thinking: { type: "adaptive" },
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: image.type as MediaType, data } },
            { type: "text", text: buildUserText(expected) },
          ],
        },
      ],
      output_config: { format: zodOutputFormat(ModelOutputSchema) },
    });

    // Per-label token usage — real cost signal, and confirms whether output
    // generation dominates latency (see docs/LIMITATIONS.md → Performance).
    const usage = message.usage;
    console.log(
      `[verify] tokens in=${usage.input_tokens} out=${usage.output_tokens} ` +
        `cache_read=${usage.cache_read_input_tokens ?? 0} model=${message.model}`,
    );

    const parsed = message.parsed_output;
    if (!parsed) {
      // refusal / max_tokens / non-conforming — see docs/adr/0010.
      return NextResponse.json(
        { error: "The model did not return a valid result. Try a clearer image." },
        { status: 502 },
      );
    }

    // Two deterministic overrides run over the model's verdicts:
    //  1. Government warning (ADR-0004): exact-wording + ALL-CAPS checks are
    //     authoritative; the model's bold/legibility verdict stands only if they pass.
    //  2. Simple fields (ADR-0005): when the label value differs from the expected
    //     value ONLY in letter case or whitespace, force `pass` — this removes the
    //     model non-determinism seen on all-caps labels.
    const fields: FieldVerdict[] = parsed.fields.map((f): FieldVerdict => {
      if (f.field === "government_warning") {
        const rule = checkGovernmentWarning(f.extracted_value);
        return rule.failed ? { ...f, status: "fail", note: rule.note } : f;
      }
      if (
        f.status !== "pass" &&
        f.extracted_value != null &&
        caseInsensitiveMatch(f.expected_value, f.extracted_value)
      ) {
        return { ...f, status: "pass", note: "Matches (differs only in letter case or spacing)." };
      }
      return f;
    });

    const response: VerificationResponse = {
      overall_status: rollup(fields),
      fields,
    };
    return NextResponse.json(response);
  } catch (err) {
    // Log the real cause server-side; never leak upstream error text to the user.
    console.error("[verify] upstream error:", err);

    if (err instanceof Anthropic.APIConnectionError) {
      return NextResponse.json(
        { error: "Could not reach the verification service. Please try again." },
        { status: 503 },
      );
    }
    if (err instanceof Anthropic.APIError) {
      // Shared demo key out of credit (spend cap hit) — nudge the tester to bring
      // their own key so testing can continue.
      if (err.status === 400 && /credit balance|insufficient|quota|billing/i.test(err.message ?? "")) {
        return NextResponse.json(
          {
            error: userKey
              ? "Your Anthropic API key has insufficient credits. Add credit or use a different key."
              : "The shared demo quota has been used up. Open “Use your own Anthropic API key” and paste your key to keep testing.",
          },
          { status: 400 },
        );
      }
      if (err.status === 401 || err.status === 403) {
        return NextResponse.json(
          {
            error: userKey
              ? "The API key you entered was rejected. Check the key and try again."
              : "The verification service is misconfigured. Please contact an administrator.",
          },
          { status: userKey ? 400 : 502 },
        );
      }
      if (err.status === 429) {
        return NextResponse.json(
          { error: "The verification service is busy right now. Wait a moment and try again." },
          { status: 503 },
        );
      }
      if (err.status === 413) {
        return NextResponse.json(
          { error: `That image is too large to process (max ${MAX_IMAGE_LABEL}).` },
          { status: 413 },
        );
      }
    }
    return NextResponse.json(
      { error: "Verification failed due to a service error. Please try again." },
      { status: 502 },
    );
  }
}
