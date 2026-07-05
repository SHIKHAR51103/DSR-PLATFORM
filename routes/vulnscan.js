const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');
const { scan } = require('../vulnscan');

const router = express.Router();

router.post('/', requireAuth, (req, res) => {
  const { code, label } = req.body;
  if (!code || typeof code !== 'string' || !code.trim()) {
    return res.status(400).json({ error: 'code (string) is required' });
  }
  if (code.length > 200000) {
    return res.status(400).json({ error: 'Input too large — paste a smaller snippet or file section' });
  }
  const result = scan(code);
  const record = {
    id: 'scan_' + Date.now(),
    label: label || 'Untitled scan',
    by: req.user.email,
    at: new Date().toISOString(),
    score: result.score,
    grade: result.grade,
    findingCount: result.findingCount,
    findings: result.findings,
  };
  db.insert('scans', record);
  res.json(record);
});

router.get('/history', requireAuth, (req, res) => {
  const scans = db.readAll('scans').sort((a, b) => new Date(b.at) - new Date(a.at));
  res.json(scans.slice(0, 100).map(({ findings, ...rest }) => rest)); // list view omits full findings
});

router.get('/history/:id', requireAuth, (req, res) => {
  const record = db.findById('scans', req.params.id);
  if (!record) return res.status(404).json({ error: 'Not found' });
  res.json(record);
});

module.exports = router;
