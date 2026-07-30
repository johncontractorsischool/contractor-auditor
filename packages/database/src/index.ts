import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { AuditRunStatus } from "@contractor-audit/shared";
import type { CheckResult, CrawledPage } from "@contractor-audit/audit-core";

export interface AuditJob { id: string; auditRunId: string; websiteId: string; attempts: number }
export interface AuditRepository {
  claimJob(workerId: string): Promise<AuditJob | null>;
  acknowledgeJob(job: AuditJob): Promise<void>;
  retryJob(job: AuditJob, safeMessage: string): Promise<void>;
  updateStatus(auditRunId: string, status: AuditRunStatus, step: string): Promise<void>;
  getAuditInput(auditRunId: string): Promise<{ websiteId: string; url: string; business: {
    businessName: string; cslbNumber: string; phone: string; email: string; serviceAreas: string[]; websiteUrl: string;
  } }>;
  replacePages(auditRunId: string, pages: readonly CrawledPage[]): Promise<void>;
  replaceChecks(auditRunId: string, checks: readonly CheckResult[]): Promise<void>;
  saveArtifact(auditRunId: string, type: "desktop_screenshot" | "mobile_screenshot", data: Uint8Array, metadata: Record<string, unknown>): Promise<string>;
  complete(auditRunId: string, score: number, label: string, pagesCrawled: number): Promise<void>;
  fail(auditRunId: string, code: string, safeMessage: string): Promise<void>;
}

type Row = Record<string, unknown>;
export class SupabaseAuditRepository implements AuditRepository {
  constructor(private readonly db: SupabaseClient, private readonly maxAttempts = 4) {}
  static fromEnv() {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error("Supabase worker credentials are required");
    return new SupabaseAuditRepository(createClient(url, key, { auth: { persistSession: false } }));
  }
  async claimJob(workerId: string): Promise<AuditJob | null> {
    const { data, error } = await this.db.rpc("claim_audit_job", { p_worker_id: workerId });
    if (error) throw error;
    const row = (data as Row[] | null)?.[0];
    return row ? { id: String(row.id), auditRunId: String(row.audit_run_id), websiteId: String(row.website_id), attempts: Number(row.attempts) } : null;
  }
  async acknowledgeJob(job: AuditJob) {
    const { error } = await this.db.from("audit_jobs").update({ completed_at: new Date().toISOString(), locked_until: null }).eq("id", job.id);
    if (error) throw error;
  }
  async retryJob(job: AuditJob, safeMessage: string) {
    if (job.attempts >= this.maxAttempts) {
      await this.fail(job.auditRunId, "RETRY_EXHAUSTED", safeMessage);
      await this.acknowledgeJob(job);
      return;
    }
    const seconds = Math.min(300, 2 ** job.attempts * 10);
    const { error } = await this.db.from("audit_jobs").update({
      available_at: new Date(Date.now() + seconds * 1000).toISOString(), locked_until: null, last_error: safeMessage
    }).eq("id", job.id);
    if (error) throw error;
  }
  async updateStatus(auditRunId: string, status: AuditRunStatus, step: string) {
    const extra = status === "crawling" ? { started_at: new Date().toISOString() } : {};
    const { error } = await this.db.from("audit_runs").update({ status, current_step: step, ...extra }).eq("id", auditRunId);
    if (error) throw error;
  }
  async getAuditInput(auditRunId: string) {
    const { data, error } = await this.db.from("audit_runs")
      .select("website_id, websites!inner(url,businesses!inner(business_name,cslb_number,phone,email,service_areas))")
      .eq("id", auditRunId).single();
    if (error) throw error;
    const row = data as unknown as { website_id: string; websites: { url: string; businesses: { business_name: string; cslb_number: string; phone: string; email: string; service_areas: string[] } } };
    return { websiteId: row.website_id, url: row.websites.url, business: {
      businessName: row.websites.businesses.business_name, cslbNumber: row.websites.businesses.cslb_number,
      phone: row.websites.businesses.phone, email: row.websites.businesses.email,
      serviceAreas: row.websites.businesses.service_areas, websiteUrl: row.websites.url
    } };
  }
  async replacePages(auditRunId: string, pages: readonly CrawledPage[]) {
    await this.db.from("audit_pages").delete().eq("audit_run_id", auditRunId);
    const rows = pages.map((page) => ({
      audit_run_id: auditRunId, url: page.url, final_url: page.finalUrl, page_title: page.title,
      http_status: page.status, meta_description: page.metaDescription, extracted_text: page.text.slice(0, 100_000),
      headings: page.headings, links: page.links, forms: page.forms, images: page.images,
      detected_contacts: page.contacts, crawl_error: page.crawlError ?? null
    }));
    if (rows.length) { const { error } = await this.db.from("audit_pages").insert(rows); if (error) throw error; }
  }
  async replaceChecks(auditRunId: string, checks: readonly CheckResult[]) {
    await this.db.from("audit_checks").delete().eq("audit_run_id", auditRunId);
    const { error } = await this.db.from("audit_checks").insert(checks.map((item) => ({
      audit_run_id: auditRunId, check_key: item.key, category: item.category, title: item.title,
      status: item.status, weight: item.weight, points_awarded: item.pointsAwarded,
      verification_method: item.usedAi ? "ai" : item.verificationMethod, evidence: item.evidence,
      recommendation: item.recommendation, priority: item.priority
    })));
    if (error) throw error;
  }
  async saveArtifact(auditRunId: string, type: "desktop_screenshot" | "mobile_screenshot", data: Uint8Array, metadata: Record<string, unknown>) {
    const path = `${auditRunId}/${type}.png`;
    const { error: uploadError } = await this.db.storage.from("audit-screenshots").upload(path, data, { contentType: "image/png", upsert: true });
    if (uploadError) throw uploadError;
    await this.db.from("audit_artifacts").delete().eq("audit_run_id", auditRunId).eq("artifact_type", type);
    const { error } = await this.db.from("audit_artifacts").insert({ audit_run_id: auditRunId, artifact_type: type, storage_path: path, metadata });
    if (error) throw error;
    return path;
  }
  async complete(auditRunId: string, score: number, label: string, pagesCrawled: number) {
    const { error } = await this.db.from("audit_runs").update({
      status: "completed", current_step: "Report ready", overall_score: score, readiness_label: label,
      pages_crawled: pagesCrawled, pages_discovered: pagesCrawled, completed_at: new Date().toISOString(),
      error_code: null, user_safe_error: null
    }).eq("id", auditRunId);
    if (error) throw error;
  }
  async fail(auditRunId: string, code: string, safeMessage: string) {
    await this.db.from("audit_runs").update({ status: "failed", error_code: code, user_safe_error: safeMessage, completed_at: new Date().toISOString() }).eq("id", auditRunId);
  }
}

export interface AuditQueue { enqueue(auditRunId: string, websiteId: string): Promise<void> }
export class SupabaseAuditQueue implements AuditQueue {
  constructor(private readonly db: SupabaseClient) {}
  async enqueue(auditRunId: string, websiteId: string) {
    const { error } = await this.db.from("audit_jobs").upsert({ audit_run_id: auditRunId, website_id: websiteId }, { onConflict: "audit_run_id", ignoreDuplicates: true });
    if (error) throw error;
  }
}
