import { describe, expect, it } from "vitest";
describe("queue idempotency contract", () => {
  it("deduplicates retries by audit_run_id", () => {
    const queued = new Map<string, { websiteId: string }>();
    const enqueue = (auditRunId: string, websiteId: string) => { if (!queued.has(auditRunId)) queued.set(auditRunId, { websiteId }); };
    enqueue("audit-1","site-1"); enqueue("audit-1","site-1");
    expect(queued.size).toBe(1);
    expect(queued.get("audit-1")).toEqual({ websiteId: "site-1" });
  });
});
