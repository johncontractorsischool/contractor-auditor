import { describe, expect, it } from "vitest";
import { scoreAudit } from "./scoring.js";
import { getCheck } from "./registry.js";
import type { CheckResult } from "./types.js";
const make = (key: string, status: CheckResult["status"], pointsAwarded: number): CheckResult => ({ ...getCheck(key), status, pointsAwarded, evidence: [], recommendation: "" });
describe("normalized scoring", () => {
  it("excludes unavailable/manual/not-applicable weight", () => {
    const result = scoreAudit([make("loads","passed",12), make("https","failed",0), make("pagespeed_seo","unable_to_verify",0), make("portfolio","not_applicable",0)]);
    expect(result.score).toBe(60);
    expect(result.available).toBe(20);
  });
  it("awards half credit to warnings", () => {
    expect(scoreAudit([make("loads","warning",6)])).toMatchObject({ score: 50, label: "Needs Improvement" });
  });
});
