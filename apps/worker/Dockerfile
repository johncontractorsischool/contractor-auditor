FROM mcr.microsoft.com/playwright:v1.53.1-noble AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* tsconfig.base.json ./
COPY apps/worker/package.json apps/worker/
COPY packages/audit-core/package.json packages/audit-core/
COPY packages/database/package.json packages/database/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile=false
COPY apps/worker apps/worker
COPY packages packages
RUN pnpm --filter @contractor-audit/shared build && pnpm --filter @contractor-audit/audit-core build && pnpm --filter @contractor-audit/database build && pnpm --filter @contractor-audit/worker build
CMD ["pnpm", "--filter", "@contractor-audit/worker", "start"]
