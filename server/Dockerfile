# syntax=docker/dockerfile:1

# ---- deps: full install + Prisma client generated for this platform ----
FROM node:24-bookworm-slim AS deps
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci --ignore-scripts && npx prisma generate

# ---- migrate: one-shot job that applies migrations (and seeds when SEED=true) ----
FROM deps AS migrate
COPY src ./src
CMD ["sh", "-c", "npx prisma migrate deploy && if [ \"$SEED\" = \"true\" ]; then node prisma/seed.js; fi"]

# ---- runtime: production dependencies only, non-root ----
FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production
# per-process heap cap (compose may override); WEB_CONCURRENCY sets the number of workers
ENV NODE_OPTIONS=--max-old-space-size=384 WEB_CONCURRENCY=1
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force
COPY --from=deps /app/node_modules/.prisma ./node_modules/.prisma
COPY prisma ./prisma
COPY src ./src
USER node
EXPOSE 4000
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:4000/api/ready').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["node", "src/index.js"]
