import { CHECK_REGISTRY } from "@contractor-audit/audit-core";
import type { CheckStatus } from "@contractor-audit/shared";

const states: Record<string, CheckStatus> = {
  cslb: "failed", service_areas: "warning", alt_text: "warning", privacy: "failed",
  social_links: "warning", pagespeed_performance: "warning", portfolio: "passed"
};
export const demoBusiness = {
  id: "9a0b1795-309e-481b-9661-092dd1f57dc0", business_name: "Golden State Home Works",
  cslb_number: "1122334", phone: "(916) 555-0188", email: "hello@goldenstatehomeworks.com",
  service_areas: ["Sacramento", "Roseville", "Folsom"], website: { id: "6a46f170-932e-40fc-8de4-b12cd64cb990", url: "https://goldenstatehomeworks.example" }
};
export const demoRuns = [
  { id: "11111111-1111-4111-8111-111111111111", status: "completed", overall_score: 78, readiness_label: "Customer Ready", pages_crawled: 12, created_at: "2026-07-29T17:30:00Z" },
  { id: "22222222-2222-4222-8222-222222222222", status: "completed", overall_score: 68, readiness_label: "Needs Improvement", pages_crawled: 9, created_at: "2026-07-15T17:30:00Z" }
];
export const demoChecks = CHECK_REGISTRY.map((check, index) => {
  const status = states[check.key] ?? (index % 11 === 0 ? "warning" : "passed");
  return {
    ...check, status, points_awarded: status === "passed" ? check.weight : status === "warning" ? check.weight / 2 : 0,
    evidence: [{ label: status === "passed" ? "Found" : "Audit evidence", value: status === "passed" ? `Verified on the website with saved page evidence.` : check.key === "cslb" ? "Submitted CSLB 1122334 was not found on 12 crawled pages." : `This item needs attention based on the latest crawl.` }],
    recommendation: check.remediation
  };
});
