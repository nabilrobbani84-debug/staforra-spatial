FROM node:22-alpine AS builder
WORKDIR /app
RUN apk add --no-cache openssl libc6-compat
RUN corepack enable && corepack prepare pnpm@10.15.0 --activate

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json ./
COPY packages/shared ./packages/shared
COPY apps/api ./apps/api

RUN pnpm install --frozen-lockfile --filter @staffora/shared --filter @staffora/api
RUN pnpm --filter @staffora/api exec prisma generate
RUN pnpm --filter @staffora/api build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN apk add --no-cache openssl libc6-compat curl
RUN corepack enable && corepack prepare pnpm@10.15.0 --activate

COPY --from=builder /app/package.json /app/pnpm-workspace.yaml ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared ./packages/shared
COPY --from=builder /app/apps/api/package.json ./apps/api/
COPY --from=builder /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=builder /app/apps/api/prisma ./apps/api/prisma
COPY --from=builder /app/apps/api/src ./apps/api/src
COPY --from=builder /app/apps/api/dist ./apps/api/dist

EXPOSE 4000
CMD ["sh", "-c", "pnpm --filter @staffora/api exec prisma migrate deploy && if [ \"$SEED_ON_BOOT\" = \"true\" ]; then pnpm --filter @staffora/api prisma:seed; fi && node apps/api/dist/server.js"]
