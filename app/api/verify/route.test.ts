import { describe, it, expect, vi } from "vitest";

// Mock the Anthropic SDK so the route runs with no key and no network.
// vi.hoisted lets the mock factory reference the shared spy + error classes.
const { parseMock, MockAPIError, MockAPIConnectionError } = vi.hoisted(() => {
  class MockAPIError extends Error {
    status?: number;
    constructor(status?: number) {
      super("mock upstream error");
      this.status = status;
    }
  }
  class MockAPIConnectionError extends MockAPIError {}
  return { parseMock: vi.fn(), MockAPIError, MockAPIConnectionError };
});
vi.mock("@anthropic-ai/sdk", () => {
  const Anthropic = class {
    messages = { parse: parseMock };
  };
  return {
    default: Object.assign(Anthropic, {
      APIError: MockAPIError,
      APIConnectionError: MockAPIConnectionError,
    }),
  };
});

import { POST } from "@/app/api/verify/route";
import { CANONICAL_WARNING } from "@/lib/warning";

function post(body: BodyInit, headers?: Record<string, string>) {
  const req = new Request("http://localhost/api/verify", { method: "POST", body, headers });
  // The handler only uses req.formData(); a plain Request suffices.
  return POST(req as never);
}

describe("POST /api/verify — input validation", () => {
  it("400 when the body is not multipart/form-data", async () => {
    const res = await post(JSON.stringify({}), { "content-type": "application/json" });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/multipart/i);
  });

  it("400 when no image is uploaded", async () => {
    const fd = new FormData();
    fd.set("brand_name", "Test");
    const res = await post(fd);
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/no image/i);
  });

  it("400 on an unsupported image type", async () => {
    const fd = new FormData();
    fd.set("image", new File(["x"], "a.txt", { type: "text/plain" }));
    const res = await post(fd);
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/unsupported image type/i);
  });
});

describe("POST /api/verify — government-warning override", () => {
  it("forces the warning to fail when the caps rule is violated, even if the model passed it", async () => {
    parseMock.mockResolvedValueOnce({
      parsed_output: {
        fields: [
          { field: "brand_name", label: "Brand Name", expected_value: "X", extracted_value: "X", status: "pass", note: "" },
          {
            field: "government_warning",
            label: "Government Health Warning",
            expected_value: CANONICAL_WARNING,
            // Model read the header in title case but (wrongly) called it pass.
            extracted_value: CANONICAL_WARNING.replace("GOVERNMENT WARNING:", "Government Warning:"),
            status: "pass",
            note: "looks fine",
          },
        ],
      },
      usage: { input_tokens: 1234, output_tokens: 567, cache_read_input_tokens: 0 },
      model: "claude-sonnet-5",
    });

    const fd = new FormData();
    fd.set("image", new File([new Uint8Array([1, 2, 3])], "label.png", { type: "image/png" }));
    fd.set("brand_name", "X");

    const res = await post(fd);
    expect(res.status).toBe(200);

    const json = await res.json();
    const warning = json.fields.find((f: { field: string }) => f.field === "government_warning");
    expect(warning.status).toBe("fail");
    expect(warning.note).toMatch(/capital letters/i);
    expect(json.overall_status).toBe("fail");
  });
});

describe("POST /api/verify — upstream error mapping", () => {
  function validForm() {
    const fd = new FormData();
    fd.set("image", new File([new Uint8Array([1, 2, 3])], "label.png", { type: "image/png" }));
    return fd;
  }

  it("maps a 401 to a clean message without leaking the cause", async () => {
    parseMock.mockRejectedValueOnce(new MockAPIError(401));
    const res = await post(validForm());
    expect(res.status).toBe(502);
    const err = (await res.json()).error;
    expect(err).toMatch(/misconfigured/i);
    expect(err).not.toMatch(/x-api-key|api key|401/i);
  });

  it("maps a 429 to a busy message", async () => {
    parseMock.mockRejectedValueOnce(new MockAPIError(429));
    const res = await post(validForm());
    expect(res.status).toBe(503);
    expect((await res.json()).error).toMatch(/busy/i);
  });

  it("maps a connection error to a reachability message", async () => {
    parseMock.mockRejectedValueOnce(new MockAPIConnectionError());
    const res = await post(validForm());
    expect(res.status).toBe(503);
    expect((await res.json()).error).toMatch(/reach/i);
  });
});
