const express = require('express');
const doctorService = require('../services/doctorService');
const { buildReport, buildSummary, buildLogbook, RANGES } = require('../services/reportService');
const { notFound } = require('../lib/httpError');
const { todayIso } = require('../lib/dates');
const { sendPatient, sendDoctor } = require('./cached');

// Read-only access for doctors to the patients assigned to them.
// The assignment is checked against the database on every request; only the
// patient data behind it is cached (shared with the patient's own reports).
const router = express.Router();

router.get('/patients', async (req, res) => {
  const data = await sendDoctor(res, req.user.id, `list:${todayIso()}`, () => doctorService.listPatients(req.user.id));
  res.json({ data });
});

router.get('/patients/:patientId', async (req, res) => {
  const { patientId } = req.params;
  await doctorService.assertAssigned(req.user.id, patientId);
  const patient = await sendPatient(res, patientId, `card:${req.user.id}:${todayIso()}`, () =>
    doctorService.getPatient(req.user.id, patientId),
  );
  res.json({ patient });
});

// Overview for the last 7, 30 or 90 days ending on ?date (default today): ?days=30
router.get('/patients/:patientId/summary', async (req, res) => {
  const { patientId } = req.params;
  await doctorService.assertAssigned(req.user.id, patientId);
  const date = req.query.date || todayIso();
  const days = req.query.days ?? 30;
  res.json(await sendPatient(res, patientId, `summary:${days}:${date}`, () => buildSummary(patientId, { date, days })));
});

// Month logbook: ?month=YYYY-MM (default this month)
router.get('/patients/:patientId/logbook', async (req, res) => {
  const { patientId } = req.params;
  await doctorService.assertAssigned(req.user.id, patientId);
  const month = req.query.month || todayIso().slice(0, 7);
  // the current month grows each day, so its key includes today's date
  const field = month === todayIso().slice(0, 7) ? `logbook:${month}:${todayIso()}` : `logbook:${month}`;
  res.json(await sendPatient(res, patientId, field, () => buildLogbook(patientId, month)));
});

router.get('/patients/:patientId/reports/:type', async (req, res) => {
  const { patientId, type } = req.params;
  if (!Object.hasOwn(RANGES, type)) throw notFound('Report');
  await doctorService.assertAssigned(req.user.id, patientId);
  const date = req.query.date || todayIso();
  res.json(await sendPatient(res, patientId, `report:${type}:${date}`, () => buildReport(patientId, type, date)));
});

module.exports = router;
