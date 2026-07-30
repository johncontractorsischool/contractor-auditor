import * as cheerio from "cheerio";
import { chromium, type Browser } from "playwright";
import http from "node:http";
import https from "node:https";
import { assertSafeUrl, isInternalLink, normalizeCrawlUrl } from "@contractor-audit/audit-core";
import type { CrawledPage } from "@contractor-audit/audit-core";

const USER_AGENT = "ContractorOnlinePresenceAudit/1.0 (+https://contractoraudit.example/about)";
const BLOCKED_PATH = /(?:^|\/)(?:logout|signout|cart|checkout|admin|account|delete|remove)(?:\/|$)/i;
const HTML = /text\/html|application\/xhtml\+xml/i;
const MAX_BYTES = 2_000_000;
const MAX_REDIRECTS = 5;

export interface CrawlOptions {
  maxPages?: number;
  maxDurationMs?: number;
  delayMs?: number;
  allowedDevelopmentHosts?: string[];
}
export interface CrawlOutput {
  pages: CrawledPage[];
  screenshots: { desktop?: Uint8Array; mobile?: Uint8Array };
  render: { desktop: boolean; mobile: boolean; overflow: boolean | null };
  brokenLinks: Array<{ url: string; status: number }>;
}

async function safeFetch(raw: string, options: CrawlOptions, method: "GET" | "HEAD" = "GET") {
  let current = raw;
  for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
    const resolved = await assertSafeUrl(current, undefined, options.allowedDevelopmentHosts);
    const address = resolved.addresses[0]!;
    const response = await new Promise<{ status: number; ok: boolean; headers: Headers; text(): Promise<string> }>((resolve, reject) => {
      const transport = resolved.url.protocol === "https:" ? https : http;
      const request = transport.request(resolved.url, {
        method, headers: { "user-agent": USER_AGENT, accept: "text/html,application/xhtml+xml" },
        timeout: 12_000,
        lookup: (_hostname, _options, callback) => callback(null, address, address.includes(":") ? 6 : 4)
      }, (incoming) => {
        const chunks: Buffer[] = []; let bytes = 0;
        incoming.on("data", (chunk: Buffer) => {
          bytes += chunk.length;
          if (bytes > MAX_BYTES) request.destroy(new Error("Response exceeds size limit"));
          else chunks.push(chunk);
        });
        incoming.on("end", () => {
          const headers = new Headers();
          for (const [key, value] of Object.entries(incoming.headers)) {
            if (Array.isArray(value)) value.forEach((item) => headers.append(key, item));
            else if (value !== undefined) headers.set(key, value);
          }
          const body = Buffer.concat(chunks).toString("utf8");
          resolve({ status: incoming.statusCode ?? 0, ok: Boolean(incoming.statusCode && incoming.statusCode >= 200 && incoming.statusCode < 300), headers, text: async () => body });
        });
      });
      request.on("timeout", () => request.destroy(new Error("Request timed out")));
      request.on("error", reject);
      request.end();
    });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      if (!location || redirects === MAX_REDIRECTS) throw new Error("Invalid redirect chain");
      current = new URL(location, current).toString();
      continue;
    }
    return { response, finalUrl: current };
  }
  throw new Error("Too many redirects");
}

function parsePage(requestedUrl: string, finalUrl: string, status: number, html: string): CrawledPage {
  const $ = cheerio.load(html);
  $("script,style,noscript,template,svg").remove();
  const links = $("a[href]").map((_, el) => {
    const raw = $(el).attr("href") ?? "";
    let href = raw;
    try { href = new URL(raw, finalUrl).toString(); } catch { /* retained for evidence */ }
    return { href, text: $(el).text().trim().replace(/\s+/g, " ").slice(0, 200), internal: isInternalLink(raw, finalUrl) };
  }).get();
  const forms = $("form").map((_, el) => ({
    action: $(el).attr("action") ?? "", method: ($(el).attr("method") ?? "get").toUpperCase(),
    fields: $(el).find("input,textarea,select").map((__, field) => $(field).attr("name") ?? $(field).attr("type") ?? "field").get()
  })).get();
  const images = $("img").map((_, el) => ({
    src: new URL($(el).attr("src") ?? "", finalUrl).toString(), alt: $(el).attr("alt") ?? ""
  })).get();
  const text = $("body").text().replace(/\s+/g, " ").trim().slice(0, 100_000);
  const phoneMatches = text.match(/(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}/g) ?? [];
  const emailMatches = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) ?? [];
  return {
    url: requestedUrl, finalUrl, status, title: $("title").first().text().trim().slice(0, 300),
    metaDescription: $('meta[name="description"]').attr("content")?.trim().slice(0, 1000) ?? "",
    text, headings: $("h1,h2,h3,h4,h5,h6").map((_, el) => ({ level: Number(el.tagName.slice(1)), text: $(el).text().trim().replace(/\s+/g, " ").slice(0, 300) })).get(),
    links, forms, images, contacts: { phones: [...new Set(phoneMatches)], emails: [...new Set(emailMatches.map((value) => value.toLowerCase()))] },
    hasViewport: Boolean($('meta[name="viewport"]').attr("content")),
    favicon: $('link[rel~="icon"]').attr("href") ? new URL($('link[rel~="icon"]').attr("href")!, finalUrl).toString() : null
  };
}

