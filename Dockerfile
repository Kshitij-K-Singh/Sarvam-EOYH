# Debian trixie's FFmpeg produces WAVs that match the offline transcript fixtures.
FROM node:24-trixie-slim AS build
WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl ffmpeg \
    && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci --include=dev

COPY scripts/samples.mjs scripts/voices.json ./scripts/
RUN npm run samples

COPY next.config.ts postcss.config.mjs tsconfig.json ./
COPY assets ./assets
COPY src ./src
RUN KAANSEN_STANDALONE=1 npm run build

FROM node:24-trixie-slim AS runtime
WORKDIR /app

ENV NODE_ENV=production
ENV HOSTNAME=0.0.0.0
ENV PORT=3000

COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/assets ./assets
COPY --from=build /app/.cache/samples/*.wav ./.cache/samples/
RUN install -d -o node -g node .cache/speech

USER node
EXPOSE 3000
CMD ["node", "server.js"]
