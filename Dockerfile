FROM node:22-bookworm-slim AS frontend-build
WORKDIR /build/frontend

COPY frontend/package.json frontend/package-lock.json ./
COPY frontend/patches ./patches
RUN npm ci

COPY frontend/ ./

ENV REACT_APP_API_URL=/api
ENV REACT_APP_ENABLE_DEMO_LISTINGS=false
ENV INLINE_RUNTIME_CHUNK=false

RUN npm run build

FROM node:24-bookworm-slim AS backend-base
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app

FROM backend-base AS backend-build

COPY backend/package.json backend/package-lock.json ./
RUN npm ci

COPY backend/ ./

RUN DATABASE_URL=postgresql://build:build@localhost:5432/build npm run build
RUN npm prune --omit=dev --ignore-scripts

FROM backend-base AS runtime

ENV NODE_ENV=production
ENV PORT=5000
ENV FRONTEND_BUILD_DIR=/app/frontend

COPY --from=backend-build /app/package.json ./package.json
COPY --from=backend-build /app/node_modules ./node_modules
COPY --from=backend-build /app/dist ./dist
COPY --from=frontend-build /build/frontend/build ./frontend

USER node

EXPOSE 5000

CMD ["node", "dist/server.js"]
