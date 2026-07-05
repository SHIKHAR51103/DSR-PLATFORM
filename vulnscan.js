// Local, self-contained vulnerability scanner.
// Runs entirely on-server using pattern + heuristic rules — no AI/ML model
// and no third-party security API (VirusTotal, Snyk, etc.) involved. It works
// fully offline and scanned code never leaves your infrastructure.
//
// This is NOT machine learning or an LLM reasoning about the code — it's a
// deterministic rule engine (regex pattern match + severity scoring). Treat
// it as an automated first-pass triage tool, not a substitute for a real
// security audit or a dedicated tool like Semgrep before handling real
// patient data.

const RULES = [
  {
    id: 'hardcoded-secret',
    severity: 'critical',
    pattern: /(api[_-]?key|secret|password|token)\s*[:=]\s*["'][A-Za-z0-9_\-]{8,}["']/gi,
    title: 'Hardcoded credential or secret',
    advice: 'Move secrets to environment variables or a secrets manager (e.g. Vault, AWS Secrets Manager). Never commit literal keys/passwords to source.',
  },
  {
    id: 'sql-injection',
    severity: 'critical',
    pattern: /(SELECT|INSERT|UPDATE|DELETE)[^;]{0,200}\+\s*(req\.|input|params|query)/gi,
    title: 'Possible SQL injection (string-concatenated query)',
    advice: 'Use parameterized queries / prepared statements instead of concatenating user input into SQL strings.',
  },
  {
    id: 'eval-usage',
    severity: 'high',
    pattern: /\beval\s*\(/g,
    title: 'Use of eval()',
    advice: 'Avoid eval() on any input that could be influenced by a user — it enables arbitrary code execution.',
  },
  {
    id: 'weak-hash',
    severity: 'medium',
    pattern: /\b(md5|sha1)\s*\(/gi,
    title: 'Weak hashing algorithm',
    advice: 'Use bcrypt/argon2 for passwords, or SHA-256+ for integrity checks. MD5/SHA1 are broken for security purposes.',
  },
  {
    id: 'xss-innerhtml',
    severity: 'high',
    pattern: /\.innerHTML\s*=\s*(?!['"`]\s*['"`])/g,
    title: 'Possible DOM XSS via innerHTML',
    advice: 'Use textContent for plain text, or sanitize with DOMPurify before injecting HTML built from user input.',
  },
  {
    id: 'disabled-tls-verify',
    severity: 'critical',
    pattern: /rejectUnauthorized\s*:\s*false|NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*['"]?0/g,
    title: 'TLS certificate verification disabled',
    advice: 'Never disable certificate verification outside of local dev — it allows man-in-the-middle attacks.',
  },
  {
    id: 'permissive-cors',
    severity: 'medium',
    pattern: /Access-Control-Allow-Origin['"]?\s*[:=]\s*['"]\*['"]/g,
    title: 'Wildcard CORS policy',
    advice: 'Restrict Access-Control-Allow-Origin to known, trusted origins rather than "*", especially on endpoints handling patient/user data.',
  },
  {
    id: 'unrestricted-file-upload',
    severity: 'high',
    pattern: /multer\(\s*\)|upload\.single\(|upload\.any\(/g,
    title: 'File upload without visible size/type restriction',
    advice: 'Set fileFilter and limits on multer (or equivalent) — restrict extensions/MIME types and cap file size.',
  },
  {
    id: 'debug-flag-on',
    severity: 'low',
    pattern: /debug\s*[:=]\s*true/gi,
    title: 'Debug mode flag left on',
    advice: 'Confirm debug/verbose flags are off in production builds — they can leak stack traces and internals.',
  },
  {
    id: 'insecure-random',
    severity: 'medium',
    pattern: /Math\.random\(\)/g,
    title: 'Math.random() used (not cryptographically secure)',
    advice: 'For tokens, IDs, or anything security-relevant, use crypto.randomBytes()/crypto.randomUUID() instead.',
  },
];

const SEVERITY_WEIGHT = { critical: 40, high: 20, medium: 10, low: 4 };

function scan(code) {
  const findings = [];
  RULES.forEach((rule) => {
    const matches = [...code.matchAll(rule.pattern)];
    if (matches.length === 0) return;
    matches.slice(0, 5).forEach((m) => {
      const upToMatch = code.slice(0, m.index);
      const line = upToMatch.split('\n').length;
      findings.push({
        id: rule.id,
        severity: rule.severity,
        title: rule.title,
        advice: rule.advice,
        line,
        snippet: m[0].slice(0, 120),
      });
    });
  });

  const score = Math.max(
    0,
    100 - findings.reduce((sum, f) => sum + (SEVERITY_WEIGHT[f.severity] || 0), 0)
  );

  findings.sort((a, b) => SEVERITY_WEIGHT[b.severity] - SEVERITY_WEIGHT[a.severity]);

  return {
    score,
    grade: score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 50 ? 'C' : score >= 25 ? 'D' : 'F',
    findingCount: findings.length,
    findings,
  };
}

module.exports = { scan, RULES };
