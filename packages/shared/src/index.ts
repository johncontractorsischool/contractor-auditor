import { z } from "zod";

export const AUDIT_RUN_STATES = ["queued", "crawling", "analyzing", "scoring", "completed", "failed"] as const;
export const CHECK_STATES = ["passed", "failed", "warning", "manual_verification", "not_applicable", "unable_to_verify"] as const;
export type AuditRunStatus = (typeof AUDIT_RUN_STATES)[number];
export type CheckStatus = (typeof CHECK_STATES)[number];

export const businessSchema = z.object({
  businessName: z.string().trim().min(2).max(160),
  cslbNumber: z.string().regex(/^\d{6,8}$/, "Enter a 6–8 digit CSLB number"),
  phone: z.string().min(7).max(30),
  email: z.string().email(),
  address: z.string().max(240).optional().or(z.literal("")),
  serviceAreas: z.array(z.string().trim().min(2).max(80)).min(1).max(30),
  websiteUrl: z.string().url(),
  cisStudentId: z.string().trim().max(80).optional().or(z.literal(""))
});
export type BusinessInput = z.infer<typeof businessSchema>;

export const startAuditSchema = z.object({ websiteId: z.string().uuid() });
export const auditIdSchema = z.object({ auditId: z.string().uuid() });

export function normalizePhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  return digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
}

export function normalizeCslb(value: string): string {
  return value.replace(/\D/g, "").replace(/^0+/, "");
}

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function readinessLabel(score: number): "Industry Standard" | "Customer Ready" | "Needs Improvement" | "Not Ready" {
  if (score >= 90) return "Industry Standard";
  if (score >= 75) return "Customer Ready";
  if (score >= 50) return "Needs Improvement";
  return "Not Ready";
}

const transitions: Record<AuditRunStatus, readonly AuditRunStatus[]> = {
  queued: ["crawling", "failed"],
  crawling: ["analyzing", "failed"],
  analyzing: ["scoring", "failed"],
  scoring: ["completed", "failed"],
  completed: [],
  failed: ["queued"]
};
export function canTransition(from: AuditRunStatus, to: AuditRunStatus): boolean {
  return transitions[from].includes(to);
}

export function safeError(error: unknown): { code: string; message: string } {
  if (error instanceof Error && error.name === "UrlSafetyError") return { code: "UNSAFE_URL", message: "This website address cannot be audited." };
  return { code: "AUDIT_FAILED", message: "We could not complete this audit. Please try again." };
}
