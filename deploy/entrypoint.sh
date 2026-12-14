#!/bin/sh
# Starts the NestJS API (after DB migrations) and nginx.
set -e

if [ -z "${DATABASE_URL:-}" ]; then
  : "${DB_HOST:?DATABASE_URL or DB_HOST is required}"
  ENC_PW=$(node -e 'process.stdout.write(encodeURIComponent(process.env.DB_PASSWORD || "menu"))')
  export DATABASE_URL="postgresql://${DB_USER:-menu}:${ENC_PW}@${DB_HOST}:${DB_PORT:-5432}/${DB_NAME:-menu}?schema=public"
fi

# Persist generated JWT secrets across restarts when none are provided
mkdir -p /data
for name in JWT_SECRET JWT_REFRESH_SECRET; do
  eval "val=\${$name:-}"
  if [ -z "$val" ] || [ "$val" = "change-me" ] || [ "$val" = "change-me-too" ]; then
    f="/data/$name"
    [ -s "$f" ] || (umask 077 && head -c 48 /dev/urandom | base64 | tr -d '\n' > "$f")
    export "$name=$(cat "$f")"
    echo "[entrypoint] $name not set; using generated secret stored in /data"
  fi
done

# Seed the uploads volume with the repo's demo images on first start
mkdir -p /app/uploads
if [ -d /app/uploads-seed ] && [ -z "$(ls -A /app/uploads 2>/dev/null)" ]; then
  cp -a /app/uploads-seed/. /app/uploads/
fi

cd /app
echo "[entrypoint] applying database migrations..."
i=0
until /app/prisma-tools/node_modules/.bin/prisma migrate deploy --schema=/app/prisma/schema.prisma; do
  i=$((i+1))
  if [ "$i" -ge 30 ]; then echo "[entrypoint] database not reachable / migration failed"; exit 1; fi
  echo "[entrypoint] waiting for database ($i)..."; sleep 3
done

if [ "${SEED_DEMO:-true}" = "true" ]; then
  echo "[entrypoint] seeding demo data (idempotent)..."
  /app/prisma-tools/node_modules/.bin/ts-node --transpile-only --compiler-options '{"module":"CommonJS"}' /app/prisma/seed.ts \
    || echo "[entrypoint] seed failed (continuing)"
fi

echo "[entrypoint] starting API on port ${API_PORT:-3000}..."
node /app/api/main.js &
API_PID=$!

nginx -g 'daemon off;' &
NGINX_PID=$!

# If either process exits, stop the container so Docker restarts it
while kill -0 $API_PID 2>/dev/null && kill -0 $NGINX_PID 2>/dev/null; do
  sleep 5 &
  wait $! || true
done
echo "[entrypoint] a process exited; shutting down"
kill $API_PID $NGINX_PID 2>/dev/null || true
exit 1
