const { patientCached, doctorCached, cacheStats } = require('../lib/cache');

/** Send a cached-or-computed result with an X-Cache header (HIT, MISS or BYPASS). */
async function send(res, lookup) {
  const { value, hit } = await lookup;
  res.set('X-Cache', hit ? 'HIT' : cacheStats().enabled ? 'MISS' : 'BYPASS');
  return value;
}

const sendPatient = (res, patientId, field, compute) => send(res, patientCached(patientId, field, compute));
const sendDoctor = (res, doctorId, field, compute) => send(res, doctorCached(doctorId, field, compute));

module.exports = { sendPatient, sendDoctor };
