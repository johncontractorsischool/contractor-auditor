import { randomUUID } from "node:crypto";
import { createSemanticProvider, runDeterministicChecks, scoreAudit, semanticChecks } from "@contractor-audit/audit-core";
import type { AuditRepository, AuditJob } from "@contractor-audit/database";
import { safeError } from "@contractor-audit/shared";
import { crawlWebsite } from "./crawler.js";
import { getPageSpeed } from "./pagespeed.js";

const log = (auditRunId: string, websiteId: string, step: string, started: number, extra: Record<string, unknown> = {}) =>
  console.log(JSON.stringify({ level: "info", audit_run_id: auditRunId, website_id: websiteId, step, duration_ms: Date.now() - started, ...extra }));

export async function processJob(repo: AuditRepository, job: AuditJob): Promise<void> {
  const started = Date.now();
  try {
    const input = await repo.getAuditInput(job.auditRunId);
    await repo.updateStatus(job.auditRunId, "crawling", "Safely crawling website");
    const allowedDevelopmentHosts = (process.env.AUDIT_ALLOWED_DEVELOPMENT_HOSTS ?? "").split(",").filter(Boolean);
    const crawl = await crawlWebsite(input.url, { allowedDevelopmentHosts });
    await repo.replacePages(job.auditRunId, crawl.pages);
    log(job.auditRunId, job.websiteId, "crawling", started, { pages: crawl.pages.length });

    await repo.updateStatus(job.auditRunId, "analyzing", "Reviewing website evidence");
    const pageSpeed = await getPageSpeed(input.url);
    const deterministic = runDeterministicChecks({
      pages: crawl.pages, homepage: crawl.pages[0], business: input.business,
      render: crawl.render, brokenLinks: crawl.brokenLinks, ...(pageSpeed ? { pageSpeed } : {})
    });
    const provider = createSemanticProvider();
    const semantic = semanticChecks(await provider.analyze(crawl.pages, input.business));
    const checks = [...deterministic, ...semantic];

    await repo.updateStatus(job.auditRunId, "scoring", "Calculating readiness score");
    const score = scoreAudit(checks);
    await repo.replaceChecks(job.auditRunId, checks);
    if (crawl.screenshots.desktop) await repo.saveArtifact(job.auditRunId, "desktop_screenshot", crawl.screenshots.desktop, { width: 1440 });
    if (crawl.screenshots.mobile) await repo.saveArtifact(job.auditRunId, "mobile_screenshot", crawl.screenshots.mobile, { width: 390 });
    await repo.complete(job.auditRunId, score.score, score.label, crawl.pages.length);
    await repo.acknowledgeJob(job);
    log(job.auditRunId, job.websiteId, "completed", started, { score: score.score });
  } catch (error) {
    const safe = safeError(error);
    console.error(JSON.stringify({ level: "error", audit_run_id: job.auditRunId, website_id: job.websiteId, error_code: safe.code }));
    await repo.retryJob(job, safe.message);
  }
}

export const workerId = `worker-${randomUUID()}`;
