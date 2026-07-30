# Contractor Online Presence Audit

A production-minded MVP that helps newly licensed California contractors understand whether their website presents the professional, technical, and business information customers expect. It safely crawls a contractor-owned website, records page evidence, captures desktop/mobile screenshots, scores every applicable check, and presents prioritized corrections in plain language.

The repository runs in a credential-free demo mode for UI work and supports a Supabase-backed production mode with a persistent worker.

## Architecture

```text
Browser → Next.js web app → Supabase Auth/Postgres → durable audit_jobs table
                                      ↑                     ↓
                               reports + RLS ← Node worker → safe crawler
                                                    ├─ Playwright screenshots
                                                    ├─ Cheerio extraction
                                                    ├─ PageSpeed (optional)
                                                    └─ OpenAI semantic review (optional)
```

- **Web:** Next.js 15, React 19, strict TypeScript, Tailwind CSS 4, accessible shadcn-style primitives.
- **Persistence:** Supabase Postgres, Auth, private Storage, and row-level security.
- **Queue:** a Postgres durable-job implementation with atomic `FOR UPDATE SKIP LOCKED` claims, visibility leases, idempotent inserts, bounded exponential retry, and terminal failure. Its `AuditQueue` interface can be replaced with Supabase Queues without changing web or worker call sites.
- **Worker:** a persistent containerized Node service. Crawls never run in Next.js request handlers.
- **Audit core:** deterministic checks, semantic provider interface, SSRF controls, registry, and scoring live in a framework-independent package.
- **Observability:** JSON worker logs include `audit_run_id`, `website_id`, step, and duration. Safe error codes provide the seam for Sentry initialization via `SENTRY_DSN`.

## Repository structure

```text
apps/
  web/                 Next.js application and validated API routes
  worker/              crawler, integrations, job processor, Dockerfile
packages/
  audit-core/          URL safety, check registry, analysis, scoring
  database/            repository and durable queue abstractions
  shared/              schemas, normalization, states, safe errors
supabase/
  migrations/          schema, RLS, storage policy, job claim function
  seed.sql
e2e/                   Playwright happy path
```

## Local setup

Prerequisites: Node.js 22 LTS, pnpm 11, Docker, the Supabase CLI, and a local Supabase stack for production-mode development.

```bash
pnpm install
pnpm exec playwright install chromium
cp .env.example .env.local
```

For a zero-credential product preview, leave `NEXT_PUBLIC_DEMO_MODE=true` and run:

```bash
pnpm dev
```

Open `http://localhost:3000`. The form is prefilled with fictional data and leads to a complete sample report. No demo credentials are required.

### Supabase-backed mode

```bash
supabase start
supabase db reset
```

Copy the local API URL, anon key, and service-role key into `.env.local`, set `NEXT_PUBLIC_DEMO_MODE=false`, and create a user from `/login`. Never expose `SUPABASE_SERVICE_ROLE_KEY` in `NEXT_PUBLIC_*` variables.

Run the web app and worker separately:

```bash
pnpm dev
pnpm dev:worker
```

For local-only worker fixture tests, `AUDIT_ALLOWED_DEVELOPMENT_HOSTS=127.0.0.1` permits the explicit test host. Do not set this in production.

## Environment variables

| Variable | Required | Purpose |
|---|---:|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Production | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Production | Browser-safe anonymous key |
| `SUPABASE_SERVICE_ROLE_KEY` | Worker/server | Queue, audit writes, private Storage |
| `NEXT_PUBLIC_DEMO_MODE` | No | Credential-free sample flow |
| `APP_URL` | Production | Canonical web origin |
| `AUDIT_WORKER_MODE` | No | `local` or production worker selection seam |
| `AUDIT_ALLOWED_DEVELOPMENT_HOSTS` | Tests only | Explicit loopback fixture allowlist |
| `OPENAI_API_KEY` | No | Structured semantic analysis; keyword fallback otherwise |
| `GOOGLE_PAGESPEED_API_KEY` | No | Lighthouse category scores; unavailable state otherwise |
| `SENTRY_DSN` | No | Reserved error-reporting configuration |

When optional providers are absent, the audit still completes. PageSpeed checks become `unable_to_verify` and are excluded from available points; semantic checks use the deterministic keyword provider.

