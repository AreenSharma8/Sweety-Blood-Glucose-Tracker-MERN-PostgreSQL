const express = require('express');
const { buildReport, RANGES } = require('../services/reportService');

const router = express.Router();

for (const type of Object.keys(RANGES)) {
  router.get(`/${type}`, async (req, res) => {
    res.json(await buildReport(req.user.id, type, req.query.date || undefined));
  });
}

module.exports = router;
