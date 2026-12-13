const config = require('./config');
const createApp = require('./app');
const prisma = require('./db');
const { connectCache, disconnectCache } = require('./lib/cache');

async function main() {
  const cacheOn = await connectCache();
  const app = createApp();
  const server = app.listen(config.port, () => {
    console.log(`Sweety API listening on http://localhost:${config.port} (cache ${cacheOn ? 'on' : 'off'})`);
  });

  // graceful shutdown for containers: stop accepting, finish in-flight requests, close pools
  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down`);
    server.close(async () => {
      await Promise.allSettled([prisma.$disconnect(), disconnectCache()]);
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main();
