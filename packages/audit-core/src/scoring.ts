import { readinessLabel } from "@contractor-audit/shared";
import type { CheckResult } from "./types.js";

const applicable = new Set(["passed", "failed", "warning"]);
export function scoreAudit(checks: readonly CheckResult[]) {
  const included = checks.filter((item) => applicable.has(item.status));
  const available = included.reduce((sum, item) => sum + item.weight, 0);
  const earned = included.reduce((sum, item) => sum + item.pointsAwarded, 0);
  const score = available === 0 ? 0 : Math.round((earned / available) * 100);
  const categories = Object.fromEntries(["technical", "business", "quality"].map((category) => {
    const values = included.filter((item) => item.category === category);
    const total = values.reduce((sum, item) => sum + item.weight, 0);
    const points = values.reduce((sum, item) => sum + item.pointsAwarded, 0);
    return [category, total ? Math.round((points / total) * 100) : 0];
  })) as Record<"technical" | "business" | "quality", number>;
  return { score, label: readinessLabel(score), earned, available, categories };
}

export const pointsFor = (weight: number, status: CheckResult["status"]): number =>
  status === "passed" ? weight : status === "warning" ? weight * 0.5 : 0;