const priority = (url: string) => {
  const value = new URL(url).pathname;
  if (value === "/") return 0;
  const terms = ["about", "service", "area", "contact", "gallery", "portfolio", "privacy"];
  const index = terms.findIndex((term) => value.toLowerCase().includes(term));
  return index < 0 ? 99 : index + 1;
};

async function inspectWithBrowser(browser: Browser, url: string, viewport: { width: number; height: number }, options: CrawlOptions) {
  const page = await browser.newPage({ viewport, userAgent: USER_AGENT });
  const auditedHost = new URL(url).hostname;
  await page.route("**/*", async (route) => {
    try {
      const target = route.request().url();
      if (!["http:", "https:"].includes(new URL(target).protocol)) return route.abort("blockedbyclient");
      if (new URL(target).hostname !== auditedHost) return route.abort("blockedbyclient");
      await assertSafeUrl(target, undefined, options.allowedDevelopmentHosts);
      await route.continue();
    } catch { await route.abort("blockedbyclient"); }
  });
  try {
    await page.goto(url, { waitUntil: "networkidle", timeout: 20_000 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2);
    const screenshot = await page.screenshot({ type: "png", fullPage: true });
    return { screenshot: new Uint8Array(screenshot), overflow };
  } finally { await page.close(); }
}

async function discoverSitemap(origin: string, options: CrawlOptions): Promise<string[]> {
  try {
    const { response, finalUrl } = await safeFetch(new URL("/sitemap.xml", origin).toString(), options);
    if (!response.ok) return [];
    const xml = (await response.text()).slice(0, MAX_BYTES);
    const $ = cheerio.load(xml, { xmlMode: true });
    return $("loc").map((_, el) => $(el).text().trim()).get().filter((url) => isInternalLink(url, finalUrl));
  } catch { return []; }
}

export async function crawlWebsite(startUrl: string, options: CrawlOptions = {}): Promise<CrawlOutput> {
  const maxPages = Math.min(options.maxPages ?? 20, 20);
  const deadline = Date.now() + Math.min(options.maxDurationMs ?? 120_000, 180_000);
  const safeStart = await assertSafeUrl(startUrl, undefined, options.allowedDevelopmentHosts);
  const start = normalizeCrawlUrl(safeStart.url.toString());
  const sitemap = await discoverSitemap(start, options);
  const queue = [...new Set([start, ...sitemap.map((url) => normalizeCrawlUrl(url))])].sort((a, b) => priority(a) - priority(b));
  const seen = new Set<string>();
  const pages: CrawledPage[] = [];
  while (queue.length && pages.length < maxPages && Date.now() < deadline) {
    const url = queue.shift()!;
    if (seen.has(url) || BLOCKED_PATH.test(new URL(url).pathname)) continue;
    seen.add(url);
    try {
      const { response, finalUrl } = await safeFetch(url, options);
      const length = Number(response.headers.get("content-length") ?? 0);
      if (!HTML.test(response.headers.get("content-type") ?? "") || length > MAX_BYTES) continue;
      const html = (await response.text()).slice(0, MAX_BYTES);
      const page = parsePage(url, finalUrl, response.status, html);
      pages.push(page);
      for (const link of page.links.filter((item) => item.internal)) {
        try {
          const normalized = normalizeCrawlUrl(link.href, finalUrl);
          if (!seen.has(normalized) && !BLOCKED_PATH.test(new URL(normalized).pathname)) queue.push(normalized);
        } catch { /* invalid link is evidence, not a crawl failure */ }
      }
      queue.sort((a, b) => priority(a) - priority(b));
    } catch {
      pages.push({ url, finalUrl: url, status: 0, title: "", metaDescription: "", text: "", headings: [], links: [], forms: [], images: [], contacts: { phones: [], emails: [] }, hasViewport: false, favicon: null, crawlError: "Page could not be safely retrieved" });
    }
    if (options.delayMs !== 0) await new Promise((resolve) => setTimeout(resolve, options.delayMs ?? 250));
  }
  const home = pages[0];
  const brokenLinks: Array<{ url: string; status: number }> = [];
  for (const url of [...new Set(pages.flatMap((page) => page.links.filter((link) => link.internal).map((link) => link.href)))].slice(0, 50)) {
    try {
      const { response } = await safeFetch(url, options, "HEAD");
      if (response.status >= 400) brokenLinks.push({ url, status: response.status });
    } catch { brokenLinks.push({ url, status: 0 }); }
  }
  const output: CrawlOutput = { pages, screenshots: {}, render: { desktop: false, mobile: false, overflow: null }, brokenLinks };
  if (home && home.status > 0) {
    const pinned = await assertSafeUrl(home.finalUrl, undefined, options.allowedDevelopmentHosts);
    const browser = await chromium.launch({
      headless: true,
      args: [`--host-resolver-rules=MAP ${pinned.url.hostname} ${pinned.addresses[0]!},EXCLUDE localhost`]
    });
    try {
      const desktop = await inspectWithBrowser(browser, home.finalUrl, { width: 1440, height: 900 }, options);
      output.screenshots.desktop = desktop.screenshot; output.render.desktop = true;
      const mobile = await inspectWithBrowser(browser, home.finalUrl, { width: 390, height: 844 }, options);
      output.screenshots.mobile = mobile.screenshot; output.render.mobile = true; output.render.overflow = mobile.overflow;
    } finally { await browser.close(); }
  }
  return output;
}
