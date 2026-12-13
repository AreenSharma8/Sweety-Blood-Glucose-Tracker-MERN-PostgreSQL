/**
 * Read-through cache for report-style responses, backed by Redis.
 *
 * Layout (all keys prefixed with "sweety:v1:"):
 *   u:<patientId>      hash   one field per cached result for that patient
 *                             (readings:<date>, report:<type>:<date>, summary:<days>:<date>,
 *                              logbook:<month>, card:<doctorId>:<date>, page:<page>:<limit>)
 *   doc:<doctorId>     hash   the doctor's patient list (field list:<date>)
 *   role:<userId>      string the user's role
 *   pd:<patientId>     string JSON list of the patient's doctor ids (used when invalidating)
 *
 * Values are stored as the exact JSON text sent to the client, so a hit is written
 * to the response as-is (no parse / re-encode), and a miss is encoded only once.
 *
 * A reading change for a patient deletes u:<patientId> and doc:<id> of each of their
 * doctors: one round trip, no key scans. It is repeated ~1 s later to catch a request
 * that was computing from the old data while the write committed.
 *
 * Every entry also has a TTL. Without REDIS_URL, or while Redis is unreachable,
 * the cache is bypassed and the app reads from PostgreSQL as before.
 */
const config = require('../config');

const PREFIX = 'sweety:v1:';
const stats = { hits: 0, misses: 0, errors: 0 };

/* ---------- stores ---------- */

class RedisStore {
  constructor(client) {
    this.client = client;
  }

  get ready() {
    return this.client.isReady;
  }

  hget(key, field) {
    return this.client.hGet(key, field);
  }

  async hset(key, field, value, ttl) {
    await this.client.multi().hSet(key, field, value).expire(key, ttl).exec();
  }

  get(key) {
    return this.client.get(key);
  }

  async set(key, value, ttl) {
    await this.client.set(key, value, { EX: ttl });
  }

  async del(keys) {
    if (keys.length) await this.client.del(keys);
  }

  async quit() {
    await this.client.quit();
  }
}

/** In-process store with the same interface, used by tests. */
class MemoryStore {
  constructor() {
    this.data = new Map();
    this.ready = true;
  }

  async hget(key, field) {
    return this.data.get(key)?.get(field) ?? null;
  }

  async hset(key, field, value) {
    if (!this.data.has(key)) this.data.set(key, new Map());
    this.data.get(key).set(field, value);
  }

  async get(key) {
    return this.data.get(key) ?? null;
  }

  async set(key, value) {
    this.data.set(key, value);
  }

  async del(keys) {
    keys.forEach((k) => this.data.delete(k));
  }

  async quit() {}
}

let store = null;

/** Connects to Redis when REDIS_URL is set. Never throws: without Redis the app still works. */
async function connectCache(url = config.redisUrl) {
  if (!url) return false;
  const { createClient } = require('redis');
  const client = createClient({
    url,
    socket: { connectTimeout: 2000, reconnectStrategy: (retries) => Math.min(retries * 200, 5000) },
  });
  client.on('error', () => {
    stats.errors += 1;
  });
  try {
    await client.connect();
    store = new RedisStore(client);
    return true;
  } catch (err) {
    console.warn(`Redis unavailable (${err.message}); continuing without cache.`);
    store = null;
    return false;
  }
}

async function disconnectCache() {
  const s = store;
  store = null;
  if (s) await s.quit().catch(() => {});
}

/** For tests: use an in-memory store (or null to disable). */
function useStore(s) {
  store = s;
}

const enabled = () => Boolean(store && store.ready);

/* ---------- read-through helpers ---------- */

/** Returns { raw, hit }: raw is the JSON text of the result. */
async function readThrough(read, write, compute) {
  if (enabled()) {
    try {
      const raw = await read();
      if (raw != null) {
        stats.hits += 1;
        return { raw, hit: true };
      }
      stats.misses += 1;
    } catch {
      stats.errors += 1;
    }
  }
  const raw = JSON.stringify(await compute());
  if (enabled()) write(raw).catch(() => (stats.errors += 1));
  return { raw, hit: false };
}

/** Cache a result that depends only on one patient's readings. */
const patientCached = (patientId, field, compute) =>
  readThrough(
    () => store.hget(`${PREFIX}u:${patientId}`, field),
    (v) => store.hset(`${PREFIX}u:${patientId}`, field, v, config.cacheTtlSeconds),
    compute,
  );

/** Cache a doctor's patient list (depends on all of their patients). */
const doctorCached = (doctorId, field, compute) =>
  readThrough(
    () => store.hget(`${PREFIX}doc:${doctorId}`, field),
    (v) => store.hset(`${PREFIX}doc:${doctorId}`, field, v, config.cacheTtlSeconds),
    compute,
  );

const parsed = async (lookup) => JSON.parse((await lookup).raw);

/** A user's role, cached for 60 s (roles change rarely, and the CLI invalidates them). */
const roleCached = (userId, compute) =>
  parsed(
    readThrough(
      () => store.get(`${PREFIX}role:${userId}`),
      (v) => store.set(`${PREFIX}role:${userId}`, v, 60),
      compute,
    ),
  );

/** The ids of a patient's doctors (needed on every write to clear their lists). */
const patientDoctorsCached = (patientId, compute) =>
  parsed(
    readThrough(
      () => store.get(`${PREFIX}pd:${patientId}`),
      (v) => store.set(`${PREFIX}pd:${patientId}`, v, config.cacheTtlSeconds),
      compute,
    ),
  );

/* ---------- invalidation ---------- */

async function deleteKeys(keys) {
  if (!enabled() || !keys.length) return;
  try {
    await store.del(keys.map((k) => PREFIX + k));
  } catch {
    stats.errors += 1;
  }
}

/**
 * Drop everything cached from this patient's readings. `doctorIds` are the patient's
 * doctors (their patient lists include this patient's figures).
 */
async function invalidatePatient(patientId, doctorIds = []) {
  const keys = [`u:${patientId}`, ...doctorIds.map((d) => `doc:${d}`)];
  await deleteKeys(keys);
  setTimeout(() => deleteKeys(keys), 1000).unref?.();
}

/** After an assignment change: the doctor's list and the patient's doctor ids. */
const invalidateAssignment = (doctorId, patientId) => deleteKeys([`doc:${doctorId}`, `pd:${patientId}`]);
const invalidateRole = (userId) => deleteKeys([`role:${userId}`]);

const cacheStats = () => ({ enabled: enabled(), ...stats });

module.exports = {
  connectCache,
  disconnectCache,
  useStore,
  MemoryStore,
  patientCached,
  doctorCached,
  roleCached,
  patientDoctorsCached,
  invalidatePatient,
  invalidateAssignment,
  invalidateRole,
  cacheStats,
};
