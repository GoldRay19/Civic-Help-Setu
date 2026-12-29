import { sanitizePlainText } from '../../utils/safeContent.js';

const SENSITIVE_PATTERNS = Object.freeze([
  {
    type: 'aadhaar_number',
    label: 'Possible Aadhaar number',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED_AADHAAR]',
  },
  {
    type: 'pan_number',
    label: 'Possible PAN number',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED_PAN]',
  },
  {
    type: 'indian_mobile',
    label: 'Possible personal mobile number',
    regex: /(?:\+91[\s-]?)?\b[6-9]\d{9}\b/g,
    replacement: '[REDACTED_PHONE]',
  },
  {
    type: 'email_address',
    label: 'Possible email address',
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    replacement: '[REDACTED_EMAIL]',
  },
  {
    type: 'bank_ifsc',
    label: 'Possible IFSC code',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED_IFSC]',
  },
  {
    type: 'bank_account',
    label: 'Possible bank account number',
    regex: /\b\d{13,18}\b/g,
    replacement: '[REDACTED_ACCOUNT]',
  },
  {
    type: 'api_secret_token',
    label: 'Possible API key or bearer token',
    regex: /\b(?:sk-[A-Za-z0-9_-]{12,}|AIza[0-9A-Za-z_-]{20,}|ghp_[A-Za-z0-9]{20,}|Bearer\s+[A-Za-z0-9._-]{16,})\b/gi,
    replacement: '[REDACTED_TOKEN]',
  },
]);

export function detectSensitiveData(input) {
  const clean = sanitizePlainText(input, { max: 4000, multiline: true });
  if (!clean) return [];
  const findings = [];
  for (const rule of SENSITIVE_PATTERNS) {
    const matcher = new RegExp(rule.regex.source, rule.regex.flags);
    const matches = clean.match(matcher);
    if (matches && matches.length > 0) {
      findings.push({
        type: rule.type,
        label: rule.label,
        count: matches.length,
      });
    }
  }
  return findings;
}

export function scrubSensitiveText(input, { max = 2000, multiline = true } = {}) {
  let text = sanitizePlainText(input, { max, multiline });
  const redactions = [];
  for (const rule of SENSITIVE_PATTERNS) {
    const matcher = new RegExp(rule.regex.source, rule.regex.flags);
    let count = 0;
    text = text.replace(matcher, () => {
      count += 1;
      return rule.replacement;
    });
    if (count > 0) {
      redactions.push({ type: rule.type, label: rule.label, count });
    }
  }
  return {
    text,
    redactions,
    hadSensitiveData: redactions.length > 0,
  };
}

export function sanitizeActorAlias(input) {
  const scrubbed = scrubSensitiveText(input, { max: 40, multiline: false });
  const clean = scrubbed.text.replace(/[^A-Za-z0-9._\-\s]/g, '').trim();
  return clean || 'local-reviewer';
}

export function buildSafeExportPayload({
  schemaVersion,
  ruleVersion,
  referenceDate,
  reviewDecisions = {},
  evidenceSnapshots = [],
  correctionDrafts = [],
  checkedChecklistIds = [],
}) {
  const sanitizedDecisions = {};
  for (const [itemId, decision] of Object.entries(reviewDecisions || {})) {
    const safeId = sanitizePlainText(itemId, { max: 100, multiline: false });
    if (!safeId || !decision || typeof decision !== 'object') continue;
    sanitizedDecisions[safeId] = {
      status: sanitizePlainText(decision.status, { max: 40, multiline: false }),
      reviewerRole: sanitizePlainText(decision.reviewerRole, { max: 40, multiline: false }),
      reviewerAlias: sanitizeActorAlias(decision.reviewerAlias),
      rationale: scrubSensitiveText(decision.rationale, { max: 800 }).text,
      verifiedSourceUrl: sanitizePlainText(decision.verifiedSourceUrl || '', { max: 500, multiline: false }),
      decidedAt: sanitizePlainText(decision.decidedAt || '', { max: 40, multiline: false }),
    };
  }

  return {
    exportKind: 'civic-service-freshness-audit-local-export',
    schemaVersion,
    ruleVersion,
    referenceDate,
    liveIntegrationActive: false,
    privacyNotice:
      'Local-only audit export. Sensitive personal identifiers are scrubbed before export. Do not attach citizen identity documents.',
    reviewDecisions: sanitizedDecisions,
    evidenceSnapshots: (Array.isArray(evidenceSnapshots) ? evidenceSnapshots : []).map((snap) => ({
      id: sanitizePlainText(snap.id, { max: 80, multiline: false }),
      itemId: sanitizePlainText(snap.itemId, { max: 100, multiline: false }),
      ruleId: sanitizePlainText(snap.ruleId || '', { max: 100, multiline: false }),
      jurisdictionCode: sanitizePlainText(snap.jurisdictionCode || '', { max: 20, multiline: false }),
      sourceUrl: sanitizePlainText(snap.sourceUrl || '', { max: 500, multiline: false }),
      snapshotDate: sanitizePlainText(snap.snapshotDate || '', { max: 20, multiline: false }),
      checkOutcome: sanitizePlainText(snap.checkOutcome || 'not_checked', { max: 30, multiline: false }),
      httpStatus: Number.isFinite(Number(snap.httpStatus)) ? Number(snap.httpStatus) : null,
      checksumNote: sanitizePlainText(snap.checksumNote || '', { max: 120, multiline: false }),
      excerpt: scrubSensitiveText(snap.excerpt || '', { max: 1000 }).text,
      capturedByAlias: sanitizeActorAlias(snap.capturedByAlias),
      storageMode: 'local-browser-only',
    })),
    correctionDrafts: (Array.isArray(correctionDrafts) ? correctionDrafts : []).map((draft) => ({
      id: sanitizePlainText(draft.id, { max: 80, multiline: false }),
      jurisdictionCode: sanitizePlainText(draft.jurisdictionCode || '', { max: 20, multiline: false }),
      serviceId: sanitizePlainText(draft.serviceId || '', { max: 100, multiline: false }),
      issueType: sanitizePlainText(draft.issueType || '', { max: 40, multiline: false }),
      sourceUrl: sanitizePlainText(draft.sourceUrl || '', { max: 500, multiline: false }),
      summary: scrubSensitiveText(draft.summary || '', { max: 800 }).text,
      createdAt: sanitizePlainText(draft.createdAt || '', { max: 40, multiline: false }),
    })),
    checkedChecklistIds: (Array.isArray(checkedChecklistIds) ? checkedChecklistIds : [])
      .map((id) => sanitizePlainText(id, { max: 100, multiline: false }))
      .filter(Boolean)
      .slice(0, 200),
  };
}
