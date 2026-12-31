# Production Multi-Stage Dockerfile for SiraO Security ERP
FROM node:20-alpine AS base
WORKDIR /app
RUN apk add --no-cache libc6-compat openssl

FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Use PostgreSQL schema when DATABASE_PROVIDER=postgresql (defaults to bundled schema)
ARG PRISMA_SCHEMA=prisma/schema.postgresql.prisma
RUN npx prisma generate --schema=${PRISMA_SCHEMA}
RUN npm run build

FROM base AS runner
ENV NODE_ENV=production
ENV PORT=3000
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/prisma ./prisma
RUN mkdir -p /app/uploads/documents && chown -R nextjs:nodejs /app/uploads

USER nextjs
EXPOSE 3000
CMD ["sh", "-c", "npx prisma db push --schema=prisma/schema.postgresql.prisma --skip-generate && npm run start"]
