import { z } from "zod";
import type { BusinessFacts, CrawledPage, SemanticAnalysis, SemanticFinding } from "./types.js";

export interface SemanticProvider {
  analyze(pages: readonly CrawledPage[], business: BusinessFacts): Promise<SemanticAnalysis>;
}
const finding = z.object({ found: z.boolean(), confidence: z.number().min(0).max(1), evidence: z.array(z.string()), explanation: z.string() });
export const semanticAnalysisSchema = z.object({
  services: finding,
  serviceAreas: finding,
  quoteCallToAction: finding,
  projectImages: finding,
  recommendations: z.array(z.object({
    checkKey: z.string(), title: z.string(), explanation: z.string(), suggestedFix: z.string(),
    priority: z.enum(["high", "medium", "low"])
  }))
});

const search = (text: string, patterns: RegExp[], explanation: string): SemanticFinding => {
  const matched = patterns.filter((pattern) => pattern.test(text));
  return {
    found: matched.length > 0,
    confidence: matched.length > 1 ? 0.9 : matched.length ? 0.7 : 0.75,
    evidence: matched.map((pattern) => `Matched language: ${pattern.source.replace(/\\b|[()]/g, "")}`).slice(0, 3),
    explanation
  };
};

export class KeywordSemanticProvider implements SemanticProvider {
  async analyze(pages: readonly CrawledPage[], business: BusinessFacts): Promise<SemanticAnalysis> {
    const text = pages.map((page) => `${page.title} ${page.text}`).join(" ").slice(0, 60_000).toLowerCase();
    const services = search(text, [/\bservices?\b/, /\bconstruction\b/, /\bremodel/, /\brepair\b/, /\binstall/], "Looked for clear contractor service language.");
    const areaPatterns = business.serviceAreas.map((area) => new RegExp(area.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"));
    const serviceAreas = search(text, [...areaPatterns, /\bservice areas?\b/, /\bserving\b/], "Looked for submitted areas and service-area language.");
    const quoteCallToAction = search(text, [/\brequest (?:a )?quote\b/, /\bfree estimate\b/, /\bget (?:a )?quote\b/, /\bcontact us\b/], "Looked for understandable quote and contact actions.");
    const projectImages = {
      found: pages.some((page) => page.images.length >= 3 && /gallery|portfolio|project|work/i.test(`${page.url} ${page.title} ${page.text.slice(0, 500)}`)),
      confidence: 0.7,
      evidence: pages.filter((page) => page.images.length >= 3).slice(0, 3).map((page) => `${page.images.length} images on ${page.url}`),
      explanation: "Estimated from image counts and project/gallery language."
    };
    const entries = { services, service_areas: serviceAreas, quote_cta: quoteCallToAction, portfolio: projectImages };
    return {
      services, serviceAreas, quoteCallToAction, projectImages,
      recommendations: Object.entries(entries).filter(([, value]) => !value.found).map(([key]) => ({
        checkKey: key, title: `Improve ${key.replaceAll("_", " ")}`,
        explanation: "Visitors should be able to understand this without searching.",
        suggestedFix: `Add a clearly labeled ${key.replaceAll("_", " ")} section with specific details.`,
        priority: key === "services" || key === "quote_cta" ? "high" : "medium"
      }))
    };
  }
}

export class OpenAiSemanticProvider implements SemanticProvider {
  constructor(private readonly apiKey: string, private readonly model = "gpt-4.1-mini") {}
  async analyze(pages: readonly CrawledPage[], business: BusinessFacts): Promise<SemanticAnalysis> {
    const evidence = pages.slice(0, 20).map((page) => ({
      url: page.url, title: page.title, headings: page.headings.slice(0, 20),
      visibleText: page.text.replace(/\s+/g, " ").slice(0, 4000),
      imageAlts: page.images.map((image) => image.alt).filter(Boolean).slice(0, 20)
    }));
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({
        model: this.model,
        input: [{ role: "system", content: "Assess only the supplied evidence. Never contradict deterministic facts." },
          { role: "user", content: JSON.stringify({ business: { serviceAreas: business.serviceAreas }, pages: evidence }) }],
        text: { format: { type: "json_schema", name: "semantic_analysis", strict: true, schema: z.toJSONSchema(semanticAnalysisSchema) } }
      }),
      signal: AbortSignal.timeout(30_000)
    });
    if (!response.ok) throw new Error("Semantic provider unavailable");
    const payload = await response.json() as { output_text?: string };
    return semanticAnalysisSchema.parse(JSON.parse(payload.output_text ?? "{}"));
  }
}

export const createSemanticProvider = (): SemanticProvider =>
  process.env.OPENAI_API_KEY ? new OpenAiSemanticProvider(process.env.OPENAI_API_KEY) : new KeywordSemanticProvider();
