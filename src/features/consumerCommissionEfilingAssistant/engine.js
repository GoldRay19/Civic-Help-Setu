import {
  AUTHORITIES_MATRIX,
  BASELINE_ISSUE_ID,
  CHECKLIST_GROUPS,
  DEFAULT_REFERENCE_DATE,
  DISPUTE_CATEGORIES,
  EXPIRE_AFTER_DAYS,
  FEATURE_TITLE,
  FILING_TYPES,
  FRESHNESS_META,
  ISSUE_ID,
  JURISDICTION_PROFILES,
  PORTAL_STATUS_EXPLANATIONS,
  RULE_7_FEE_SLABS,
  SOURCE_CATALOG,
  STALE_AFTER_DAYS,
} from './catalog.js';
import {
  detectSensitiveData,
  redactSensitiveText,
  safeOfficialHttpsUrl,
  sanitizePublicRecord,
} from './privacy.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function parseIsoDate(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!ISO_DATE_RE.test(trimmed)) return null;
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}

export function daysBetweenIso(startIso, endIso) {
  const start = parseIsoDate(startIso);
  const end = parseIsoDate(endIso);
  if (!start || !end) return null;
  return Math.floor((end.getTime() - start.getTime()) / MS_PER_DAY);
}

export function addDaysIso(baseIso, days) {
  const base = parseIsoDate(baseIso);
  if (!base || !Number.isFinite(days)) return null;
  const next = new Date(base.getTime() + days * MS_PER_DAY);
  return next.toISOString().slice(0, 10);
}

export function addYearsIso(baseIso, years) {
  const base = parseIsoDate(baseIso);
  if (!base || !Number.isFinite(years)) return null;
  const targetYear = base.getUTCFullYear() + years;
  const targetMonth = base.getUTCMonth();
  const targetDay = base.getUTCDate();
  const candidate = new Date(Date.UTC(targetYear, targetMonth, targetDay));
  if (candidate.getUTCMonth() !== targetMonth) {
    // Handle Feb 29 -> Feb 28 in non-leap year.
    return new Date(Date.UTC(targetYear, targetMonth, 28)).toISOString().slice(0, 10);
  }
  return candidate.toISOString().slice(0, 10);
}

export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'unavailable',
      meta: FRESHNESS_META.unavailable,
      ageDays: null,
      safeUrl: null,
      safeReplacementUrl: null,
      warning: 'Source metadata is unavailable. Verify directly on official government portals.',
    };
  }

  const safeUrl = safeOfficialHttpsUrl(source.url);
  const safeReplacementUrl = safeOfficialHttpsUrl(source.replacementUrl);
  const ageDays = source.lastVerified ? daysBetweenIso(source.lastVerified, referenceDate) : null;
  let status = source.freshnessStatus || 'unverified';
  let warning = source.freshnessNote || null;

  if (!source.url && status === 'active') {
    status = 'unavailable';
    warning = 'No verified HTTPS URL is recorded for this source.';
  } else if (source.url && !safeUrl && status !== 'superseded' && status !== 'stale') {
    status = 'unavailable';
    warning = 'Recorded link did not pass strict HTTPS official-host verification.';
  } else if (!source.lastVerified && status === 'active') {
    status = 'unverified';
    warning = 'Last-verified date is missing. Confirm directly with the issuing authority.';
  } else if (status === 'active' && ageDays !== null) {
    if (ageDays > EXPIRE_AFTER_DAYS) {
      status = 'expired';
      warning = `Last verified ${ageDays} days ago (exceeds ${EXPIRE_AFTER_DAYS}-day limit). Re-verify before relying on this rule.`;
    } else if (ageDays > STALE_AFTER_DAYS) {
      status = 'stale';
      warning = `Last verified ${ageDays} days ago (exceeds ${STALE_AFTER_DAYS}-day review window). Confirm whether notices were updated.`;
    }
  }

  const meta = FRESHNESS_META[status] || FRESHNESS_META.unverified;
  return {
    status,
    meta,
    ageDays,
    safeUrl,
    safeReplacementUrl,
    warning,
  };
}

