# syntax=docker/dockerfile:1
# Build it from the root of the repository, because the website shows the extensions themselves:
#   docker build -f apps/website/Dockerfile -t zeus-website .

FROM node:24-alpine AS base
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm install --global pnpm@12.15.0

# The demo is the real panel. The version has to be the one the data in apps/website/demo/data is from.
FROM base AS demo
ARG PANEL_COMMIT=8632147a106c5e49f00c02b73e0683edd4a4b806
RUN apk add --no-cache git
WORKDIR /panel
RUN git init -q . \
  && git fetch -q --depth 1 https://github.com/calagopus/panel.git "$PANEL_COMMIT" \
  && git checkout -q FETCH_HEAD \
  && pnpm --dir frontend install --frozen-lockfile
WORKDIR /app
COPY core core
COPY apps/themes apps/themes
COPY apps/extensions apps/extensions
COPY scripts scripts
COPY apps/website/demo apps/website/demo
RUN node scripts/sync.mjs /panel && node apps/website/demo/build.mjs /panel

FROM base AS build
WORKDIR /app/apps/website
COPY apps/website/package.json apps/website/pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY apps/themes/ember/frontend/scenes /app/apps/themes/ember/frontend/scenes
COPY apps/website ./
RUN pnpm build

FROM node:24-alpine
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
WORKDIR /app
COPY --from=build --chown=node:node /app/apps/website/.next/standalone ./
COPY --from=build --chown=node:node /app/apps/website/.next/static ./apps/website/.next/static
COPY --from=build --chown=node:node /app/apps/website/public ./apps/website/public
COPY --from=demo --chown=node:node /app/apps/website/public/demo ./apps/website/public/demo
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s CMD wget -q -O /dev/null http://127.0.0.1:3000/ || exit 1
CMD ["node", "apps/website/server.js"]
