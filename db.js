// Simple JSON-file datastore. No native compilation required, so this deploys
// cleanly on any host (Render, Railway, a plain VPS) without build tooling.
// For real production scale, swap this module for Postgres — the rest of the
// app talks to db.js through the functions below, so that swap stays contained here.

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
const FILES = {
  requests: path.join(DATA_DIR, 'requests.json'),
  users: path.join(DATA_DIR, 'users.json'),
  audit: path.join(DATA_DIR, 'audit.json'),
  scans: path.join(DATA_DIR, 'scans.json'),
};

function ensureFile(file) {
  if (!fs.existsSync(file)) fs.writeFileSync(file, '[]');
}

function init() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  Object.values(FILES).forEach(ensureFile);
}

function readAll(collection) {
  ensureFile(FILES[collection]);
  return JSON.parse(fs.readFileSync(FILES[collection], 'utf-8'));
}

function writeAll(collection, records) {
  fs.writeFileSync(FILES[collection], JSON.stringify(records, null, 2));
}

function insert(collection, record) {
  const records = readAll(collection);
  records.push(record);
  writeAll(collection, records);
  return record;
}

function update(collection, id, patch) {
  const records = readAll(collection);
  const idx = records.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  records[idx] = { ...records[idx], ...patch };
  writeAll(collection, records);
  return records[idx];
}

function findById(collection, id) {
  return readAll(collection).find((r) => r.id === id) || null;
}

module.exports = { init, readAll, writeAll, insert, update, findById, FILES };
