# syntax=docker/dockerfile:1
#
# Production image for the FlarePush web UI (Nuxt).
#
# Multi-stage: Nuxt builds in a stage that has devDependencies, then the final
# stage ships only the Nitro `.output` bundle. node_modules is not copied into
# the runtime because the Nitro server bundle is self-contained.
#
# apiBase is built into the client bundle, so it must be the URL BROWSERS use —
# never an internal Docker hostname like http://api:3001, which a browser on the
# host cannot resolve.
#
# Two variables, two phases (see apps/web/nuxt.config.ts):
#   API_BASE_URL         read at BUILD time, becomes the baked-in default
#   NUXT_PUBLIC_API_BASE read at RUN time, overrides the baked value
#
# Prefer setting the runtime variable in compose (env_file) so one image works
# across environments; use the build-arg when you want it compiled in.
#
# Secrets: this image NEVER copies .env and never contains API secrets.

# --------------------------------------------------------------------------
# Stage 1 — build
# --------------------------------------------------------------------------
FROM oven/bun:1-alpine AS build

WORKDIR /app

# Baked-in default. Pass --build-arg API_BASE_URL=https://push.example.com
ARG API_BASE_URL=http://localhost:3001
ENV API_BASE_URL=$API_BASE_URL

# Manifests first, so dependency layers cache independently of source edits.
COPY package.json bun.lock ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json

# Full install: nuxt build needs devDependencies.
RUN bun install --frozen-lockfile

COPY packages/shared ./packages/shared
COPY apps/web ./apps/web

# `nuxt build` emits .output/server/index.mjs (Nitro node-server preset).
RUN bun --filter @flare/web build

# --------------------------------------------------------------------------
# Stage 2 — runtime
# --------------------------------------------------------------------------
FROM node:22-alpine AS runtime

WORKDIR /app

# Non-root.
RUN addgroup -g 1001 flarepush \
 && adduser -u 1001 -G flarepush -s /bin/sh -D flarepush

ENV NODE_ENV=production \
    NITRO_PORT=3000 \
    NITRO_HOST=0.0.0.0

# Runtime override. Nuxt maps NUXT_PUBLIC_* onto runtimeConfig.public.*, so
# this wins over whatever was baked in at build time. Set it in compose to the
# URL browsers actually call.
#
# ARG must be re-declared here: build args do not cross stage boundaries.
ARG API_BASE_URL=http://localhost:3001
ENV NUXT_PUBLIC_API_BASE=$API_BASE_URL

COPY --from=build --chown=flarepush:flarepush /app/apps/web/.output ./.output

USER flarepush
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:3000/login || exit 1

CMD ["node", ".output/server/index.mjs"]
