import type { CheckDefinition } from "./types.js";

const check = (
  key: string, category: CheckDefinition["category"], title: string, weight: number,
  verificationMethod: CheckDefinition["verificationMethod"], remediation: string,
  priority: CheckDefinition["priority"] = "medium", required = true
): CheckDefinition => ({ key, category, title, description: title, weight, verificationMethod, required, remediation, priority });

export const CHECK_REGISTRY: readonly CheckDefinition[] = [
  check("url_resolves", "technical", "Website address resolves", 6, "deterministic", "Confirm DNS is configured for your domain.", "critical"),
  check("loads", "technical", "Website loads successfully", 12, "deterministic", "Ask your web host to restore public access.", "critical"),
  check("https", "technical", "HTTPS is enabled", 8, "deterministic", "Install an SSL certificate and redirect HTTP to HTTPS.", "critical"),
  check("certificate", "technical", "Certificate is valid", 4, "deterministic", "Renew or replace the TLS certificate.", "high"),
  check("redirects", "technical", "Redirect chain is valid", 2, "deterministic", "Remove redirect loops and keep the chain under five hops."),
  check("http_status", "technical", "Homepage status is acceptable", 4, "deterministic", "Return a successful 2xx status for the homepage.", "high"),
  check("viewport", "technical", "Mobile viewport is configured", 5, "deterministic", "Add a responsive viewport meta tag.", "high"),
  check("desktop_render", "quality", "Desktop page renders", 4, "deterministic", "Fix browser errors that prevent desktop rendering.", "high"),
  check("mobile_render", "quality", "Mobile page renders", 6, "deterministic", "Fix browser errors and responsive layout issues.", "high"),
  check("broken_links", "technical", "Internal links work", 4, "deterministic", "Repair or remove the broken internal links."),
  check("title", "technical", "Homepage title exists", 2, "deterministic", "Add a concise, location-aware HTML title."),
  check("meta_description", "technical", "Meta description exists", 2, "deterministic", "Add a compelling 140–160 character meta description."),
  check("favicon", "technical", "Favicon exists", 1, "deterministic", "Add a square favicon and reference it in the page head.", "low"),
  check("privacy", "business", "Privacy policy is available", 2, "deterministic", "Publish and link a plain-language privacy policy."),
  check("business_name", "business", "Business name appears", 4, "deterministic", "Display your licensed business name in the header, footer, or contact page.", "high"),
  check("cslb", "business", "CSLB number appears", 10, "deterministic", "Display your CSLB license number prominently and exactly.", "critical"),
  check("phone", "business", "Phone number matches", 7, "deterministic", "Display the submitted business phone consistently.", "critical"),
  check("tel_link", "business", "Click-to-call link exists", 2, "deterministic", "Make the phone number a tel: link."),
  check("email", "business", "Email address matches", 5, "deterministic", "Display the submitted business email consistently.", "critical"),
  check("mailto_link", "business", "Click-to-email link exists", 1, "deterministic", "Make the email address a mailto: link.", "low"),
  check("service_areas", "business", "Service areas are clear", 7, "ai", "List the cities, counties, or region you serve.", "high"),
  check("services", "business", "Contractor services are described", 8, "ai", "Add a services section explaining your core work.", "critical"),
  check("quote_cta", "business", "Quote or contact CTA is clear", 6, "ai", "Add a prominent “Request a Quote” action.", "critical"),
  check("contact", "business", "Contact page or section exists", 4, "deterministic", "Add an easy-to-find contact page or section.", "high"),
  check("social_links", "business", "Social profile links are present", 1, "deterministic", "Link your active professional social profiles.", "low"),
  check("portfolio", "business", "Project images are present", 3, "ai", "Add labeled photographs of completed projects."),
  check("pagespeed_performance", "quality", "PageSpeed performance", 3, "external", "Improve the PageSpeed performance opportunities.", "medium", false),
  check("pagespeed_accessibility", "quality", "PageSpeed accessibility", 3, "external", "Address the PageSpeed accessibility findings.", "medium", false),
  check("pagespeed_seo", "quality", "PageSpeed SEO", 2, "external", "Address the PageSpeed SEO findings.", "medium", false),
  check("horizontal_overflow", "quality", "No mobile horizontal overflow", 4, "deterministic", "Constrain wide elements to the mobile viewport.", "high"),
  check("alt_text", "quality", "Meaningful images have alt text", 3, "deterministic", "Add concise alternative text to meaningful images."),
  check("headings", "quality", "Heading structure is clear", 2, "deterministic", "Use one descriptive H1 and nested headings in order.")
] as const;

export const getCheck = (key: string): CheckDefinition => {
  const value = CHECK_REGISTRY.find((item) => item.key === key);
  if (!value) throw new Error(`Unknown check: ${key}`);
  return value;
};
