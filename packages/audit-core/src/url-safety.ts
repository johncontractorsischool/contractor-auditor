import dns from "node:dns/promises";
import { domainToASCII } from "node:url";
import ipaddr from "ipaddr.js";

export class UrlSafetyError extends Error {
  override name = "UrlSafetyError";
}
export type DnsResolver = (hostname: string, options: { all: true; verbatim: true }) => Promise<Array<{ address: string; family: number }>>;

const blockedHosts = new Set(["localhost", "localhost.localdomain", "metadata.google.internal", "metadata.azure.internal"]);
const blockedRanges = new Set([
  "unspecified", "broadcast", "multicast", "linkLocal", "loopback", "private", "reserved",
  "carrierGradeNat", "uniqueLocal", "ipv4Mapped"
]);

function parseUnusualIpv4(host: string): string | null {
  if (/^\d+$/.test(host)) {
    const value = Number(host);
    if (!Number.isSafeInteger(value) || value < 0 || value > 0xffffffff) return null;
    return [value >>> 24, value >>> 16 & 255, value >>> 8 & 255, value & 255].join(".");
  }
  const pieces = host.split(".");
  if (!pieces.every((part) => /^(?:0x[\da-f]+|0[0-7]+|\d+)$/i.test(part))) return null;
  const nums = pieces.map((part) => part.toLowerCase().startsWith("0x") ? Number.parseInt(part.slice(2), 16) : /^0\d/.test(part) ? Number.parseInt(part, 8) : Number(part));
  if (nums.some((value) => !Number.isInteger(value) || value < 0 || value > 255)) return null;
  return nums.join(".");
}

export function normalizeUrl(raw: string): string {
  let url: URL;
  try { url = new URL(raw.trim()); } catch { throw new UrlSafetyError("Invalid URL"); }
  if (!["http:", "https:"].includes(url.protocol)) throw new UrlSafetyError("Only HTTP(S) is allowed");
  if (url.username || url.password) throw new UrlSafetyError("Credentials are not allowed");
  url.hostname = domainToASCII(url.hostname.toLowerCase());
  if (!url.hostname) throw new UrlSafetyError("Invalid hostname");
  url.hash = "";
  if ((url.protocol === "https:" && url.port === "443") || (url.protocol === "http:" && url.port === "80")) url.port = "";
  url.pathname = url.pathname.replace(/\/{2,}/g, "/");
  return url.toString();
}

export function assertPublicAddress(address: string): void {
  const unusual = parseUnusualIpv4(address);
  const candidate = unusual ?? address.replace(/^\[|\]$/g, "");
  let parsed: ipaddr.IPv4 | ipaddr.IPv6;
  try { parsed = ipaddr.parse(candidate); } catch { throw new UrlSafetyError("Invalid network address"); }
  if (parsed.kind() === "ipv6" && (parsed as ipaddr.IPv6).isIPv4MappedAddress()) throw new UrlSafetyError("Mapped addresses are blocked");
  if (blockedRanges.has(parsed.range())) throw new UrlSafetyError("Private network address blocked");
}

export async function assertSafeUrl(
  raw: string,
  resolver: DnsResolver = (hostname, options) => dns.lookup(hostname, options),
  allowedDevelopmentHosts: readonly string[] = []
): Promise<{ url: URL; addresses: string[] }> {
  const normalized = normalizeUrl(raw);
  const url = new URL(normalized);
  if (blockedHosts.has(url.hostname) || url.hostname.endsWith(".localhost") || url.hostname.endsWith(".internal")) {
    throw new UrlSafetyError("Internal hostname blocked");
  }
  if (allowedDevelopmentHosts.includes(url.hostname)) return { url, addresses: [url.hostname] };
  const literalHost = url.hostname.replace(/^\[|\]$/g, "");
  if (ipaddr.isValid(literalHost) || parseUnusualIpv4(literalHost)) {
    assertPublicAddress(literalHost);
    return { url, addresses: [literalHost] };
  }
  let records: Array<{ address: string; family: number }>;
  try { records = await resolver(url.hostname, { all: true, verbatim: true }); } catch { throw new UrlSafetyError("DNS resolution failed"); }
  if (!Array.isArray(records) || records.length === 0) throw new UrlSafetyError("DNS returned no addresses");
  for (const record of records) assertPublicAddress(record.address);
  return { url, addresses: records.map((record) => record.address) };
}

export function isInternalLink(href: string, base: string): boolean {
  try {
    const target = new URL(href, base);
    const origin = new URL(base);
    return ["http:", "https:"].includes(target.protocol) && target.hostname === origin.hostname;
  } catch { return false; }
}

export function normalizeCrawlUrl(raw: string, base?: string): string {
  const value = base ? new URL(raw, base) : new URL(raw);
  value.hash = "";
  value.searchParams.sort();
  if (value.pathname !== "/") value.pathname = value.pathname.replace(/\/$/, "");
  return value.toString();
}
