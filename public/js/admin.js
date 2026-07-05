const $ = (sel) => document.querySelector(sel);
let token = localStorage.getItem('dsr_token'); // demo-only; see README for production auth notes
let allRequests = [];

function authHeaders() {
  return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
}

function showLoggedIn(isIn) {
  $('#loginContainer').style.display = isIn ? 'none' : 'block';
  $('#dashboardContainer').style.display = isIn ? 'block' : 'none';
  $('#logoutLink').style.display = isIn ? 'inline' : 'none';
}

$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = $('#email').value, password = $('#password').value;
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    token = data.token;
    localStorage.setItem('dsr_token', token);
    showLoggedIn(true);
    loadDashboard();
  } catch (err) {
    $('#loginError').textContent = err.message;
  }
});

$('#logoutLink').addEventListener('click', (e) => {
  e.preventDefault();
  localStorage.removeItem('dsr_token');
  token = null;
  showLoggedIn(false);
});

function urgencyLabel(u) {
  return { ok: 'On track', soon: 'Due soon', urgent: 'Urgent', overdue: 'Overdue' }[u] || u;
}

async function loadDashboard() {
  const [reqRes, statsRes] = await Promise.all([
    fetch('/api/requests', { headers: authHeaders() }),
    fetch('/api/requests/meta/stats', { headers: authHeaders() }),
  ]);
  if (reqRes.status === 401) { showLoggedIn(false); return; }
  allRequests = await reqRes.json();
  const stats = await statsRes.json();

  $('#statGrid').innerHTML = `
    <div class="stat-box"><div class="num">${stats.total}</div><div class="label">Total Requests</div></div>
    <div class="stat-box"><div class="num" style="color:var(--rose)">${stats.overdue}</div><div class="label">Overdue</div></div>
    <div class="stat-box"><div class="num" style="color:var(--amber)">${stats.dueSoon}</div><div class="label">Due Soon</div></div>
    <div class="stat-box"><div class="num">${stats.avgResolutionDays ?? '—'}</div><div class="label">Avg. Days to Resolve</div></div>
  `;

  const body = $('#reqTableBody');
  body.innerHTML = '';
  $('#emptyState').style.display = allRequests.length ? 'none' : 'block';

  allRequests.forEach((r) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td class="mono">${r.id}</td>
      <td>${r.requesterName}<br><span class="help-text">${r.requesterEmail}</span></td>
      <td>${r.requestType}</td>
      <td>${r.framework}</td>
      <td>${r.status}</td>
      <td><span class="badge ${r.urgency}">${urgencyLabel(r.urgency)}</span><br><span class="help-text">${new Date(r.dueAt).toLocaleDateString()}</span></td>
      <td><button class="btn secondary" data-id="${r.id}" style="margin-top:0;padding:6px 14px;">Open</button></td>
    `;
    tr.querySelector('button').addEventListener('click', () => openDetail(r.id));
    body.appendChild(tr);
  });
}

async function openDetail(id) {
  const res = await fetch(`/api/requests/${id}`, { headers: authHeaders() });
  const r = await res.json();
  $('#dashboardContainer').style.display = 'none';
  $('#detailContainer').style.display = 'block';

  $('#detailContent').innerHTML = `
    <div class="card">
      <h2 style="margin-top:0;font-family:var(--font-display);color:var(--teal-deep);">${r.requestType} — <span class="mono">${r.id}</span></h2>
      <p><strong>${r.requesterName}</strong> — ${r.requesterEmail}</p>
      <p>Framework: ${r.framework} &nbsp;|&nbsp; Submitted: ${new Date(r.submittedAt).toLocaleString()} &nbsp;|&nbsp; Due: <strong>${new Date(r.dueAt).toLocaleDateString()}</strong> <span class="badge ${r.urgency}">${urgencyLabel(r.urgency)}</span></p>
      ${r.details ? `<p><em>${r.details}</em></p>` : ''}

      <label for="statusSelect">Status</label>
      <select id="statusSelect">
        ${['New', 'Verified', 'In Progress', 'Fulfilled', 'Rejected'].map(s => `<option ${s === r.status ? 'selected' : ''}>${s}</option>`).join('')}
      </select>

      <label for="assignInput">Assigned to</label>
      <input type="text" id="assignInput" value="${r.assignedTo || ''}" placeholder="Team member name">

      <label for="noteInput">Add a note</label>
      <textarea id="noteInput" placeholder="Internal note about this request…"></textarea>

      <button class="btn" id="saveBtn">Save Changes</button>
      <p class="help-text" id="saveMsg"></p>

      <h3 style="margin-top:28px;color:var(--teal-deep);">History</h3>
      ${r.notes.length ? r.notes.map(n => `<div class="finding"><div class="meta">${n.by} · ${new Date(n.at).toLocaleString()}</div>${n.text}</div>`).join('') : '<p class="help-text">No notes yet.</p>'}
    </div>
  `;

  $('#saveBtn').addEventListener('click', async () => {
    const patch = {
      status: $('#statusSelect').value,
      assignedTo: $('#assignInput').value,
      note: $('#noteInput').value.trim() || undefined,
    };
    const res2 = await fetch(`/api/requests/${id}`, {
      method: 'PATCH', headers: authHeaders(), body: JSON.stringify(patch),
    });
    if (res2.ok) {
      $('#saveMsg').textContent = 'Saved.';
      $('#saveMsg').style.color = 'var(--teal-deep)';
      loadDashboard();
    } else {
      $('#saveMsg').textContent = 'Save failed.';
      $('#saveMsg').style.color = 'var(--rose)';
    }
  });
}

$('#backBtn').addEventListener('click', () => {
  $('#detailContainer').style.display = 'none';
  $('#dashboardContainer').style.display = 'block';
  loadDashboard();
});

if (token) { showLoggedIn(true); loadDashboard(); } else { showLoggedIn(false); }