## Database and security

Apply migrations with `supabase db reset` locally or `supabase db push` against the selected project. The initial migration creates all product tables, indexes, enums, the private screenshot bucket, and the atomic job-claim function.

RLS is enabled on every user-owned table. Policies trace ownership from the signed-in user through business → website → audit → page/check/artifact. Queue jobs and future encrypted integration credentials have no normal-client policies. Server mutations validate Zod inputs and ownership before service-role operations. One partial unique index prevents simultaneous active audits for the same website.

URL safety is enforced before enqueueing and again on every worker request, redirect, and Playwright subresource. It permits only HTTP(S), rejects credentials and internal hostnames, validates all DNS answers, blocks private/loopback/link-local/multicast/reserved IPv4 and IPv6 ranges, intercepts browser traffic, limits redirects/pages/bytes/duration, and never executes downloads or submits forms. The worker records page-safe failures without exposing stack traces.

The in-memory web rate limiter is deliberately behind a `RateLimiter` interface. Replace it with a shared Postgres/Redis implementation before horizontally scaling the web tier.

## Audit behavior and scoring

The worker crawls at most 20 same-domain HTML pages. It tries the sitemap, then follows links breadth-first while prioritizing about, services, service-area, contact, gallery/portfolio, and privacy pages. It records titles, metadata, headings, text, links, forms, images, contacts, response status, and page-level errors. Only the homepage receives desktop and mobile screenshots.

Checks are defined in `packages/audit-core/src/registry.ts`; crawler code contains no scoring weights. Each result saves a status, verification method, evidence, recommendation, priority, weight, and awarded points.

```text
score = earned points for applicable checks
        ÷ available points for applicable checks
        × 100
```

`manual_verification`, `not_applicable`, and `unable_to_verify` checks contribute no numerator or denominator. Warnings receive half weight. Labels are: 90–100 Industry Standard, 75–89 Customer Ready, 50–74 Needs Improvement, and 0–49 Not Ready.

### Add a check

1. Add its definition and remediation to `CHECK_REGISTRY`.
2. Implement objective evidence in `runDeterministicChecks`, or extend the semantic provider schema for a genuinely ambiguous check.
3. Add a saved-fixture test.
4. No report UI change is needed; it renders registry-backed results generically.

## Validation

```bash
pnpm test
pnpm lint
pnpm typecheck
pnpm build
pnpm test:e2e
```

Tests never crawl arbitrary public sites. The worker integration test starts a loopback-only fixture server and explicitly allows that address. The end-to-end test uses demo mode and covers setup → dashboard → audit → filtered report.

Build the worker container with:

```bash
docker build -f apps/worker/Dockerfile -t contractor-audit-worker .
```

## Deployment

- Deploy `apps/web` to Vercel or the existing web infrastructure.
- Use managed Supabase for Postgres, Auth, private Storage, and (after swapping the queue adapter) Supabase Queues.
- Deploy the worker as a persistent Docker service on Railway initially or the existing EKS cluster. It must not run as a short-lived Vercel function.
- Provide service-role, OpenAI, PageSpeed, and Sentry values only in the server/worker secret manager.
- Run the worker with Node.js 22 LTS and at least one Chromium-compatible container instance.

## Known MVP limitations

- The bundled durable Postgres queue uses an `audit_jobs` table rather than the hosted Supabase Queues extension so local Supabase works consistently.
- The web rate limiter is single-process until a distributed adapter is configured.
- PageSpeed and OpenAI checks depend on external quotas and credentials.
- Screenshots cover only the homepage; crawl depth is capped at 20 pages.
- Certificate validity is inferred from a successful HTTPS connection in v1 rather than storing full certificate-chain diagnostics.
- The sample report uses fictional data and stylized screenshot placeholders.

## Phase two

The `integrations` table and provider boundaries anticipate Google Business Profile, Apple Business Connect, Bing Places, CSLB public-license verification, opt-in contact-form/autoresponder tests, recurring monitoring, a directory badge, and Laravel/CIS single sign-on. `cis_student_id` is stored now; a later Laravel flow can map a short-lived signed CIS token to the owner. None of these future capabilities—including payments, directory publishing, voicemail tests, or form submission—are implemented in this MVP.