export function formatInr(amount) {
  if (!Number.isFinite(amount)) return 'Not specified';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function calculatePecuniaryForum(considerationPaidRaw, filingType = 'original') {
  if (filingType === 'appeal-district-to-state') {
    return {
      status: 'appellate',
      forum: 'State Commission (SCDRC)',
      basis: 'Section 41, Consumer Protection Act, 2019 (appeal from District Commission order)',
      feeInr: null,
      feeNote:
        'Appellate filing fee and 50% statutory deposit (if ordered to pay an amount) depend on the order and applicable rules. Verify on e-Jagriti and with the State Commission registry.',
      hasRuleConflict: false,
      conflictNote: null,
    };
  }
  if (filingType === 'appeal-state-to-national') {
    return {
      status: 'appellate',
      forum: 'National Commission (NCDRC)',
      basis: 'Section 51, Consumer Protection Act, 2019 (appeal from State Commission order)',
      feeInr: null,
      feeNote:
        'Statutory 50% pre-deposit applies when appealing an order directing payment. Verify current NCDRC appellate fee rules on e-Jagriti / ncdrc.nic.in.',
      hasRuleConflict: false,
      conflictNote: null,
    };
  }
  if (filingType === 'appeal-national-to-sc') {
    return {
      status: 'appellate',
      forum: 'Supreme Court of India',
      basis: 'Section 62, Consumer Protection Act, 2019 (appeal from NCDRC order)',
      feeInr: null,
      feeNote:
        'Not filed on e-Jagriti. Confirm Supreme Court filing rules and consult qualified appellate counsel.',
      hasRuleConflict: false,
      conflictNote: null,
    };
  }
  if (filingType === 'review' || filingType === 'execution' || filingType === 'defect-cure' || filingType === 'case-progress') {
    return {
      status: 'same-tier',
      forum: 'Same Commission handling the underlying complaint',
      basis:
        filingType === 'review'
          ? 'Sections 40 / 50 / 60 CPA 2019 (error apparent on face of record)'
          : filingType === 'execution'
            ? 'Sections 71 / 72 CPA 2019 (enforcement / non-compliance)'
            : 'Ongoing e-Jagriti docket — confirm exact bench and case number inside official portal',
      feeInr: null,
      feeNote:
        'Verify applicable miscellaneous/execution fee or defect-cure requirements directly in e-Jagriti or with the Commission registry.',
      hasRuleConflict: false,
      conflictNote: null,
    };
  }

  const cleaned = String(considerationPaidRaw ?? '').replace(/,/g, '').trim();
  if (!cleaned) {
    return {
      status: 'incomplete',
      forum: 'Not determined — enter actual consideration paid',
      basis: 'G.S.R. 912(E) (effective 2021-12-30) sets District ≤ ₹50L, State > ₹50L–₹2Cr, National > ₹2Cr.',
      feeInr: null,
      feeNote: 'Fee depends strictly on consideration PAID (not claimed compensation or damages).',
      hasRuleConflict: false,
      conflictNote: null,
    };
  }

  const amount = Number(cleaned);
  if (!Number.isFinite(amount) || amount < 0) {
    return {
      status: 'invalid',
      forum: 'Invalid consideration amount',
      basis: 'Enter a non-negative number in INR (actual value of goods or services paid).',
      feeInr: null,
      feeNote: null,
      hasRuleConflict: false,
      conflictNote: null,
    };
  }

  const slab =
    RULE_7_FEE_SLABS.find((entry) => amount > entry.minExclusive && amount <= entry.maxInclusive) ||
    RULE_7_FEE_SLABS[RULE_7_FEE_SLABS.length - 1];

  const hasRuleConflict = slab.rule2020Heading !== slab.rule2021Forum;
  const forumMap = {
    District: 'District Commission (DCDRC)',
    State: 'State Commission (SCDRC)',
    National: 'National Commission (NCDRC)',
  };

  return {
    status: 'computed',
    amountInr: amount,
    forumTier: slab.rule2021Forum,
    forum: forumMap[slab.rule2021Forum],
    slabLabel: slab.label,
    basis: 'Consumer Protection (Jurisdiction) Rules, 2021 — G.S.R. 912(E), effective 2021-12-30',
    feeInr: slab.feeInr,
    feeNote: `Reference Rule 7 (2020 CDRC Rules) slab ${slab.label}: ${slab.feeInr === 0 ? 'Nil (₹0)' : formatInr(slab.feeInr)}. Confirm exact payable amount in e-Jagriti before payment.`,
    hasRuleConflict,
    conflictNote: hasRuleConflict
      ? `Rule-version conflict: the 2020 CDRC Rules fee table prints "${slab.label}" under the ${slab.rule2020Heading} heading, while the 2021 Jurisdiction Rules (G.S.R. 912(E)) assign this amount to the ${slab.rule2021Forum} Commission. Always verify the live payable fee shown inside e-Jagriti or by the registry.`
      : null,
  };
}

export function checkLimitationWindow({
  filingType = 'original',
  causeOfActionDate = '',
  orderDate = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const ref = parseIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;

  if (filingType === 'case-progress' || filingType === 'defect-cure') {
    return {
      status: 'not-applicable',
      summary: 'Follow the defect-cure deadline or next hearing date shown directly on e-Jagriti / order sheet.',
      deadlineDate: null,
      daysRemaining: null,
      statutoryBasis: 'Commission registry notice / order sheet',
    };
  }

  if (filingType === 'execution') {
    return {
      status: 'verify',
      summary:
        'Execution depends on the compliance period stated in the order and whether any appellate stay exists. Confirm exact timelines with the registry or legal counsel.',
      deadlineDate: null,
      daysRemaining: null,
      statutoryBasis: 'Sections 71 & 72, Consumer Protection Act, 2019',
    };
  }

  const ruleMap = {
    original: { dateStr: causeOfActionDate, years: 2, days: null, label: '2 years from cause of action', basis: 'Section 69, CPA 2019' },
    'appeal-district-to-state': { dateStr: orderDate, years: null, days: 45, label: '45 days from date of District order', basis: 'Section 41, CPA 2019' },
    'appeal-state-to-national': { dateStr: orderDate, years: null, days: 30, label: '30 days from date of State order', basis: 'Section 51, CPA 2019' },
    'appeal-national-to-sc': { dateStr: orderDate, years: null, days: 30, label: '30 days from date of NCDRC order', basis: 'Section 62, CPA 2019' },
    review: { dateStr: orderDate, years: null, days: 30, label: '30 days from date of order', basis: 'Sections 40 / 50 / 60, CPA 2019' },
  };

  const rule = ruleMap[filingType] || ruleMap.original;
  const rawDate = String(rule.dateStr || '').trim();
  if (!rawDate) {
    return {
      status: 'incomplete',
      summary: `Optional check: enter the relevant ${filingType === 'original' ? 'cause-of-action' : 'order'} date to view the baseline statutory reference window (${rule.label}).`,
      deadlineDate: null,
      daysRemaining: null,
      statutoryBasis: rule.basis,
    };
  }

  if (!parseIsoDate(rawDate)) {
    return {
      status: 'invalid',
      summary: 'Enter a valid calendar date in YYYY-MM-DD format.',
      deadlineDate: null,
      daysRemaining: null,
      statutoryBasis: rule.basis,
    };
  }

  const daysSinceEvent = daysBetweenIso(rawDate, ref);
  if (daysSinceEvent < 0) {
    return {
      status: 'future-date',
      summary: 'Entered date is after the reference date. Double-check the date before estimating deadlines.',
      deadlineDate: null,
      daysRemaining: null,
      statutoryBasis: rule.basis,
    };
  }

  const deadlineDate = rule.years ? addYearsIso(rawDate, rule.years) : addDaysIso(rawDate, rule.days);
  const daysRemaining = daysBetweenIso(ref, deadlineDate);

  if (daysRemaining < 0) {
    return {
      status: 'overdue',
      summary: `Indicative window (${rule.label}) appears to have passed ~${Math.abs(daysRemaining)} day(s) ago (indicative end: ${deadlineDate}). Late filings require a formal condonation-of-delay application showing "sufficient cause" — only the Commission can decide admissibility.`,
      deadlineDate,
      daysRemaining,
      statutoryBasis: rule.basis,
    };
  }

  if (daysRemaining <= 15) {
    return {
      status: 'urgent',
      summary: `Indicative deadline (${deadlineDate}) is ${daysRemaining} day(s) away under ${rule.label}. Verify exact computation (including certified-copy receipt exclusions, if any) directly with the registry or counsel.`,
      deadlineDate,
      daysRemaining,
      statutoryBasis: rule.basis,
    };
  }

  return {
    status: 'within-window',
    summary: `Indicative window runs to roughly ${deadlineDate} (${daysRemaining} day(s) remaining) under ${rule.label}. This is a planning estimate, not a legal determination.`,
    deadlineDate,
    daysRemaining,
    statutoryBasis: rule.basis,
  };
}

export function resolveJurisdictionRouting({
  profileId = 'mh-state',
  localBodyContext = '',
  disputeCategoryId = 'ecommerce-goods',
  filingType = 'original',
  considerationPaidRaw = '',
  causeOfActionDate = '',
  orderDate = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const profile =
    JURISDICTION_PROFILES.find((item) => item.id === profileId) ||
    JURISDICTION_PROFILES.find((item) => item.id === 'other-unconfirmed');

  const category =
    DISPUTE_CATEGORIES.find((item) => item.id === disputeCategoryId) || DISPUTE_CATEGORIES[0];

  const filing = FILING_TYPES.find((item) => item.id === filingType) || FILING_TYPES[0];
  const pecuniary = calculatePecuniaryForum(considerationPaidRaw, filing.id);
  const limitation = checkLimitationWindow({
    filingType: filing.id,
    causeOfActionDate,
    orderDate,
    referenceDate,
  });

  const evaluatedSources = SOURCE_CATALOG.map((source) => ({
    ...source,
    evaluation: evaluateSourceFreshness(source, referenceDate),
  }));

  const relevantSourceIds = new Set(profile.sourceIds || []);
  relevantSourceIds.add('ejagriti-portal');
  relevantSourceIds.add('doca-rules');
  if (disputeCategoryId === 'ecommerce-goods') relevantSourceIds.add('nch-ingram');
  if (pecuniary.forumTier === 'National' || filing.id === 'appeal-state-to-national') {
    relevantSourceIds.add('ncdrc-portal');
  }

  const relevantSources = evaluatedSources.filter((item) => relevantSourceIds.has(item.id));
  const alerts = [];

  if (pecuniary.hasRuleConflict && pecuniary.conflictNote) {
    alerts.push({ severity: 'warning', title: 'Conflicting rule headings (2020 vs 2021)', detail: pecuniary.conflictNote });
  }
  if (category.exclusionWarning) {
    alerts.push({ severity: 'warning', title: 'Jurisdiction / exclusion check', detail: category.exclusionWarning });
  }
  if (profile.profileFreshness === 'incomplete' || profile.profileFreshness === 'unverified') {
    alerts.push({
      severity: 'info',
      title: `Local details ${profile.profileFreshness}`,
      detail: `${profile.label}: state/district hard-copy counts, bench sitting days, and local fee fallbacks are not assumed universally. Confirm on e-Jagriti and with the registry.`,
    });
  }
  if (limitation.status === 'overdue' || limitation.status === 'urgent') {
    alerts.push({
      severity: limitation.status === 'overdue' ? 'error' : 'warning',
      title: limitation.status === 'overdue' ? 'Indicative limitation window passed' : 'Indicative deadline approaching',
      detail: limitation.summary,
    });
  }
  if (filing.id === 'original' && String(localBodyContext || '').trim()) {
    const pii = detectSensitiveData(localBodyContext);
    if (pii.hasSensitiveData) {
      alerts.push({
        severity: 'warning',
        title: 'Sensitive pattern detected in locality note',
        detail: `Please keep locality general only (state/district/municipality). Detected: ${pii.labels.join(', ')}.`,
      });
    }
  }

  return {
    profile,
    category,
    filing,
    pecuniary,
    limitation,
    authorities: AUTHORITIES_MATRIX,
    relevantSources,
    allSources: evaluatedSources,
    alerts,
    safeLocalBodyContext: redactSensitiveText(localBodyContext).trim(),
    referenceDate,
  };
}

export function validateWorkflowInputs(values = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const errors = {};
  const warnings = {};

  if (!values.profileId || !JURISDICTION_PROFILES.some((p) => p.id === values.profileId)) {
    errors.profileId = 'Select a state / UT / national jurisdiction profile.';
  }
  if (!values.filingType || !FILING_TYPES.some((f) => f.id === values.filingType)) {
    errors.filingType = 'Select a filing or progress pathway.';
  }

  const rawAmount = String(values.considerationPaid ?? '').replace(/,/g, '').trim();
  if (values.filingType === 'original' && rawAmount) {
    const num = Number(rawAmount);
    if (!Number.isFinite(num) || num < 0) {
      errors.considerationPaid = 'Consideration paid must be a non-negative number in INR.';
    }
  }

  const checkDateField = (key, label) => {
    const raw = String(values[key] ?? '').trim();
    if (!raw) return;
    if (!parseIsoDate(raw)) {
      errors[key] = `${label} must be a valid date in YYYY-MM-DD format.`;
    } else if (daysBetweenIso(raw, referenceDate) < 0) {
      warnings[key] = `${label} is in the future relative to ${referenceDate}.`;
    }
  };
  checkDateField('causeOfActionDate', 'Cause-of-action date');
  checkDateField('orderDate', 'Order date');

  if (
    ['appeal-district-to-state', 'appeal-state-to-national', 'appeal-national-to-sc', 'review'].includes(
      values.filingType,
    ) &&
    !String(values.orderDate ?? '').trim()
  ) {
    warnings.orderDate = 'Add the order date (optional) to estimate the statutory appeal/review window.';
  }

  const sensitiveFields = [];
  for (const fieldKey of ['localBodyContext', 'shortLabel', 'factualSummary']) {
    const check = detectSensitiveData(values[fieldKey]);
    if (check.hasSensitiveData) {
      sensitiveFields.push({ fieldKey, labels: check.labels });
    }
  }
  if (sensitiveFields.length > 0) {
    warnings.privacy =
      'Sensitive data patterns detected (' +
      [...new Set(sensitiveFields.flatMap((item) => item.labels))].join(', ') +
      '). Values will be automatically redacted in summaries and stripped from public views.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    warnings,
    sensitiveFields,
  };
}

export function buildStageExplanation(stageCode) {
  return (
    PORTAL_STATUS_EXPLANATIONS.find((item) => item.code === stageCode) ||
    PORTAL_STATUS_EXPLANATIONS.find((item) => item.code === 'portal-mismatch')
  );
}

export function filterChecklistGroups(query = '', statusFilter = 'all', checkedMap = {}) {
  const term = String(query || '').trim().toLowerCase();
  return CHECKLIST_GROUPS.map((group) => {
    const items = group.items.filter((item) => {
      const checked = Boolean(checkedMap[item.id]);
      if (statusFilter === 'completed' && !checked) return false;
      if (statusFilter === 'pending' && checked) return false;
      if (statusFilter === 'required' && !item.required) return false;
      if (!term) return true;
      return `${group.heading} ${item.text}`.toLowerCase().includes(term);
    });
    return { ...group, items };
  }).filter((group) => group.items.length > 0);
}

export function computeChecklistProgress(checkedMap = {}) {
  const allItems = CHECKLIST_GROUPS.flatMap((group) => group.items);
  const total = allItems.length;
  const completed = allItems.filter((item) => checkedMap[item.id]).length;
  const requiredTotal = allItems.filter((item) => item.required).length;
  const requiredCompleted = allItems.filter((item) => item.required && checkedMap[item.id]).length;
  return {
    total,
    completed,
    requiredTotal,
    requiredCompleted,
    percent: total === 0 ? 0 : Math.round((completed / total) * 100),
  };
}

export function buildPublicSafePreview({ state = {}, routing, checkedMap = {} }) {
  const progress = computeChecklistProgress(checkedMap);
  const rawRecord = {
    feature: FEATURE_TITLE,
    issueRef: `#${ISSUE_ID} (enhances #${BASELINE_ISSUE_ID})`,
    jurisdictionLabel: routing?.profile?.label || 'Not selected',
    generalLocality: routing?.safeLocalBodyContext || 'Omitted',
    disputeCategory: routing?.category?.label || 'Not selected',
    filingPathway: routing?.filing?.label || 'Not selected',
    indicativeForum: routing?.pecuniary?.forum || 'Not determined',
    checklistProgress: `${progress.completed}/${progress.total} (${progress.percent}%)`,
    sourceVerifiedDate: routing?.referenceDate || DEFAULT_REFERENCE_DATE,
    // Intentionally present below only to prove sanitizePublicRecord strips forbidden fields!
    complainantName: state.shortLabel || '',
    caseReference: state.caseReference || '',
    privateNotes: state.factualSummary || '',
    evidenceNotes: state.factualSummary || '',
  };
  return sanitizePublicRecord(rawRecord);
}

export function buildPacketText({
  state = {},
  routing,
  checkedMap = {},
  mode = 'session',
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const progress = computeChecklistProgress(checkedMap);
  const safeLabel = redactSensitiveText(state.shortLabel || '').trim() || 'Not provided';
  const safeSummary = redactSensitiveText(state.factualSummary || '').trim() || 'Not provided';
  const safeLocality = redactSensitiveText(state.localBodyContext || '').trim() || 'General / omitted';
  const lines = [
    FEATURE_TITLE.toUpperCase(),
    `Issue: #${ISSUE_ID} (baseline #${BASELINE_ISSUE_ID}) | Mode: ${mode === 'public' ? 'PUBLIC-SAFE PREVIEW' : 'SESSION-ONLY PERSONAL PACKET (REDACTED)'}`,
    `Reference date: ${referenceDate}`,
    '',
    'JURISDICTION & INDICATIVE ROUTING',
    `- Profile: ${routing?.profile?.label || 'Not specified'}`,
    `- General locality: ${safeLocality}`,
    `- Dispute category: ${routing?.category?.label || 'Not specified'}`,
    `- Filing pathway: ${routing?.filing?.label || 'Not specified'}`,
    `- Indicative forum: ${routing?.pecuniary?.forum || 'Not determined'}`,
  ];

  if (routing?.pecuniary?.feeNote) {
    lines.push(`- Fee note: ${routing.pecuniary.feeNote}`);
  }
  if (routing?.pecuniary?.conflictNote) {
    lines.push(`- CONFLICT ALERT: ${routing.pecuniary.conflictNote}`);
  }
  if (routing?.limitation?.summary) {
    lines.push(`- Limitation reference: ${routing.limitation.summary}`);
  }

  if (mode !== 'public') {
    lines.push('', 'PRIVATE SESSION NOTES (REDACTED IF SENSITIVE PATTERNS DETECTED)');
    lines.push(`- Personal label: ${safeLabel}`);
    lines.push(`- Non-sensitive factual note: ${safeSummary}`);
  } else {
    lines.push('', 'PUBLIC-SAFE NOTICE');
    lines.push('- Personal labels, case/diary references, and free-text notes are excluded from public summaries.');
  }

  lines.push('', `CHECKLIST PROGRESS: ${progress.completed}/${progress.total} (${progress.percent}%)`);
  CHECKLIST_GROUPS.forEach((group) => {
    lines.push(`[${group.heading}]`);
    group.items.forEach((item) => {
      lines.push(`${checkedMap[item.id] ? '- [x]' : '- [ ]'} ${item.text}`);
    });
  });

  lines.push('', 'OFFICIAL SOURCES & FRESHNESS');
  (routing?.relevantSources || []).forEach((src) => {
    const status = src.evaluation?.status || src.freshnessStatus;
    const urlText = src.evaluation?.safeUrl || 'URL unavailable / verify on e-Jagriti';
    lines.push(
      `- [${status.toUpperCase()}] ${src.name} | Authority: ${src.issuingAuthority} | Verified: ${src.lastVerified || 'unverified'} | Rule: ${src.ruleVersion} | URL: ${urlText}`,
    );
  });

  lines.push(
    '',
    'SCOPE & DISCLAIMER',
    'Civic Help Setu is an information and navigation aid, NOT a government service, legal determination, emergency dispatch system, or guarantee of eligibility or outcome.',
    'Always verify rules, filing fees, deadlines, and bench notices directly on official government portals (e-Jagriti) or with the Commission registry.',
    'Do not enter Aadhaar, PAN, passport numbers, OTPs, passwords, UPI IDs, bank credentials, or confidential party records.',
  );

  return lines.join('\n');
}

export function buildIssueReportTemplate({
  sourceId = '',
  routing,
  reportNote = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const source = SOURCE_CATALOG.find((s) => s.id === sourceId) || null;
  const safeNote = redactSensitiveText(reportNote).trim() || '[Describe what appears incorrect, outdated, broken, or conflicting — NO personal or case details]';
  return [
    `[Data Issue] ${FEATURE_TITLE} (#${ISSUE_ID})`,
    `Reported on: ${referenceDate}`,
    `Jurisdiction profile: ${routing?.profile?.label || 'Not selected'}`,
    `Affected source: ${source ? `${source.name} (${source.id})` : 'General workflow / multiple sources'}`,
    `Current rule version shown: ${source?.ruleVersion || 'N/A'}`,
    `Last-verified date shown: ${source?.lastVerified || 'Not recorded'}`,
    `Issue observed (redacted): ${safeNote}`,
    'Official replacement URL (if known, https:// .gov.in / .nic.in only): [Paste official public URL]',
    'Privacy check: I confirm no names, phone numbers, case/diary IDs, Aadhaar, bank details, or credentials are included.',
  ].join('\n');
}
