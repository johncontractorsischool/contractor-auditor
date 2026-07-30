import type { CheckStatus } from "@contractor-audit/shared";

export type VerificationMethod = "deterministic" | "ai" | "manual" | "external";
export type Priority = "critical" | "high" | "medium" | "low";

export interface CheckDefinition {
  key: string;
  category: "technical" | "business" | "quality";
  title: string;
  description: string;
  weight: number;
  verificationMethod: VerificationMethod;
  required: boolean;
  remediation: string;
  priority: Priority;
}

export interface CheckResult extends CheckDefinition {
  status: CheckStatus;
  pointsAwarded: number;
  evidence: Array<{ label: string; value: string; url?: string }>;
  recommendation: string;
  usedAi?: boolean;
}

export interface CrawledPage {
  url: string;
  finalUrl: string;
  status: number;
  title: string;
  metaDescription: string;
  text: string;
  headings: Array<{ level: number; text: string }>;
  links: Array<{ href: string; text: string; internal: boolean }>;
  forms: Array<{ action: string; method: string; fields: string[] }>;
  images: Array<{ src: string; alt: string }>;
  contacts: { phones: string[]; emails: string[] };
  hasViewport: boolean;
  favicon: string | null;
  crawlError?: string;
}

export interface BusinessFacts {
  businessName: string;
  cslbNumber: string;
  phone: string;
  email: string;
  serviceAreas: string[];
  websiteUrl: string;
}

export interface SemanticAnalysis {
  services: SemanticFinding;
  serviceAreas: SemanticFinding;
  quoteCallToAction: SemanticFinding;
  projectImages: SemanticFinding;
  recommendations: Array<{
    checkKey: string;
    title: string;
    explanation: string;
    suggestedFix: string;
    priority: "high" | "medium" | "low";
  }>;
}
export interface SemanticFinding {
  found: boolean;
  confidence: number;
  evidence: string[];
  explanation: string;
}
