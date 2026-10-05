# syntax=docker/dockerfile:1
#
# Production image for the FlarePush API (Bun + Elysia).
#
# Multi-stage: deps are installed once and only the runtime closure is copied
# into the final image. Runs TypeScript sources directly with Bun, which is what
# the real start script does (`bun src/index.ts`), so no compile step is needed.
#
# Secrets: this image NEVER copies .env. Configuration arrives as environment
# variables at runtime (see docker-compose.yml prod profile / env_file).

# --------------------------------------------------------------------------
# Stage 1 — dependency resolution
# --------------------------------------------------------------------------
FROM oven/bun:1-alpine AS deps

WORKDIR /app

# Copy only manifests first so the install layer is cached until a dependency
# actually changes. Workspace globs need every workspace package.json present.
COPY package.json bun.lock ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json

# --filter installs only the api workspace closure, so the ~950 packages Nuxt
# needs (and their platform binaries) stay out of the API image: 232 packages
# instead. --production drops devDependencies (typescript, @types/*,
# drizzle-kit). --frozen-lockfile makes the build fail loudly on a stale
# bun.lock instead of silently resolving something different.
RUN bun install --frozen-lockfile --production --filter '@flare/api' \
 && ln -sfn ../apps/api/node_modules/drizzle-orm node_modules/drizzle-orm \
 && ln -sfn ../apps/api/node_modules/postgres node_modules/postgres

# --------------------------------------------------------------------------
# Stage 2 — runtime
# --------------------------------------------------------------------------
FROM oven/bun:1-alpine AS runtime

WORKDIR /app

# Non-root. The `bun` user ships with the official image (uid 1000).
RUN addgroup -g 1001 flarepush \
 && adduser -u 1001 -G flarepush -s /bin/sh -D flarepush

ENV NODE_ENV=production \
    PORT=3001

# Sources. apps/api imports ../../drizzle/schema, and @flare/shared is consumed
# as TypeScript source (its package.json main is src/index.ts), so both must be
# present alongside the app. The build context excludes node_modules, so these
# copies cannot clobber the dependency layers applied afterwards.
#
# drizzle/ lives at the repo root, outside apps/api, so its `drizzle-orm` import
# resolves against the ROOT node_modules. That is why the deps stage links
# drizzle-orm and postgres there; without it the API exits with
# "Cannot find module 'drizzle-orm/pg-core' from '/app/drizzle/schema.ts'".
COPY --chown=flarepush:flarepush apps/api ./apps/api
COPY --chown=flarepush:flarepush packages/shared ./packages/shared
COPY --chown=flarepush:flarepush drizzle ./drizzle

# Dependency closure from stage 1, applied last so it wins.
#
# Bun uses an isolated layout: real packages live in the root node_modules/.bun
# store and each workspace gets a node_modules of symlinks into it. Copying only
# the root leaves every workspace unresolved ("Cannot find package 'elysia'"),
# so copy the root store plus each workspace's symlink farm.
COPY --from=deps --chown=flarepush:flarepush /app/node_modules ./node_modules
COPY --from=deps --chown=flarepush:flarepush /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=deps --chown=flarepush:flarepush /app/packages/shared/node_modules ./packages/shared/node_modules

# Match the real start script rather than inventing a build artifact.
USER flarepush
EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD bun -e 'const r = await fetch(`http://127.0.0.1:${process.env.PORT ?? 3001}/api/v1/health`); if (r.status !== 200) process.exit(1); const b = await r.json(); process.exit(b.ok ? 0 : 1)'

CMD ["bun", "apps/api/src/index.ts"]
