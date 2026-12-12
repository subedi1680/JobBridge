FROM node:22-bookworm-slim AS api
WORKDIR /app
COPY backend/package*.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund

# The guest deployment runs one disposable, loopback-only database.
FROM mongo:7.0
COPY --from=api /usr/local/bin/node /usr/local/bin/node
COPY --from=api /app/node_modules /app/node_modules
WORKDIR /app
COPY backend/ ./
USER mongodb
ENV NODE_ENV=production PORT=10000
EXPOSE 10000
ENTRYPOINT ["node", "guest-start.js"]
