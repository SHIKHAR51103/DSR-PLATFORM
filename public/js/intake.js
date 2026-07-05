let frameworks = {};

async function loadFrameworks() {
  const res = await fetch('/api/requests/meta/frameworks');
  frameworks = await res.json();
}

document.getElementById('framework').addEventListener('change', (e) => {
  const sel = document.getElementById('requestType');
  const fw = frameworks[e.target.value];
  sel.innerHTML = '';
  if (!fw) {
    sel.innerHTML = '<option value="">Select a regulation first…</option>';
    return;
  }
  sel.innerHTML = '<option value="">Select…</option>' +
    fw.requestTypes.map((t) => `<option value="${t}">${t}</option>`).join('');
});

document.getElementById('dsrForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector('button');
  btn.disabled = true;
  btn.textContent = 'Submitting…';

  const payload = {
    requesterName: document.getElementById('requesterName').value,
    requesterEmail: document.getElementById('requesterEmail').value,
    framework: document.getElementById('framework').value,
    requestType: document.getElementById('requestType').value,
    details: document.getElementById('details').value,
  };

  try {
    const res = await fetch('/api/requests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Submission failed');

    document.getElementById('reqId').textContent = data.id;
    document.getElementById('dueDate').textContent = new Date(data.dueAt).toLocaleDateString(undefined, {
      year: 'numeric', month: 'long', day: 'numeric',
    });
    document.getElementById('resultCard').style.display = 'block';
    e.target.reset();
    document.getElementById('resultCard').scrollIntoView({ behavior: 'smooth' });
  } catch (err) {
    alert(err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Submit Request';
  }
});

loadFrameworks();
