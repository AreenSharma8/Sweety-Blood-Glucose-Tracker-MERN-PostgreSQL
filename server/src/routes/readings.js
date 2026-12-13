const express = require('express');
const readingService = require('../services/readingService');

const router = express.Router();

router.get('/', async (req, res) => {
  const data = await readingService.listByDate(req.user.id, req.query.date);
  res.json({ data });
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
