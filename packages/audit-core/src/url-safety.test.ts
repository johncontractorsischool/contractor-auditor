import { describe, expect, it } from "vitest";
import { assertPublicAddress, assertSafeUrl, isInternalLink, normalizeCrawlUrl, normalizeUrl } from "./url-safety.js";
const resolver = async () => [{ address: "93.184.216.34", family: 4 }] as never;
describe("URL normalization", () => {
  it("normalizes hosts, ports, fragments and paths", () => {
    expect(normalizeUrl("HTTPS://ExAmPle.COM:443/a//b#x")).toBe("https://example.com/a/b");
    expect(normalizeCrawlUrl("https://example.com/a/?z=2&a=1#x")).toBe("https://example.com/a?a=1&z=2");
  });
  it("classifies only same-host HTTP links as internal", () => {
    expect(isInternalLink("/services", "https://example.com")).toBe(true);
    expect(isInternalLink("https://evil.example/services", "https://example.com")).toBe(false);
    expect(isInternalLink("mailto:a@example.com", "https://example.com")).toBe(false);
  });
});
describe("SSRF protection", () => {
  it.each(["127.0.0.1","10.0.0.1","172.16.0.1","192.168.1.1","169.254.169.254","0.0.0.0","224.0.0.1","::1","fe80::1","fc00::1","::ffff:127.0.0.1"])("blocks %s", (address) => {
    expect(() => assertPublicAddress(address)).toThrow();
  });
  it.each(["http://2130706433","http://0x7f000001","http://0177.0.0.1","http://[::1]","http://user:pass@example.com","file:///etc/passwd"])("blocks common bypass %s", async (url) => {
    await expect(assertSafeUrl(url, resolver)).rejects.toThrow();
  });
  it("rejects any private DNS answer and supports internationalized names", async () => {
    const rebound = async () => [{ address: "93.184.216.34", family: 4 }, { address: "127.0.0.1", family: 4 }] as never;
    await expect(assertSafeUrl("https://example.com", rebound)).rejects.toThrow();
    expect(normalizeUrl("https://münich.example")).toContain("xn--mnich-kva.example");
  });
  it("allows a public resolved URL", async () => {
    await expect(assertSafeUrl("https://example.com", resolver)).resolves.toMatchObject({ addresses: ["93.184.216.34"] });
  });
});
