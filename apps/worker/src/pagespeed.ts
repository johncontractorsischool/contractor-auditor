export async function getPageSpeed(url: string): Promise<{ performance: number; accessibility: number; seo: number } | undefined> {
  const key = process.env.GOOGLE_PAGESPEED_API_KEY;
  if (!key) return undefined;
  const endpoint = new URL("https://www.googleapis.com/pagespeedonline/v5/runPagespeed");
  endpoint.searchParams.set("url", url); endpoint.searchParams.set("key", key);
  for (const category of ["performance", "accessibility", "seo"]) endpoint.searchParams.append("category", category);
  const response = await fetch(endpoint, { signal: AbortSignal.timeout(45_000) });
  if (!response.ok) return undefined;
  const data = await response.json() as { lighthouseResult?: { categories?: Record<string, { score?: number }> } };
  const categories = data.lighthouseResult?.categories;
  if (!categories) return undefined;
  return {
    performance: Math.round((categories.performance?.score ?? 0) * 100),
    accessibility: Math.round((categories.accessibility?.score ?? 0) * 100),
    seo: Math.round((categories.seo?.score ?? 0) * 100)
  };
}
