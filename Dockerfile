# syntax=docker/dockerfile:1

FROM node:22-alpine AS build
WORKDIR /app

ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY next.config.ts next-env.d.ts tsconfig.json postcss.config.mjs ./
COPY src ./src
COPY public ./public
COPY scripts/build-offline.mjs ./scripts/build-offline.mjs
COPY scripts/service-worker ./scripts/service-worker

# Next.js embeds this URL into the static sharing metadata at build time.
ARG NEXT_PUBLIC_SITE_URL=http://localhost:8080
ENV NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL}
ARG NEXT_PUBLIC_MYINSTANTS_API_URL=https://myinstants-api.page.gd/
ARG NEXT_PUBLIC_MYINSTANTS_ENABLED=true
ARG NEXT_PUBLIC_MYINSTANTS_AUTHORIZATION
ENV NEXT_PUBLIC_MYINSTANTS_API_URL=${NEXT_PUBLIC_MYINSTANTS_API_URL} NEXT_PUBLIC_MYINSTANTS_ENABLED=${NEXT_PUBLIC_MYINSTANTS_ENABLED} NEXT_PUBLIC_MYINSTANTS_AUTHORIZATION=${NEXT_PUBLIC_MYINSTANTS_AUTHORIZATION}
RUN npm run build

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production PORT=8080 MIMIC_HOST=0.0.0.0 BANK_DATA_DIR=/data/sounds
COPY --from=build /app/out/ ./out/
COPY server ./server/
RUN mkdir -p /data/sounds && chown -R node:node /data

USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/play/ || exit 1

CMD ["node", "server/index.mjs"]
