#!/bin/sh
set -e

echo "[entrypoint] Checking database availability..."
node -e "
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function check() {
  for (let i = 0; i < 30; i++) {
    try {
      await prisma.\$queryRaw\`SELECT 1\`;
      console.log('[entrypoint] Database is connected and ready.');
      process.exit(0);
    } catch (e) {
      await new Promise(r => setTimeout(r, 1000));
    }
  }
  console.warn('[entrypoint] Database connection attempt timed out, proceeding anyway...');
  process.exit(0);
}
check();
" || true

echo "[entrypoint] Running Prisma migrations..."
if [ -f "./node_modules/prisma/build/index.js" ]; then
  node ./node_modules/prisma/build/index.js migrate deploy || echo "[entrypoint] Prisma migration encountered an issue or is up to date."
else
  echo "[entrypoint] Prisma CLI not found in node_modules/prisma, skipping migration."
fi

if [ "$AUTO_SEED" = "true" ] && [ -f "./prisma/seed.js" ]; then
  echo "[entrypoint] AUTO_SEED is enabled: running seed..."
  node ./prisma/seed.js || echo "[entrypoint] Seed completed or already populated."
fi

echo "[entrypoint] Starting Next.js application..."
exec "$@"
