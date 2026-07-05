# Data Rights Portal — DSR Compliance Platform

A full-stack application for managing **Data Subject Requests** (access, correction,
deletion, portability) under **HIPAA**, **GDPR**, and **India's DPDP Act** — plus a
built-in, self-contained **rule-based vulnerability scanner**, so security
review doesn't depend on any external AI model or third-party API.

Built with Node.js/Express, vanilla JS on the frontend, and a lightweight JSON
file datastore (zero native dependencies, so it deploys anywhere without build
tooling issues).

## What's inside

- **Public intake form** — patients/users submit a DSR, get a request ID and a
  deadline calculated from the applicable law
- **Public tracker** — check a request's status with the request ID + email
- **Staff dashboard** — login-protected, lists all requests sorted by deadline
  urgency, lets staff update status, assign owners, and leave notes
- **Audit log** — every status change is recorded with who/when
- **Compliance stats** — overdue count, due-soon count, average resolution time
- **Vulnerability scanner** — paste code, get a security score and a list of
  findings (hardcoded secrets, SQL injection risk, weak hashing, XSS via
  innerHTML, disabled TLS verification, wildcard CORS, unrestricted uploads,
  insecure randomness, etc.) — runs entirely on your own server

## What the scanner actually is (please read before presenting this)

**This is not AI or machine learning.** The vulnerability scanner is a
deterministic rule engine: a fixed list of regex patterns matched against
known-bad code shapes (hardcoded secrets, string-concatenated SQL, `eval()`,
weak hashing, etc.), with a simple severity-weighted score on top. No model
is doing any reasoning — it's the same category of technique as a linter.

That's a deliberate design choice, not a limitation to hide: it means scanned
code never leaves your infrastructure, there's no per-scan cost, it works with
zero internet access, and there's no external vendor or model in the loop —
which matters for orgs that don't want security-adjacent code anywhere near
a third-party API, AI-powered or not.

It's a solid first-pass triage tool — **not** a replacement for a real
security audit, penetration test, or a dedicated tool like Semgrep/Snyk
before this touches real patient data. When describing this project (to a
CEO, in an interview, on a resume), call it a "rule-based" or "heuristic"
scanner — not "AI-powered" — to avoid overstating what it does.

## Running locally

```bash
npm install
cp .env.example .env    # edit JWT_SECRET and admin credentials
npm start
```

Visit:
- `http://localhost:3000` — public intake form
- `http://localhost:3000/admin.html` — staff login (see `.env` for the seeded
  admin email/password — **change this password on first login**, there's a
  `/api/auth/change-password` endpoint for that)

## Deploying (so you have a live URL to show your CEO)

This app has no native build dependencies, so it deploys cleanly on any
Node-friendly host. Two easy free/cheap options:

**Render.com**
1. Push this folder to a GitHub repo
2. New → Web Service → connect the repo
3. Build command: `npm install` · Start command: `npm start`
4. Add environment variables from `.env.example` in the dashboard
5. Deploy — you get a public `https://your-app.onrender.com` URL

**Railway.app** — similar flow, connect repo, set env vars, deploy.

⚠️ One important note before pointing this at real patient data: the JSON
file datastore is fine for a demo or small pilot, but for real production use
at scale you'll want Postgres, encryption at rest, proper RBAC beyond a single
admin role, and a real legal/security review. `db.js` is written as a thin
wrapper specifically so that swap is contained to one file when you're ready.

## Compliance deadlines used (`compliance.js`)

| Framework | Response window |
|---|---|
| HIPAA | 30 days (+30 day extension allowed) |
| GDPR | 30 days (+60 day extension for complex requests) |
| DPDP Act (India) | 90 days |

These are the commonly cited statutory windows, included as a sensible
starting point — not legal advice. Have this confirmed by legal/compliance
before relying on it for real requests.

## Project structure

```
dsr-app/
├── server.js           # Express app entry point
├── db.js                # JSON file datastore
├── compliance.js        # Framework deadline rules
├── vulnscan.js           # Vulnerability scanning rule engine
├── middleware/auth.js    # JWT auth
├── routes/
│   ├── auth.js
│   ├── requests.js
│   └── vulnscan.js
├── public/                # Frontend (intake form, tracker, admin, scanner)
└── data/                  # JSON data files (created at runtime)
```

## Suggested talking points for your CEO pitch

- Live demo: submit a request on the public form, then show it appearing on
  the staff dashboard with a real countdown to the legal deadline
- Show the vulnerability scanner catching a real issue live (paste in a
  snippet with a hardcoded API key)
- Frame it as: "this is a working foundation — before we put real patient
  data through it, here's what a security/compliance review would need to
  sign off on" (shows judgment, not just enthusiasm)
- When describing the scanner out loud, say "automated rule-based scanner" or
  "built-in security linter" — not "AI-powered." If asked "does it use AI,"
  the honest answer is no, and that's a fair, defensible answer: it's fully
  offline, has zero external dependencies, and that's the point.
