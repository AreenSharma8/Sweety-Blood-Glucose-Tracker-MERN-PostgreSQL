const express = require('express');
const readingService = require('../services/readingService');
const { sendPatient } = require('./cached');

const router = express.Router();

// ?date=YYYY-MM-DD -> that day's readings in slot order: { data }
// otherwise        -> all readings, newest first, paginated:
//                     { data, page, limit, total, totalPages } (?page=1&limit=20, limit <= 100)
router.get('/', async (req, res) => {
  const { date, page = '', limit = '' } = req.query;
  if (date !== undefined) {
    const data = await sendPatient(res, req.user.id, `readings:${date}`, () => readingService.listByDate(req.user.id, date));
    return res.json({ data });
  }
  return res.json(
    await sendPatient(res, req.user.id, `page:${page}:${limit}`, () => readingService.listPaged(req.user.id, req.query)),
  );
});

router.post('/', async (req, res) => {
  const reading = await readingService.create(req.user.id, req.body);
  res.status(201).json({ reading });
});

router.put('/:id', async (req, res) => {
  const reading = await readingService.update(req.user.id, req.params.id, req.body);
  res.json({ reading });
});

router.delete('/:id', async (req, res) => {
  await readingService.remove(req.user.id, req.params.id);
  res.status(204).end();
});

module.exports = router;
