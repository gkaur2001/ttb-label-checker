import { describe, it, expect } from "vitest";
import { rollup, type FieldVerdict, type Status } from "@/lib/schema";

function f(status: Status): FieldVerdict {
  return {
    field: "brand_name",
    label: "Brand Name",
    expected_value: "",
    extracted_value: "",
    status,
    note: "",
  };
}

describe("rollup (overall_status = worst field)", () => {
  it("is pass when all fields pass", () => {
    expect(rollup([f("pass"), f("pass")])).toBe("pass");
  });

  it("is warning when any warning and no fail", () => {
    expect(rollup([f("pass"), f("warning")])).toBe("warning");
  });

  it("is fail when any fail (fail outranks warning)", () => {
    expect(rollup([f("warning"), f("fail"), f("pass")])).toBe("fail");
  });

  it("is pass for an empty field list", () => {
    expect(rollup([])).toBe("pass");
  });
});
