# syntax=docker/dockerfile:1
# Build it from the root of the repository, because the website shows the extensions themselves:
#   docker build -f website/Dockerfile -t zeus-website .

FROM node:24-alpine AS base
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm install --global pnpm@12.15.0

# The demo is the real panel. The version has to be the one the data in website/demo/data is from.
FROM base AS demo
ARG PANEL_COMMIT=8632147a106c5e49f00c02b73e0683edd4a4b806
RUN apk add --no-cache git
WORKDIR /panel
RUN git init -q . \
  && git fetch -q --depth 1 https://github.com/calagopus/panel.git "$PANEL_COMMIT" \
  && git checkout -q FETCH_HEAD \
  && pnpm --dir frontend install --frozen-lockfile
WORKDIR /app
COPY extension extension
COPY scripts scripts
COPY website/demo website/demo
RUN node scripts/sync.mjs /panel && node website/demo/build.mjs /panel

FROM base AS build
WORKDIR /app/website
COPY website/package.json website/pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY extension/frontend/src/scenes /app/extension/frontend/src/scenes
COPY website ./
RUN pnpm build

FROM node:24-alpine
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
WORKDIR /app
COPY --from=build --chown=node:node /app/website/.next/standalone ./
COPY --from=build --chown=node:node /app/website/.next/static ./website/.next/static
COPY --from=build --chown=node:node /app/website/public ./website/public
COPY --from=demo --chown=node:node /app/website/public/demo ./website/public/demo
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s CMD wget -q -O /dev/null http://127.0.0.1:3000/ || exit 1
CMD ["node", "website/server.js"]
