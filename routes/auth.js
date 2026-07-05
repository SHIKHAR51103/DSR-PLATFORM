const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db');
const { SECRET } = require('../middleware/auth');

const router = express.Router();

function seedAdminIfNeeded() {
  const users = db.readAll('users');
  if (users.length > 0) return;
  const defaultPassword = process.env.ADMIN_DEFAULT_PASSWORD || 'ChangeMe123!';
  const hash = bcrypt.hashSync(defaultPassword, 10);
  db.insert('users', {
    id: 'u_' + Date.now(),
    email: process.env.ADMIN_DEFAULT_EMAIL || 'admin@example.com',
    passwordHash: hash,
    role: 'admin',
    createdAt: new Date().toISOString(),
  });
  console.log('Seeded default admin user:', process.env.ADMIN_DEFAULT_EMAIL || 'admin@example.com', '/', defaultPassword);
  console.log('CHANGE THIS PASSWORD IMMEDIATELY after first login.');
}

seedAdminIfNeeded();

router.post('/login', (req, res) => {
  const { email, password } = req.body;
  const users = db.readAll('users');
  const user = users.find((u) => u.email === email);
  if (!user || !bcrypt.compareSync(password || '', user.passwordHash)) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, SECRET, {
    expiresIn: '8h',
  });
  res.json({ token, user: { email: user.email, role: user.role } });
});

router.post('/change-password', (req, res) => {
  const { email, oldPassword, newPassword } = req.body;
  const users = db.readAll('users');
  const user = users.find((u) => u.email === email);
  if (!user || !bcrypt.compareSync(oldPassword || '', user.passwordHash)) {
    return res.status(401).json({ error: 'Current credentials incorrect' });
  }
  if (!newPassword || newPassword.length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters' });
  }
  db.update('users', user.id, { passwordHash: bcrypt.hashSync(newPassword, 10) });
  res.json({ ok: true });
});

module.exports = router;
