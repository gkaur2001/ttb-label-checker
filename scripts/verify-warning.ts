import { checkGovernmentWarning } from "@/lib/warning-check";
import { CANONICAL_WARNING } from "@/lib/warning";

// Pure-function checks for the deterministic government-warning rules (ADR-0004).
// No API key or image needed — this is exactly the part of the pipeline that can
// be verified in isolation. Run with: npm test

interface Case {
  name: string;
  input: string | null;
  expectFailed: boolean;
}

const cases: Case[] = [
  {
    name: "exact canonical warning -> pass (defer to model)",
    input: CANONICAL_WARNING,
    expectFailed: false,
  },
  {
    name: "correct wording, different line wrapping -> pass",
    input: CANONICAL_WARNING.replace(/ /g, "\n  "),
    expectFailed: false,
  },
  {
    name: "title-case header 'Government Warning:' -> fail (caps)",
    input: CANONICAL_WARNING.replace("GOVERNMENT WARNING:", "Government Warning:"),
    expectFailed: true,
  },
  {
    name: "altered wording -> fail",
    input: "GOVERNMENT WARNING: Drinking alcohol is bad for your health.",
    expectFailed: true,
  },
  {
    name: "missing warning (null) -> fail",
    input: null,
    expectFailed: true,
  },
  {
    name: "empty / whitespace only -> fail",
    input: "   \n  ",
    expectFailed: true,
  },
];

let failures = 0;
for (const c of cases) {
  const res = checkGovernmentWarning(c.input);
  const ok = res.failed === c.expectFailed;
  if (!ok) failures++;
  const detail = res.failed ? `  -> ${res.note}` : "";
  console.log(`${ok ? "PASS" : "FAIL"}  ${c.name}${detail}`);
}

console.log(`\n${cases.length - failures}/${cases.length} cases passed`);
process.exit(failures === 0 ? 0 : 1);
