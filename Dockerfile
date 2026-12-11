# Stage 1: Build static React client
FROM node:22-alpine AS client-builder
WORKDIR /app/client
COPY client/package.json client/package-lock.json ./
RUN npm ci
COPY client/ ./
ARG VITE_API_URL=
ARG VITE_ENABLE_DEMO_LOGIN=false
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_ENABLE_DEMO_LOGIN=$VITE_ENABLE_DEMO_LOGIN
RUN npm run build

# Stage 2: Production Express API + built client static assets
FROM node:22-alpine AS runtime
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=5000
ENV UPLOADS_DIR=/data/uploads
ENV MONGOMS_DISABLE_POSTINSTALL=1

COPY server/package.json server/package-lock.json ./server/
RUN npm --prefix server ci --omit=dev

COPY server/ ./server/
COPY --from=client-builder /app/client/dist ./client/dist/

RUN mkdir -p /data/uploads/resumes /data/uploads/logos /data/uploads/avatars \
  && chown -R node:node /app /data/uploads

USER node
EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 5000) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server/src/index.js"]
