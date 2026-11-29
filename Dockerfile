FROM node:22-bookworm-slim AS web-build
WORKDIR /build/frontend
ENV CI=1 EXPO_NO_TELEMETRY=1 EXPO_NO_DOTENV=1
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
ENV EXPO_PUBLIC_API_URL=/api
RUN npm run build:web

FROM node:22-bookworm-slim AS runtime
WORKDIR /app/backend
ENV NODE_ENV=production PORT=3000 FRONTEND_DIST=/app/backend/public LOG_TO_FILE=false
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY --chown=node:node backend/server.js ./
COPY --chown=node:node backend/src ./src
COPY --chown=node:node backend/scripts ./scripts
COPY --from=web-build --chown=node:node /build/frontend/dist ./public
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=180s --retries=3 CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "scripts/start-production.cjs"]
