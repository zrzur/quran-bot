# Quran bot for Zrzur. FFmpeg decodes the recitations; @livekit/rtc-node needs glibc (not Alpine);
# fonts-noto-cjk draws Chinese on the image cards (Arabic, Latin and Cyrillic fonts are in assets/).
FROM node:22-bookworm-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg ca-certificates tini fonts-noto-cjk \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-fund --no-audit
COPY assets ./assets
COPY src ./src
RUN mkdir -p /data && chown node:node /data
USER node
ENV NODE_ENV=production QURAN_DATA_DIR=/data NODE_OPTIONS=--disable-warning=ExperimentalWarning
VOLUME ["/data"]
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "src/index.js"]
