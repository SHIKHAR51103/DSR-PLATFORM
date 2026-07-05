const $ = (sel) => document.querySelector(sel);
const token = localStorage.getItem('dsr_token');

if (!token) {
  window.location.href = 'admin.html';
}

function authHeaders() {
  return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
}

$('#logoutLink').addEventListener('click', (e) => {
  e.preventDefault();
  localStorage.removeItem('dsr_token');
  window.location.href = 'admin.html';
});

function gradeColor(grade) {
  if (grade === 'A' || grade === 'B') return 'var(--teal-deep)';
  if (grade === 'C') return 'var(--amber)';
  return 'var(--rose)';
}

$('#scanBtn').addEventListener('click', async () => {
  const code = $('#codeInput').value;
  const label = $('#labelInput').value;
  if (!code.trim()) return alert('Paste some code first.');
  const btn = $('#scanBtn');
  btn.disabled = true; btn.textContent = 'Scanning…';

  try {
    const res = await fetch('/api/vulnscan', {
      method: 'POST', headers: authHeaders(), body: JSON.stringify({ code, label }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    renderResult(data);
    loadHistory();
  } catch (err) {
    alert(err.message);
  } finally {
    btn.disabled = false; btn.textContent = 'Run Scan';
  }
});

function renderResult(data) {
  const card = $('#resultCard');
  card.className = 'card';
  card.style.display = 'block';
  card.innerHTML = `
    <div class="score-ring">
      <div class="score-num" style="color:${gradeColor(data.grade)}">${data.grade}</div>
      <div>
        <div style="font-weight:600;">Security Score: ${data.score}/100</div>
        <div class="help-text">${data.findingCount} finding${data.findingCount === 1 ? '' : 's'} across the scanned code</div>
      </div>
    </div>
    ${data.findings.length === 0 ? '<p>No pattern-matched issues found in this snippet. Doesn\'t guarantee it\'s secure — just clean against these rules.</p>' :
      data.findings.map(f => `
        <div class="finding ${f.severity}">
          <div class="title">${f.title} <span class="badge ${f.severity}">${f.severity}</span></div>
          <div class="meta">Line ~${f.line}</div>
          <code>${f.snippet.replace(/</g, '&lt;')}</code>
          <p style="margin:8px 0 0;font-size:0.88rem;">${f.advice}</p>
        </div>
      `).join('')
    }
  `;
  card.scrollIntoView({ behavior: 'smooth' });
}

async function loadHistory() {
  const res = await fetch('/api/vulnscan/history', { headers: authHeaders() });
  if (res.status === 401) { window.location.href = 'admin.html'; return; }
  const scans = await res.json();
  $('#historyBody').innerHTML = scans.map(s => `
    <tr>
      <td>${s.label}</td>
      <td><span style="color:${gradeColor(s.grade)};font-weight:700;">${s.grade}</span></td>
      <td>${s.findingCount}</td>
      <td>${new Date(s.at).toLocaleString()}</td>
    </tr>
  `).join('') || '<tr><td colspan="4" class="help-text">No scans yet.</td></tr>';
}

loadHistory();
