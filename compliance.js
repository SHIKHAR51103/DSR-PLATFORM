// Deadline windows per framework. These are the commonly cited statutory windows;
// treat them as a starting point, not legal advice — have counsel confirm before
// relying on them for real patient/user data.
const FRAMEWORKS = {
  HIPAA: {
    label: 'HIPAA (US)',
    responseDays: 30,
    extensionDays: 30,
    requestTypes: ['Access', 'Amendment', 'Accounting of Disclosures', 'Restriction Request'],
  },
  GDPR: {
    label: 'GDPR (EU/UK)',
    responseDays: 30,
    extensionDays: 60,
    requestTypes: ['Access', 'Rectification', 'Erasure', 'Portability', 'Restriction', 'Objection'],
  },
  DPDP: {
    label: "India's DPDP Act",
    responseDays: 90,
    extensionDays: 0,
    requestTypes: ['Access', 'Correction', 'Erasure', 'Grievance Redressal', 'Nominee Request'],
  },
};

function dueDate(framework, submittedAt) {
  const cfg = FRAMEWORKS[framework] || FRAMEWORKS.GDPR;
  const submitted = new Date(submittedAt);
  const due = new Date(submitted);
  due.setDate(due.getDate() + cfg.responseDays);
  return due.toISOString();
}

function urgency(dueAt) {
  const daysLeft = (new Date(dueAt) - new Date()) / (1000 * 60 * 60 * 24);
  if (daysLeft < 0) return 'overdue';
  if (daysLeft <= 5) return 'urgent';
  if (daysLeft <= 10) return 'soon';
  return 'ok';
}

module.exports = { FRAMEWORKS, dueDate, urgency };
