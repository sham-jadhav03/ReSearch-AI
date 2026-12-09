FROM node:24-bookworm-slim AS frontend-build
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM node:24-bookworm-slim
WORKDIR /app/backend
ENV NODE_ENV=production PORT=4000 SERVE_FRONTEND=true
COPY backend/package*.json ./
RUN npm ci --omit=dev
COPY backend/server.js ./
COPY backend/src/ ./src/
COPY --from=frontend-build /app/frontend/dist /app/frontend/dist
USER node
EXPOSE 4000
CMD ["node", "server.js"]
