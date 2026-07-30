import { normalizeCslb, normalizeEmail, normalizePhone, type CheckStatus } from "@contractor-audit/shared";
import { CHECK_REGISTRY } from "./registry.js";
import { pointsFor } from "./scoring.js";
import type { BusinessFacts, CheckResult, CrawledPage, SemanticAnalysis } from "./types.js";

const socialHosts = ["facebook.com", "instagram.com", "linkedin.com", "youtube.com", "tiktok.com", "yelp.com"];
const result = (key: string, status: CheckStatus, evidence: CheckResult["evidence"], recommendation?: string): CheckResult => {
  const definition = CHECK_REGISTRY.find((item) => item.key === key);
  if (!definition) throw new Error(`Unregistered check ${key}`);
  return { ...definition, status, pointsAwarded: pointsFor(definition.weight, status), evidence, recommendation: recommendation ?? definition.remediation };
};
const yesNo = (key: string, found: boolean, label: string, value: string) => result(key, found ? "passed" : "failed", [{ label, value }]);

export interface DeterministicContext {
  pages: CrawledPage[];
  business: BusinessFacts;
  homepage: CrawledPage | undefined;
  render: { desktop: boolean; mobile: boolean; overflow: boolean | null };
  brokenLinks: Array<{ url: string; status: number }>;
  pageSpeed?: { performance: number; accessibility: number; seo: number };
}

