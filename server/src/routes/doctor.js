const express = require('express');
const doctorService = require('../services/doctorService');
const { buildReport, buildSummary, buildLogbook, RANGES } = require('../services/reportService');
const { notFound } = require('../lib/httpError');

// Read-only access for doctors to the patients assigned to them.
const router = express.Router();

router.get('/patients', async (req, res) => {
  res.json({ data: await doctorService.listPatients(req.user.id) });
});

router.get('/patients/:patientId', async (req, res) => {
  res.json({ patient: await doctorService.getPatient(req.user.id, req.params.patientId) });
});

// Overview for the last 7, 30 or 90 days ending on ?date (default today): ?days=30
router.get('/patients/:patientId/summary', async (req, res) => {
  await doctorService.assertAssigned(req.user.id, req.params.patientId);
  res.json(await buildSummary(req.params.patientId, { date: req.query.date || undefined, days: req.query.days ?? 30 }));
});

// Month logbook: ?month=YYYY-MM (default this month)
router.get('/patients/:patientId/logbook', async (req, res) => {
  await doctorService.assertAssigned(req.user.id, req.params.patientId);
  res.json(await buildLogbook(req.params.patientId, req.query.month || undefined));
});

router.get('/patients/:patientId/reports/:type', async (req, res) => {
  if (!Object.hasOwn(RANGES, req.params.type)) throw notFound('Report');
  await doctorService.assertAssigned(req.user.id, req.params.patientId);
  res.json(await buildReport(req.params.patientId, req.params.type, req.query.date || undefined));
});

module.exports = router;
