import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { ModelOutputSchema, rollup, type FieldVerdict, type VerificationResponse } from "@/lib/schema";
import { SYSTEM_PROMPT, buildUserText } from "@/lib/prompt";
import { checkGovernmentWarning } from "@/lib/warning-check";

// Single-label verification. Accepts multipart/form-data: an `image` file plus
// the four expected field values. Makes one structured Claude call and returns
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

  const expected = {
    brand_name: field(form, "brand_name"),
    class_type: field(form, "class_type"),
    alcohol_content: field(form, "alcohol_content"),
    net_contents: field(form, "net_contents"),
  };

  const data = Buffer.from(await image.arrayBuffer()).toString("base64");

  try {
    const message = await getClient().messages.parse({
      model: "claude-sonnet-5",
      max_tokens: 4096,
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

    const parsed = message.parsed_output;
    if (!parsed) {
      // refusal / max_tokens / non-conforming — see docs/adr/0010.
      return NextResponse.json(
        { error: "The model did not return a valid result. Try a clearer image." },
        { status: 502 },
      );
    }

    // Deterministic government-warning override (ADR-0004): the exact-wording and
    // ALL-CAPS checks are authoritative over the model. The model's bold/legibility
    // verdict stands only when these rules pass.
    const fields: FieldVerdict[] = parsed.fields.map((f): FieldVerdict => {
      if (f.field !== "government_warning") return f;
      const rule = checkGovernmentWarning(f.extracted_value);
      return rule.failed ? { ...f, status: "fail", note: rule.note } : f;
    });

    const response: VerificationResponse = {
      overall_status: rollup(fields),
      fields,
    };
    return NextResponse.json(response);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Verification failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
