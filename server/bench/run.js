/**
 * Sweety benchmark harness: latency, load and stress tests against a production-mode
 * API on the benchmark database, with CPU / memory sampling of the API and PostgreSQL.
 *
 *   BENCH_DATABASE_URL=... BENCH_PGDATA=<postgres data dir> \
 *     node bench/run.js --label before --out results/before.json [--redis-url redis://localhost:6379 --redis-container sweety-redis] [--quick]
 *
 * Requests are spread over 200 patients and many dates so caches see a realistic key space.
 */
const fs = require('fs');
const path = require('path');
const { spawn, execFileSync } = require('child_process');

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => {
    if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true]);
    return acc;
  }, []),
);
const LABEL = args.label || 'run';
const OUT = args.out || path.join(__dirname, 'results', `${LABEL}.json`);
const REDIS_URL = args['redis-url'] || '';
const REDIS_CONTAINER = args['redis-container'] || '';
const QUICK = Boolean(args.quick);
const WORKERS = Number(args.workers) || 1;
const HEAP_MB = Number(args.heap) || 0; // --heap 384 sets --max-old-space-size per process
const BENCH_DB = process.env.BENCH_DATABASE_URL;
const PGDATA = process.env.BENCH_PGDATA;
if (!BENCH_DB || !/bench/i.test(new URL(BENCH_DB).pathname)) throw new Error('Set BENCH_DATABASE_URL (database name must contain "bench")');

process.env.DATABASE_URL = BENCH_DB;
const autocannon = require('autocannon');
const jwt = require('jsonwebtoken');
const prisma = require('../src/db');
const { todayIso, addDays } = require('../src/lib/dates');

const PORT = 4100;
const BASE = `http://127.0.0.1:${PORT}`;
const SECRET = 'bench-only-secret';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const LOGICAL_CPUS = require('os').cpus().length;

/* ---------------- server ---------------- */

