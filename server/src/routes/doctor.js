const express = require('express');
const doctorService = require('../services/doctorService');
const { buildReport, buildSummary, buildLogbook, reportCacheField, RANGES } = require('../services/reportService');
const { notFound } = require('../lib/httpError');
const { todayIso } = require('../lib/dates');
const { respondPatient, respondDoctor } = require('./cached');

// Read-only access for doctors to the patients assigned to them.
// The assignment is checked against the database on every request; only the
// patient data behind it is cached (shared with the patient's own reports).
const router = express.Router();

router.get('/patients', async (req, res) => {
  await respondDoctor(res, req.user.id, `list:${todayIso()}`, async () => ({
    data: await doctorService.listPatients(req.user.id),
  }));
});

router.get('/patients/:patientId', async (req, res) => {
  const { patientId } = req.params;
  await doctorService.assertAssigned(req.user.id, patientId);
  await respondPatient(res, patientId, `card:${req.user.id}:${todayIso()}`, async () => ({
    patient: await doctorService.getPatient(req.user.id, patientId),
  }));
});

// Overview for the last 7, 30 or 90 days ending on ?date (default today): ?days=30
router.get('/patients/:patientId/summary', async (req, res) => {
  const { patientId } = req.params;
  await doctorService.assertAssigned(req.user.id, patientId);
  const date = req.query.date || todayIso();
  const days = req.query.days ?? 30;
  await respondPatient(res, patientId, `summary:${days}:${date}`, () => buildSummary(patientId, { date, days }));
});

// Month logbook: ?month=YYYY-MM (default this month)
router.get('/patients/:patientId/logbook', async (req, res) => {
  const { patientId } = req.params;
  await doctorService.assertAssigned(req.user.id, patientId);
  const month = req.query.month || todayIso().slice(0, 7);
  // the current month grows each day, so its key includes today's date
  const field = month === todayIso().slice(0, 7) ? `logbook:${month}:${todayIso()}` : `logbook:${month}`;
  await respondPatient(res, patientId, field, () => buildLogbook(patientId, month));
});

router.get('/patients/:patientId/reports/:type', async (req, res) => {
  const { patientId, type } = req.params;
  if (!Object.hasOwn(RANGES, type)) throw notFound('Report');
  await doctorService.assertAssigned(req.user.id, patientId);
  const date = req.query.date || todayIso();
  const field = reportCacheField(type, date);
  if (!field) return res.json(await buildReport(patientId, type, date)); // invalid date -> 400
  return respondPatient(res, patientId, field, () => buildReport(patientId, type, date));
});

module.exports = router;
