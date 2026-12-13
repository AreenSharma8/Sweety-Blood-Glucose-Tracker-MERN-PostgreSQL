const express = require('express');
const { buildReport, RANGES } = require('../services/reportService');
const { todayIso } = require('../lib/dates');
const { sendPatient } = require('./cached');

const router = express.Router();

for (const type of Object.keys(RANGES)) {
  router.get(`/${type}`, async (req, res) => {
    const date = req.query.date || todayIso();
    res.json(await sendPatient(res, req.user.id, `report:${type}:${date}`, () => buildReport(req.user.id, type, date)));
  });
}

module.exports = router;