export function runDeterministicChecks(ctx: DeterministicContext): CheckResult[] {
  const { homepage: home, business } = ctx;
  const text = ctx.pages.map((page) => page.text).join(" ").toLowerCase();
  const links = ctx.pages.flatMap((page) => page.links);
  const images = ctx.pages.flatMap((page) => page.images);
  const phone = normalizePhone(business.phone);
  const email = normalizeEmail(business.email);
  const matchedPhone = ctx.pages.some((page) => page.contacts.phones.some((value) => normalizePhone(value).includes(phone)));
  const matchedEmail = ctx.pages.some((page) => page.contacts.emails.some((value) => normalizeEmail(value) === email));
  const license = normalizeCslb(business.cslbNumber);
  const licenseFound = text.replace(/\D/g, "").includes(license);
  const contactFound = links.some((link) => /contact/i.test(`${link.text} ${link.href}`)) || /contact us|get in touch/i.test(text);
  const missingAlt = images.filter((image) => !image.alt.trim()).length;
  const h1s = home?.headings.filter((heading) => heading.level === 1).length ?? 0;
  const output: CheckResult[] = [
    yesNo("url_resolves", Boolean(home), "DNS", home ? "Resolved" : "No page returned"),
    yesNo("loads", Boolean(home && home.status >= 200 && home.status < 400), "Homepage response", home ? `${home.status} ${home.finalUrl}` : "Unavailable"),
    yesNo("https", home?.finalUrl.startsWith("https://") ?? false, "Final URL", home?.finalUrl ?? business.websiteUrl),
    result("certificate", home?.finalUrl.startsWith("https://") ? "passed" : "unable_to_verify", [{ label: "TLS", value: home?.finalUrl.startsWith("https://") ? "TLS connection succeeded" : "HTTPS was not used" }]),
    yesNo("redirects", Boolean(home), "Redirect result", home ? `Ended at ${home.finalUrl}` : "Could not verify"),
    yesNo("http_status", Boolean(home && home.status >= 200 && home.status < 400), "HTTP status", String(home?.status ?? "Unavailable")),
    yesNo("viewport", home?.hasViewport ?? false, "Viewport meta", home?.hasViewport ? "Configured" : "Missing"),
    yesNo("desktop_render", ctx.render.desktop, "Desktop screenshot", ctx.render.desktop ? "Captured" : "Not captured"),
    yesNo("mobile_render", ctx.render.mobile, "Mobile screenshot", ctx.render.mobile ? "Captured" : "Not captured"),
    result("broken_links", ctx.brokenLinks.length === 0 ? "passed" : ctx.brokenLinks.length <= 2 ? "warning" : "failed",
      ctx.brokenLinks.length ? ctx.brokenLinks.slice(0, 10).map((link) => ({ label: `HTTP ${link.status}`, value: link.url })) : [{ label: "Checked links", value: "No broken internal links found" }]),
    yesNo("title", Boolean(home?.title.trim()), "Title", home?.title || "Missing"),
    yesNo("meta_description", Boolean(home?.metaDescription.trim()), "Meta description", home?.metaDescription || "Missing"),
    yesNo("favicon", Boolean(home?.favicon), "Favicon", home?.favicon || "Missing"),
    yesNo("privacy", links.some((link) => /privacy/i.test(`${link.text} ${link.href}`)), "Privacy link", links.find((link) => /privacy/i.test(`${link.text} ${link.href}`))?.href ?? "Not found"),
    yesNo("business_name", text.includes(business.businessName.toLowerCase()), "Submitted name", business.businessName),
    yesNo("cslb", licenseFound, "Submitted CSLB", business.cslbNumber),
    yesNo("phone", matchedPhone, "Submitted phone", business.phone),
    yesNo("tel_link", links.some((link) => link.href.startsWith("tel:")), "Telephone link", links.find((link) => link.href.startsWith("tel:"))?.href ?? "Not found"),
    yesNo("email", matchedEmail, "Submitted email", business.email),
    yesNo("mailto_link", links.some((link) => link.href.startsWith("mailto:")), "Email link", links.find((link) => link.href.startsWith("mailto:"))?.href ?? "Not found"),
    yesNo("contact", contactFound, "Contact path", contactFound ? "Contact page or section found" : "Not found"),
    yesNo("social_links", links.some((link) => socialHosts.some((host) => link.href.includes(host))), "Social profiles", links.filter((link) => socialHosts.some((host) => link.href.includes(host))).map((link) => link.href).slice(0, 4).join(", ") || "None found"),
    result("horizontal_overflow", ctx.render.overflow === null ? "unable_to_verify" : ctx.render.overflow ? "failed" : "passed", [{ label: "Mobile layout", value: ctx.render.overflow === null ? "Not measured" : ctx.render.overflow ? "Horizontal overflow detected" : "Fits viewport" }]),
    result("alt_text", images.length === 0 ? "not_applicable" : missingAlt === 0 ? "passed" : missingAlt / images.length < 0.25 ? "warning" : "failed", [{ label: "Image alt text", value: `${missingAlt} of ${images.length} images missing alt text` }]),
    result("headings", h1s === 1 ? "passed" : h1s === 0 ? "failed" : "warning", [{ label: "Heading summary", value: `${h1s} H1; ${home?.headings.length ?? 0} headings total` }])
  ];
  for (const [key, label, value] of [
    ["pagespeed_performance", "Performance", ctx.pageSpeed?.performance],
    ["pagespeed_accessibility", "Accessibility", ctx.pageSpeed?.accessibility],
    ["pagespeed_seo", "SEO", ctx.pageSpeed?.seo]
  ] as const) {
    output.push(value === undefined
      ? result(key, "unable_to_verify", [{ label, value: "PageSpeed API is not configured" }])
      : result(key, value >= 90 ? "passed" : value >= 60 ? "warning" : "failed", [{ label, value: `${value}/100` }]));
  }
  return output;
}

export function semanticChecks(analysis: SemanticAnalysis): CheckResult[] {
  const map = [
    ["services", analysis.services],
    ["service_areas", analysis.serviceAreas],
    ["quote_cta", analysis.quoteCallToAction],
    ["portfolio", analysis.projectImages]
  ] as const;
  return map.map(([key, finding]) => ({
    ...result(key, finding.found ? "passed" : finding.confidence < 0.5 ? "warning" : "failed",
      finding.evidence.map((value) => ({ label: "Page evidence", value })),
      analysis.recommendations.find((item) => item.checkKey === key)?.suggestedFix),
    usedAi: true
  }));
}
