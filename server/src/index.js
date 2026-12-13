const cluster = require('node:cluster');
const config = require('./config');

/**
 * WEB_CONCURRENCY=N runs N worker processes sharing the port (default 1). The API is
 * CPU-bound in Node + Prisma, so more workers use more cores. The primary only
 * supervises: it restarts crashed workers and coordinates graceful shutdown.
 */
const WORKERS = Math.max(1, Number(process.env.WEB_CONCURRENCY) || 1);

async function startWorker() {
  const createApp = require('./app');
  const prisma = require('./db');
  const { connectCache, disconnectCache } = require('./lib/cache');

  const cacheOn = await connectCache();
  const server = createApp().listen(config.port, () => {
    const who = cluster.isWorker ? `worker ${cluster.worker.id}` : 'single process';
    console.log(`Sweety API listening on http://localhost:${config.port} (${who}, cache ${cacheOn ? 'on' : 'off'})`);
  });

  // graceful shutdown: stop accepting, finish in-flight requests, close pools
  let stopping = false;
  const shutdown = (reason) => {
    if (stopping) return;
    stopping = true;
    console.log(`${reason}: shutting down`);
    server.close(async () => {
      await Promise.allSettled([prisma.$disconnect(), disconnectCache()]);
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  // the primary asks workers to stop by message (signals are not graceful on Windows)
  process.on('message', (msg) => msg === 'shutdown' && shutdown('primary requested shutdown'));
}

function startPrimary() {
  cluster.schedulingPolicy = cluster.SCHED_RR; // round-robin, also on Windows
  console.log(`Sweety API primary ${process.pid}: starting ${WORKERS} workers`);
  for (let i = 0; i < WORKERS; i += 1) cluster.fork();

  let stopping = false;
  cluster.on('exit', (worker, code, signal) => {
    if (stopping) {
      if (Object.keys(cluster.workers).length === 0) process.exit(0);
      return;
    }
    console.warn(`worker ${worker.id} exited (${signal || code}); starting a replacement`);
    setTimeout(() => cluster.fork(), 1000);
  });

  const stop = () => {
    if (stopping) return;
    stopping = true;
    for (const worker of Object.values(cluster.workers)) worker.send('shutdown');
    setTimeout(() => process.exit(1), 12000).unref();
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}

if (WORKERS > 1 && cluster.isPrimary) startPrimary();
else startWorker();
