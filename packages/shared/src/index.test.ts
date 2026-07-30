import { describe, expect, it } from "vitest";
import { canTransition, normalizeCslb, normalizeEmail, normalizePhone, readinessLabel } from "./index.js";
describe("contact normalization", () => {
  it("normalizes North American phone variants", () => {
    expect(normalizePhone("+1 (916) 555-0188")).toBe("9165550188");
    expect(normalizePhone("916.555.0188")).toBe("9165550188");
  });
  it("normalizes matching identifiers", () => {
    expect(normalizeCslb("CSLB #01122334")).toBe("1122334");
    expect(normalizeEmail(" Owner@Example.COM ")).toBe("owner@example.com");
  });
});
describe("audit state transitions", () => {
  it("allows only the durable forward path and failed retry", () => {
    expect(canTransition("queued", "crawling")).toBe(true);
    expect(canTransition("crawling", "completed")).toBe(false);
    expect(canTransition("failed", "queued")).toBe(true);
    expect(canTransition("completed", "queued")).toBe(false);
  });
  it("assigns labels at exact boundaries", () => {
    expect([49,50,74,75,89,90].map(readinessLabel)).toEqual(["Not Ready","Needs Improvement","Needs Improvement","Customer Ready","Customer Ready","Industry Standard"]);
  });
});
