# Multi-stage production image for @chang-mai/api
# Works on Render Free, Railway, Fly.io, AWS ECR/App Runner/ECS, and VPS.

FROM node:22-slim AS builder

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/

RUN npm ci --workspace=@chang-mai/shared --workspace=@chang-mai/api --include-workspace-root

COPY packages/shared ./packages/shared
COPY apps/api ./apps/api
COPY apps/web/src/data/furniture ./apps/web/src/data/furniture

RUN npm run build --workspace=@chang-mai/shared \
  && DATABASE_URL="postgresql://placeholder:placeholder@localhost:5432/chang_mai?schema=public" npm run prisma:generate --workspace=@chang-mai/api \
  && npm run build --workspace=@chang-mai/api

FROM node:22-slim AS runner

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=4000
ENV HOST=0.0.0.0

COPY --from=builder --chown=node:node /app/package.json ./package.json
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/packages/shared/package.json ./packages/shared/package.json
COPY --from=builder --chown=node:node /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder --chown=node:node /app/apps/api/package.json ./apps/api/package.json
COPY --from=builder --chown=node:node /app/apps/api/dist ./apps/api/dist
COPY --from=builder --chown=node:node /app/apps/api/prisma ./apps/api/prisma
COPY --from=builder --chown=node:node /app/apps/web/src/data/furniture ./apps/web/src/data/furniture

USER node
EXPOSE 4000

CMD ["node", "apps/api/dist/index.js"]
