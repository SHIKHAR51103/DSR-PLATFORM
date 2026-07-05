const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');
const { FRAMEWORKS, dueDate, urgency } = require('../compliance');

const router = express.Router();

function logAudit(action, actor, targetId, details) {
  db.insert('audit', {
    id: 'a_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
    action,
    actor,
    targetId,
    details,
    at: new Date().toISOString(),
  });
}

// Public: list supported frameworks + request types (for the intake form)
router.get('/meta/frameworks', (req, res) => {
  res.json(FRAMEWORKS);
});

// Public: submit a new DSR
router.post('/', (req, res) => {
  const { requesterName, requesterEmail, framework, requestType, details } = req.body;
  if (!requesterName || !requesterEmail || !framework || !requestType) {
    return res.status(400).json({ error: 'requesterName, requesterEmail, framework, and requestType are required' });
  }
  if (!FRAMEWORKS[framework]) {
    return res.status(400).json({ error: 'Unknown framework' });
  }
  const submittedAt = new Date().toISOString();
  const record = {
    id: 'DSR-' + Date.now().toString(36).toUpperCase(),
    requesterName,
    requesterEmail,
    framework,
    requestType,
    details: details || '',
    status: 'New',
    submittedAt,
    dueAt: dueDate(framework, submittedAt),
    assignedTo: null,
    notes: [],
  };
  db.insert('requests', record);
  logAudit('request_submitted', requesterEmail, record.id, `${requestType} request under ${framework}`);
  res.status(201).json({ id: record.id, dueAt: record.dueAt });
});

// Public: check status of a specific request by ID + email (lightweight verification)
router.get('/:id/status', (req, res) => {
  const { email } = req.query;
  const record = db.findById('requests', req.params.id);
  if (!record || record.requesterEmail !== email) {
    return res.status(404).json({ error: 'Request not found' });
  }
  res.json({
    id: record.id,
    status: record.status,
    dueAt: record.dueAt,
    submittedAt: record.submittedAt,
    requestType: record.requestType,
  });
});

// --- Admin routes below ---

router.get('/', requireAuth, (req, res) => {
  const records = db.readAll('requests').map((r) => ({ ...r, urgency: urgency(r.dueAt) }));
  records.sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt));
  res.json(records);
});

router.get('/:id', requireAuth, (req, res) => {
  const record = db.findById('requests', req.params.id);
  if (!record) return res.status(404).json({ error: 'Not found' });
  res.json({ ...record, urgency: urgency(record.dueAt) });
});

router.patch('/:id', requireAuth, (req, res) => {
  const { status, assignedTo, note } = req.body;
  const record = db.findById('requests', req.params.id);
  if (!record) return res.status(404).json({ error: 'Not found' });

  const patch = {};
  if (status) patch.status = status;
  if (assignedTo !== undefined) patch.assignedTo = assignedTo;
  if (note) {
    patch.notes = [...record.notes, { text: note, by: req.user.email, at: new Date().toISOString() }];
  }
  const updated = db.update('requests', req.params.id, patch);
  logAudit('request_updated', req.user.email, req.params.id, JSON.stringify(patch));
  res.json(updated);
});

router.get('/meta/audit-log', requireAuth, (req, res) => {
  const logs = db.readAll('audit').sort((a, b) => new Date(b.at) - new Date(a.at));
  res.json(logs.slice(0, 500));
});

router.get('/meta/stats', requireAuth, (req, res) => {
  const records = db.readAll('requests');
  const now = new Date();
  const stats = {
    total: records.length,
    byStatus: {},
    overdue: 0,
    dueSoon: 0,
    avgResolutionDays: null,
  };
  const resolutionTimes = [];
  records.forEach((r) => {
    stats.byStatus[r.status] = (stats.byStatus[r.status] || 0) + 1;
    const u = urgency(r.dueAt);
    if (u === 'overdue') stats.overdue++;
    if (u === 'urgent' || u === 'soon') stats.dueSoon++;
    if (r.status === 'Fulfilled' || r.status === 'Rejected') {
      const resolvedNote = r.notes[r.notes.length - 1];
      const end = resolvedNote ? new Date(resolvedNote.at) : now;
      resolutionTimes.push((end - new Date(r.submittedAt)) / (1000 * 60 * 60 * 24));
    }
  });
  if (resolutionTimes.length) {
    stats.avgResolutionDays = (
      resolutionTimes.reduce((a, b) => a + b, 0) / resolutionTimes.length
    ).toFixed(1);
  }
  res.json(stats);
});

module.exports = router;
