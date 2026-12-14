# syntax=docker/dockerfile:1
# r-menu production image: public menu (web-app) + admin panel (admin-app) + NestJS API,
# all served from one container behind nginx on port 80. PostgreSQL runs as a separate
# service (see docker-compose.yml).

############################
# 1) Build the three apps
############################
FROM node:22-bookworm-slim AS build
WORKDIR /app

# OpenSSL is needed by the Prisma engines
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
# npm 11 blocks dependency install scripts by default; allow them (bcrypt, prisma, nx, esbuild...)
# Lockfile was written by npm 11; npm 10 (bundled with node 22) reports it out of sync.
RUN npm install -g npm@11 --no-audit --no-fund \
 && (npm ci --no-audit --no-fund --dangerously-allow-all-scripts || npm ci --no-audit --no-fund)

COPY . .

RUN npx prisma generate --schema=libs/data-access/prisma/prisma/schema.prisma

# Nx "dependsOn: ^build" would try to package the ng-packagr libs (ng-packagr is not a
# dependency); the apps compile those libs from source via tsconfig paths, so skip it.
RUN npx nx build api
RUN npx nx build web-app --excludeTaskDependencies
# Admin is served under /admin/ on the same domain as the public menu
RUN npx nx build admin-app --excludeTaskDependencies --base-href=/admin/

# Production node_modules for the API (generated package.json), without the Angular deps
RUN mkdir -p /api-deps \
 && cp dist/apps/api/package.json dist/apps/api/package-lock.json /api-deps/ \
 && cd /api-deps \
 && npm install --omit=dev --no-audit --no-fund --dangerously-allow-all-scripts

# Prisma CLI + ts-node (migrations and optional seed) in their own folder
RUN mkdir -p /prisma-tools && cd /prisma-tools \
 && npm init -y >/dev/null \
 && npm install --no-audit --no-fund --dangerously-allow-all-scripts \
      prisma@6.19.3 ts-node@10.9.2 typescript@5.9.3 @types/node@22 bcrypt@6.0.0 @prisma/client@6.19.3 \
 || npm install --no-audit --no-fund \
      prisma@6.19.3 ts-node@10.9.2 typescript@5.9.3 @types/node@22 bcrypt@6.0.0 @prisma/client@6.19.3
# Generate the Prisma client for the tools folder (migrations/seed)
RUN cd /app && /prisma-tools/node_modules/.bin/prisma generate --schema=/app/libs/data-access/prisma/prisma/schema.prisma

############################
# 2) Runtime
############################
FROM node:22-bookworm-slim AS runtime
WORKDIR /app

RUN apt-get update \
 && apt-get install -y --no-install-recommends nginx openssl ca-certificates tini wget \
 && rm -rf /var/lib/apt/lists/* \
 && rm -f /etc/nginx/sites-enabled/default

ENV NODE_ENV=production \
    API_PORT=3000 \
    PRISMA_SCHEMA=/app/prisma/schema.prisma

# API
COPY --from=build /app/dist/apps/api/main.js /app/api/main.js
COPY --from=build /api-deps/node_modules /app/api/node_modules
COPY --from=build /app/node_modules/.prisma /app/api/node_modules/.prisma

# Prisma schema, migrations, seed + tools
COPY --from=build /app/libs/data-access/prisma/prisma /app/prisma
COPY --from=build /prisma-tools/node_modules /app/prisma-tools/node_modules
COPY --from=build /app/node_modules/.prisma /app/prisma-tools/node_modules/.prisma
COPY --from=build /app/node_modules/@prisma/client /app/prisma-tools/node_modules/@prisma/client
# Make @prisma/client resolvable from the seed script location
RUN mkdir -p /app/node_modules && ln -s /app/prisma-tools/node_modules/.prisma /app/node_modules/.prisma \
 && ln -s /app/prisma-tools/node_modules/@prisma /app/node_modules/@prisma \
 && ln -s /app/prisma-tools/node_modules/bcrypt /app/node_modules/bcrypt

# Frontends
COPY --from=build /app/dist/apps/web-app/browser /usr/share/nginx/html
COPY --from=build /app/dist/apps/admin-app/browser /usr/share/nginx/html/admin

# Initial uploads (demo images committed in the repo); copied into the uploads volume on first start
COPY uploads /app/uploads-seed

COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY deploy/entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh \
 && mkdir -p /app/uploads /data \
 && chown -R node:node /app/uploads /data

VOLUME ["/app/uploads", "/data"]
EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1

ENTRYPOINT ["/usr/bin/tini", "--", "/usr/local/bin/entrypoint.sh"]
