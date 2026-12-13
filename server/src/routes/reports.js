const express = require('express');
const { buildReport, reportCacheField, RANGES } = require('../services/reportService');
const { todayIso } = require('../lib/dates');
const { respondPatient } = require('./cached');

const router = express.Router();

for (const type of Object.keys(RANGES)) {
  router.get(`/${type}`, async (req, res) => {
    const date = req.query.date || todayIso();
    const field = reportCacheField(type, date);
    if (!field) return res.json(await buildReport(req.user.id, type, date)); // invalid date -> 400
    return respondPatient(res, req.user.id, field, () => buildReport(req.user.id, type, date));
  });
}

module.exports = router;
