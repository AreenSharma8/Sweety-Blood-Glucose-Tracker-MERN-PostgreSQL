const { patientCached, doctorCached, cacheStats } = require('../lib/cache');

/** Write a cached-or-computed JSON body straight to the response, with X-Cache (HIT, MISS or BYPASS). */
async function respond(res, lookup) {
  const { raw, hit } = await lookup;
  res.set('X-Cache', hit ? 'HIT' : cacheStats().enabled ? 'MISS' : 'BYPASS');
  res.type('application/json').send(raw);
}

/** `compute` returns the whole response body; it runs only on a cache miss. */
const respondPatient = (res, patientId, field, compute) => respond(res, patientCached(patientId, field, compute));
const respondDoctor = (res, doctorId, field, compute) => respond(res, doctorCached(doctorId, field, compute));

module.exports = { respondPatient, respondDoctor };
