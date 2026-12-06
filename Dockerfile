# Accora Academy — production image (Render free / Coolify / any Docker host)
FROM node:22-alpine AS base
RUN apk add --no-cache libc6-compat
RUN corepack enable
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# --ignore-scripts: the prepare hook (OpenNext Windows patches) is not needed
# in the image; prisma generation is run explicitly in the builder stage.
RUN pnpm install --frozen-lockfile --ignore-scripts

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NODE_ENV=production
RUN pnpm exec prisma generate && pnpm run build && pnpm prune --prod

FROM base AS runner
ENV NODE_ENV=production
COPY --from=builder /app ./
EXPOSE 3000
# Hosts inject PORT (Render/Railway default) — `next start` respects it.
CMD ["pnpm", "start"]