async function startServer() {
  const server = spawn(process.execPath, ['src/index.js'], {
    cwd: path.join(__dirname, '..'),
    env: {
      ...process.env,
      DATABASE_URL: BENCH_DB,
      NODE_ENV: 'production',
      PORT: String(PORT),
      JWT_SECRET: SECRET,
      REDIS_URL,
      TZ: 'Asia/Kolkata',
      WEB_CONCURRENCY: String(WORKERS),
      NODE_OPTIONS: HEAP_MB ? `--max-old-space-size=${HEAP_MB}` : '',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stdout.on('data', () => {});
  server.stderr.on('data', (d) => process.stderr.write(`[api] ${d}`));
  for (let i = 0; i < 60; i += 1) {
    try {
      const res = await fetch(`${BASE}/api/health`);
      if (res.ok) return server;
    } catch {
      /* not up yet */
    }
    await sleep(250);
  }
  throw new Error('API did not start');
}

/* ---------------- resource sampling (Windows, via CIM) ---------------- */

function startSampler(nodePid) {
  const postmaster = PGDATA ? Number(fs.readFileSync(path.join(PGDATA, 'postmaster.pid'), 'utf8').split(/\r?\n/)[0]) : 0;
  // Per tick: CPU seconds used by the API process and by the bench cluster's postgres
  // processes since the previous tick, divided by the real elapsed time -> cores in use.
  const ps = `
    $prev = @{}
    $last = [DateTime]::UtcNow
    while ($true) {
      Start-Sleep -Milliseconds 1000
      $kids = @((Get-CimInstance Win32_Process -Filter "ParentProcessId=${postmaster}").ProcessId)
      $workers = @((Get-CimInstance Win32_Process -Filter "ParentProcessId=${nodePid}").ProcessId)
      $ids = @(${nodePid}, ${postmaster}) + $kids + $workers
      $procs = Get-Process -Id $ids -ErrorAction SilentlyContinue
      $now = [DateTime]::UtcNow
      $dt = ($now - $last).TotalSeconds
      $last = $now
      $node = 0.0; $pg = 0.0; $nodeWs = 0; $pgWs = 0
      $cur = @{}
      foreach ($p in $procs) {
        $cpu = $p.TotalProcessorTime.TotalSeconds
        $cur[$p.Id] = $cpu
        $delta = 0.0
        if ($prev.ContainsKey($p.Id)) { $delta = [Math]::Max(0, $cpu - $prev[$p.Id]) }
        if ($p.Id -eq ${nodePid} -or $workers -contains $p.Id) { $node += $delta; $nodeWs += $p.WorkingSet64 } else { $pg += $delta; $pgWs += $p.WorkingSet64 }
      }
      $prev = $cur
      Write-Output ("{0}|{1}|{2}|{3}|{4}" -f $now.ToString('o'), ($node / $dt), ($pg / $dt), $nodeWs, $pgWs)
      [Console]::Out.Flush()
    }`;
  const proc = spawn('powershell', ['-NoProfile', '-Command', ps], { stdio: ['ignore', 'pipe', 'ignore'] });
  const samples = [];
  let buf = '';
  proc.stdout.on('data', (d) => {
    buf += d;
    const lines = buf.split(/\r?\n/);
    buf = lines.pop();
    for (const line of lines) {
      const [t, node, pg, nodeWs, pgWs] = line.split('|');
      if (t) samples.push({ t: Date.parse(t), node: +node, pg: +pg, nodeWs: +nodeWs, pgWs: +pgWs });
    }
  });
  return {
    samples,
    stop: () => proc.kill(),
    window(from, to) {
      // each sample holds the cores in use since the previous sample
      const s = samples.filter((x) => x.t >= from && x.t <= to).slice(1);
      if (!s.length) return null;
      const avg = (k) => s.reduce((a, x) => a + x[k], 0) / s.length;
      const max = (k) => Math.max(...s.map((x) => x[k]));
      return {
        apiCpuCores: +avg('node').toFixed(2),
        apiCpuPeakCores: +max('node').toFixed(2),
        pgCpuCores: +avg('pg').toFixed(2),
        apiMemMB: Math.round(max('nodeWs') / 1048576),
        pgMemMB: Math.round(max('pgWs') / 1048576),
      };
    },
  };
}

/* ---------------- redis / cache stats ---------------- */

function redisInfo() {
  if (!REDIS_CONTAINER) return null;
  try {
    const out = execFileSync('docker', ['exec', REDIS_CONTAINER, 'redis-cli', 'INFO'], { encoding: 'utf8' });
    const get = (k) => Number((out.match(new RegExp(`^${k}:(\\d+)`, 'm')) || [])[1] || 0);
    return { hits: get('keyspace_hits'), misses: get('keyspace_misses'), usedMemory: get('used_memory'), keys: get('keys') };
  } catch {
    return null;
  }
}

async function appCache() {
  try {
    const body = await (await fetch(`${BASE}/api/health`)).json();
    return body.cache || null;
  } catch {
    return null;
  }
}

/* ---------------- workload ---------------- */

async function loadFixtures() {
  const today = todayIso();
  const patients = await prisma.user.findMany({ where: { role: 'PATIENT' }, select: { id: true, email: true } });
  const doctor = await prisma.user.findFirst({ where: { role: 'DOCTOR' }, select: { id: true } });
  const assigned = (await prisma.doctorPatient.findMany({ where: { doctorId: doctor.id }, select: { patientId: true } })).map((a) => a.patientId);
  const writable = [];
  for (const p of patients) {
    const r = await prisma.reading.findFirst({
      where: { userId: p.id, slot: 'FASTING' },
      orderBy: { readingDate: 'desc' },
    });
    if (r) writable.push({ cookie: cookieFor(p.id), id: r.id, body: JSON.stringify({ date: r.readingDate.toISOString().slice(0, 10), slot: r.slot, value: r.valueMgDl }) });
  }
  const months = [0, 1, 2].map((m) => addDays(today, -m * 30).slice(0, 7));
  return {
    today,
    dates: Array.from({ length: 90 }, (_, i) => addDays(today, -i)),
    months,
    patients: patients.map((p) => ({ ...p, cookie: cookieFor(p.id) })),
    doctorCookie: cookieFor(doctor.id),
    assigned,
    writable,
    counts: {
      patients: patients.length,
      readings: await prisma.reading.count(),
      assigned: assigned.length,
    },
  };
}

const cookieFor = (id) => `sweety_token=${jwt.sign({ sub: id }, SECRET, { expiresIn: 7200 })}`;
const json = { 'content-type': 'application/json' };
const REPORT_TYPES = ['daily', 'weekly', 'month-to-date', 'monthly'];

function scenarios(f) {
  const patientGet = (makePath) => () => {
    const p = pick(f.patients);
    return { method: 'GET', path: makePath(), headers: { cookie: p.cookie } };
  };
  const write = () => {
    const w = pick(f.writable);
    return { method: 'PUT', path: `/api/readings/${w.id}`, headers: { ...json, cookie: w.cookie }, body: w.body };
  };
  return {
    'readings-by-date': patientGet(() => `/api/readings?date=${pick(f.dates)}`),
    'report-daily': patientGet(() => `/api/reports/daily?date=${pick(f.dates)}`),
    'report-monthly': patientGet(() => `/api/reports/monthly?date=${pick(f.dates)}`),
    'doctor-patients': () => ({ method: 'GET', path: '/api/doctor/patients', headers: { cookie: f.doctorCookie } }),
    'doctor-summary': () => ({
      method: 'GET',
      path: `/api/doctor/patients/${pick(f.assigned)}/summary?days=${pick([7, 30, 90])}`,
      headers: { cookie: f.doctorCookie },
    }),
    'doctor-logbook': () => ({
      method: 'GET',
      path: `/api/doctor/patients/${pick(f.assigned)}/logbook?month=${pick(f.months)}`,
      headers: { cookie: f.doctorCookie },
    }),
    'write-update': write,
    login: () => {
      const p = pick(f.patients);
      return { method: 'POST', path: '/api/auth/login', headers: json, body: JSON.stringify({ email: p.email, password: 'Bench@12345' }) };
    },
    'mixed-90r-10w': () =>
      Math.random() < 0.1
        ? write()
        : patientGet(() => `/api/reports/${pick(REPORT_TYPES)}?date=${pick(f.dates)}`)(),
  };
}

/** Runs autocannon; also counts X-Cache response headers (works across API workers). */
function fire(make, connections, duration) {
  const xcache = { HIT: 0, MISS: 0, BYPASS: 0 };
  const countCache = (client) =>
    client.on('headers', ({ headers }) => {
      for (let i = 0; i < headers.length; i += 2) {
        if (String(headers[i]).toLowerCase() === 'x-cache') xcache[String(headers[i + 1])] += 1;
      }
    });
  return new Promise((resolve, reject) => {
    autocannon(
      {
        url: BASE,
        connections,
        duration,
        timeout: 10,
        setupClient: countCache,
        requests: [{ setupRequest: (req) => ({ ...req, ...make() }) }],
      },
      (err, res) => (err ? reject(err) : resolve({ ...res, xcache })),
    );
  });
}

function summarise(res) {
  const total = res.requests.total + res.errors + res.timeouts;
  const failed = res.errors + res.timeouts + res.non2xx;
  return {
    connections: res.connections,
    durationS: res.duration,
    requests: res.requests.total,
    rps: Math.round(res.requests.average),
    p50: res.latency.p50,
    p90: res.latency.p90,
    p99: res.latency.p99,
    mean: +res.latency.average.toFixed(1),
    max: res.latency.max,
    errors: res.errors,
    timeouts: res.timeouts,
    non2xx: res.non2xx,
    errorRate: total ? +((failed / total) * 100).toFixed(2) : 0,
    throughputKBs: Math.round(res.throughput.average / 1024),
  };
}

async function measure(name, make, connections, duration, sampler) {
  await fire(make, Math.min(connections, 10), QUICK ? 1 : 3); // warm-up, not recorded
  const cacheBefore = await appCache();
  const redisBefore = redisInfo();
  const from = Date.now();
  const res = await fire(make, connections, duration);
  const to = Date.now();
  await sleep(1200); // let the sampler record the tail
  const cacheAfter = await appCache();
  const redisAfter = redisInfo();
  const out = { name, ...summarise(res), resources: sampler.window(from, to) };
  // hit rate from the responses themselves (correct with several workers)
  const { HIT: hits, MISS: misses } = res.xcache;
  if (hits + misses > 0) out.cache = { hits, misses, hitRate: +((hits / (hits + misses)) * 100).toFixed(1) };
  else if (cacheBefore?.enabled && cacheAfter) out.cache = { hits: 0, misses: 0, hitRate: null };
  if (redisBefore && redisAfter) out.redis = { usedMemoryMB: +(redisAfter.usedMemory / 1048576).toFixed(1) };
  console.log(
    `${name.padEnd(18)} c=${String(connections).padStart(3)} rps=${String(out.rps).padStart(6)} p50=${out.p50} p99=${out.p99} err=${out.errorRate}%` +
      (out.cache ? ` hit=${out.cache.hitRate}%` : '') +
      (out.resources ? ` apiCPU=${out.resources.apiCpuCores} pgCPU=${out.resources.pgCpuCores}` : ''),
  );
  return out;
}

/* ---------------- main ---------------- */

(async () => {
  const fixtures = await loadFixtures();
  if (REDIS_CONTAINER) execFileSync('docker', ['exec', REDIS_CONTAINER, 'redis-cli', 'FLUSHALL']);
  const server = await startServer();
  const sampler = startSampler(server.pid);
  await sleep(1500);
  const S = scenarios(fixtures);
  const dLat = QUICK ? 3 : 10;
  const dLoad = QUICK ? 4 : 20;
  const dStress = QUICK ? 3 : 10;
  const result = {
    label: LABEL,
    at: new Date().toISOString(),
    machine: { cpus: LOGICAL_CPUS, cpu: require('os').cpus()[0].model, ramGB: +(require('os').totalmem() / 2 ** 30).toFixed(1), node: process.version },
    dataset: fixtures.counts,
    redis: Boolean(REDIS_URL),
    workers: WORKERS,
    heapMB: HEAP_MB || null,
    latency: [],
    load: [],
    stress: {},
  };

  try {
    console.log(`\n== ${LABEL}: latency (1 connection, ${dLat}s) ==`);
    for (const name of ['readings-by-date', 'report-daily', 'report-monthly', 'doctor-patients', 'doctor-summary', 'doctor-logbook', 'write-update', 'login']) {
      result.latency.push(await measure(name, S[name], 1, dLat, sampler));
    }

    console.log(`\n== ${LABEL}: load (50 connections, ${dLoad}s; login 10) ==`);
    for (const name of ['readings-by-date', 'report-daily', 'report-monthly', 'doctor-patients', 'doctor-summary', 'doctor-logbook', 'write-update', 'mixed-90r-10w', 'login']) {
      result.load.push(await measure(name, S[name], name === 'login' ? 10 : 50, dLoad, sampler));
    }

    console.log(`\n== ${LABEL}: stress (step up until SLO breaks: p99 <= 1000 ms, errors < 1%) ==`);
    for (const name of ['report-monthly', 'mixed-90r-10w']) {
      const steps = [];
      for (const c of [10, 25, 50, 100, 200, 400, 800]) {
        const step = await measure(name, S[name], c, dStress, sampler);
        steps.push(step);
        if (step.errorRate > 5 || step.p99 > 5000) break;
      }
      const ok = steps.filter((s) => s.p99 <= 1000 && s.errorRate < 1);
      result.stress[name] = {
        steps,
        maxConcurrencyWithinSLO: ok.length ? Math.max(...ok.map((s) => s.connections)) : 0,
        peakRps: Math.max(...steps.map((s) => s.rps)),
        breakingPoint: steps.find((s) => s.p99 > 1000 || s.errorRate >= 1)?.connections ?? null,
      };
    }
  } finally {
    sampler.stop();
    server.kill();
    await prisma.$disconnect();
  }

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(result, null, 2));
  console.log(`\nsaved ${OUT}`);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
