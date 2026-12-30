/**
 * @file engine.js
 * @description Pure, deterministic domain logic for Issue #7858:
 * - Official source & shop snapshot freshness evaluation (fresh / aging / stale / missing / unavailable / incomplete)
 * - District-aware shop & supply office resolution without fabricating missing data
 * - Evidence checklist readiness computation
 * - Privacy guardrails (PII detection & auto-redaction + safe HTTPS URL validation)
 * - Complaint draft validation, generation, and escalation stage resolution
 */

import {
  BOARD_FIELD_LABELS,
  ESCALATION_STAGES,
  EVIDENCE_CHECKLIST,
  ISSUE_CATEGORIES,
  NAVIGATOR_META,
  OFFICIAL_SOURCES,
  RURAL_SHOP_SNAPSHOTS,
  STATE_PROFILES,
} from './data.js';

const MS_PER_DAY = 86400000;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const AADHAAR_RE = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;
const PAN_RE = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;
const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_RE = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const OTP_PIN_RE = /\b(?:otp|pin|passcode|password|cvv)\s*[:#=-]?\s*\S{3,16}\b/gi;
const LABELED_RATION_CARD_RE =
  /\b(?:ration\s*card(?:\s*no\.?|\s*number)?|rc\s*no\.?|card\s*no\.?)\s*[:#-]?\s*[A-Z0-9/-]{6,22}\b/gi;
const RAW_RATION_CARD_RE = /\b(?=[A-Z0-9]{10,16}\b)(?=.*\d{6})[A-Z]{0,4}\d{6,16}\b/gi;

function stripControlChars(value) {
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    out += code <= 31 || code === 127 ? ' ' : value[i];
  }
  return out;
}

export function sanitizePlainText(value, maxLength = 300) {
  if (typeof value !== 'string') return '';
  return stripControlChars(value).replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

export function isSafeHttpsUrl(value) {
  if (typeof value !== 'string') return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function isValidIsoDate(dateString) {
  if (typeof dateString !== 'string' || !ISO_DATE_RE.test(dateString)) return false;
  const parsed = Date.parse(`${dateString}T00:00:00Z`);
  if (!Number.isFinite(parsed)) return false;
  return new Date(parsed).toISOString().slice(0, 10) === dateString;
}

function resolveNowMs(now) {
  if (typeof now === 'number' && Number.isFinite(now)) return now;
  if (typeof now === 'string' && isValidIsoDate(now)) return Date.parse(`${now}T00:00:00Z`);
  return Date.parse(`${NAVIGATOR_META.catalogReviewedAt}T00:00:00Z`);
}

export function classifyFreshness(
  lastVerified,
  {
    now = NAVIGATOR_META.catalogReviewedAt,
    agingDays = NAVIGATOR_META.agingThresholdDays,
    staleDays = NAVIGATOR_META.staleThresholdDays,
    qualityOverride = null,
    disclosureStatus = null,
  } = {},
) {
  if (qualityOverride === 'unavailable' || disclosureStatus === 'unavailable') {
    return {
      status: 'unavailable',
      label: 'Unavailable',
      ageDays: null,
      needsRecheck: true,
      explanation:
        'Official disclosure snapshot is currently unavailable here. Check the official portal directly; do not assume zero stock.',
    };
  }

  if (qualityOverride === 'incomplete') {
    return {
      status: 'incomplete',
      label: 'Incomplete Metadata',
      ageDays: null,
      needsRecheck: true,
      explanation:
        'Some verification metadata (such as effective date or commodity split) is missing. Confirm details directly with the department.',
    };
  }

  if (!lastVerified || disclosureStatus === 'missing') {
    return {
      status: 'missing',
      label: 'Missing Data',
      ageDays: null,
      needsRecheck: true,
      explanation:
        'No verified date or stock disclosure snapshot is recorded. Never treat missing data as proof of empty stock or compliance.',
    };
  }

  if (!isValidIsoDate(lastVerified)) {
    return {
      status: 'invalid',
      label: 'Unverified Date',
      ageDays: null,
      needsRecheck: true,
      explanation:
        'The verification date format is invalid and cannot be trusted. Re-check the official source directly.',
    };
  }

  const verifiedMs = Date.parse(`${lastVerified}T00:00:00Z`);
  const nowMs = resolveNowMs(now);

  if (verifiedMs > nowMs) {
    return {
      status: 'invalid',
      label: 'Unverified Date',
      ageDays: null,
      needsRecheck: true,
      explanation:
        'Verification date appears in the future relative to the review date. Treat this record as unverified.',
    };
  }

  const ageDays = Math.floor((nowMs - verifiedMs) / MS_PER_DAY);

  if (ageDays > staleDays) {
    return {
      status: 'stale',
      label: `Stale (${ageDays}d old)`,
      ageDays,
      needsRecheck: true,
      explanation: `Last verified ${ageDays} days ago (threshold: ${staleDays} days). Treat as outdated and confirm on the official state portal.`,
    };
  }

  if (ageDays > agingDays) {
    return {
      status: 'aging',
      label: `Aging (${ageDays}d old)`,
      ageDays,
      needsRecheck: true,
      explanation: `Last verified ${ageDays} days ago (>${agingDays} days). Recheck monthly allocation notices before escalating.`,
    };
  }

  return {
    status: 'fresh',
    label: ageDays === 0 ? 'Recently Verified (Today)' : `Verified (${ageDays}d ago)`,
    ageDays,
    needsRecheck: false,
    explanation: `Last verified ${lastVerified}. Still confirm live stock on the official state portal because snapshots are not live feeds.`,
  };
}

export function getStatesList() {
  return Object.values(STATE_PROFILES).sort((a, b) => a.name.localeCompare(b.name));
}

export function getDistrictsForState(stateCode, shops = RURAL_SHOP_SNAPSHOTS) {
  if (!stateCode) return [];
  const unique = new Set(
    shops.filter((shop) => shop.stateCode === stateCode && shop.district).map((shop) => shop.district),
  );
  return [...unique].sort((a, b) => a.localeCompare(b));
}

export function filterShopSnapshots(
  shops = RURAL_SHOP_SNAPSHOTS,
  { stateCode = '', district = '', searchQuery = '' } = {},
) {
  const query = sanitizePlainText(searchQuery, 120).toLowerCase();
  return shops.filter((shop) => {
    if (stateCode && shop.stateCode !== stateCode) return false;
    if (district && shop.district !== district) return false;
    if (query) {
      const haystack = [
        shop.shopLabel,
        shop.fpsCode,
        shop.district,
        shop.block,
        shop.areaType,
        shop.stateCode,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    }
    return true;
  });
}

export function summarizeBoardDisclosure(shop) {
  if (!shop || !shop.boardFields || typeof shop.boardFields !== 'object') {
    return {
      status: shop?.disclosureStatus === 'unavailable' ? 'unavailable' : 'missing',
      presentCount: 0,
      missingCount: BOARD_FIELD_LABELS.length,
      unknownCount: 0,
      total: BOARD_FIELD_LABELS.length,
      items: BOARD_FIELD_LABELS.map(({ key, label }) => ({ key, label, state: 'missing' })),
    };
  }

  let presentCount = 0;
  let missingCount = 0;
  let unknownCount = 0;

  const items = BOARD_FIELD_LABELS.map(({ key, label }) => {
    const val = shop.boardFields[key];
    if (val === true) {
      presentCount += 1;
      return { key, label, state: 'displayed' };
    }
    if (val === false) {
      missingCount += 1;
      return { key, label, state: 'not_displayed' };
    }
    unknownCount += 1;
    return { key, label, state: 'unknown' };
  });

  let status = 'complete';
  if (missingCount > 0 || unknownCount > 0) status = 'partial';
  return {
    status,
    presentCount,
    missingCount,
    unknownCount,
    total: BOARD_FIELD_LABELS.length,
    items,
  };
}

export function resolveJurisdictionContext(
  { stateCode = '', district = '', shopId = '', customDistrict = '' } = {},
  {
    shops = RURAL_SHOP_SNAPSHOTS,
    states = STATE_PROFILES,
    sources = OFFICIAL_SOURCES,
    now = NAVIGATOR_META.catalogReviewedAt,
  } = {},
) {
  const profile = stateCode && states[stateCode] ? states[stateCode] : null;
  const matchedShop = shopId ? shops.find((s) => s.id === shopId) || null : null;
  const activeState = profile || (matchedShop ? states[matchedShop.stateCode] || null : null);
  const safeCustomDistrict = sanitizePlainText(customDistrict, 80);

  const applicableSources = sources
    .filter((source) => {
      if (source.stateCode === 'CENTRAL') return true;
      if (!activeState) return false;
      return source.stateCode === activeState.code;
    })
    .map((source) => ({
      ...source,
      freshness: classifyFreshness(source.lastVerified, {
        now,
        qualityOverride: source.qualityOverride,
      }),
    }));

  if (!activeState) {
    return {
      hasState: false,
      jurisdictionLabel: 'All India — select a state or UT',
      profile: null,
      shop: null,
      shopFreshness: null,
      boardSummary: null,
      hasUnlistedDistrict: Boolean(safeCustomDistrict),
      offices: {
        block: 'Block / Circle Supply Office (confirm exact title on your state portal)',
        subDivision: 'Sub-Divisional Officer / SDM (confirm locally)',
        district: 'District Supply Officer / DGRO under NFSA Section 15 (verify at Collectorate)',
        stateCommission: 'State Food Commission under NFSA Section 16',
        officeVerified: false,
        addressNote: 'Not listed — never assume an address or phone number.',
      },
      sources: applicableSources,
    };
  }

  const effectiveDistrict =
    matchedShop?.district || sanitizePlainText(district, 80) || safeCustomDistrict || '';
  const hasSnapshotForDistrict = Boolean(matchedShop);
  const shopFreshness = matchedShop
    ? classifyFreshness(matchedShop.lastVerified, {
        now,
        disclosureStatus: matchedShop.disclosureStatus,
      })
    : null;

  const jurisdictionLabel = effectiveDistrict
    ? `${activeState.name} · ${effectiveDistrict}${matchedShop?.block ? ` · ${matchedShop.block}` : ''}`
    : activeState.name;

  const officeRecord = matchedShop?.responsibleSupplyOffice || null;

  return {
    hasState: true,
    jurisdictionLabel,
    profile: activeState,
    shop: matchedShop,
    shopFreshness,
    boardSummary: matchedShop ? summarizeBoardDisclosure(matchedShop) : null,
    hasUnlistedDistrict: Boolean(effectiveDistrict && !hasSnapshotForDistrict),
    offices: {
      block:
        officeRecord?.blockOffice ||
        `${activeState.officeTitles.block} (local office not listed — verify on official portal)`,
      subDivision: activeState.officeTitles.subDivision,
      district:
        officeRecord?.districtOffice ||
        `${activeState.officeTitles.district}`,
      stateCommission: activeState.officeTitles.stateCommission,
      officeVerified: Boolean(officeRecord?.officeVerified),
      addressNote:
        officeRecord?.officeAddress ||
        'Local office address and direct phone are not stored here — verify on the official state portal.',
      phoneNote:
        officeRecord?.officePhone ||
        `No unverified local phone listed. Helpline reference: ${activeState.helpline}.`,
    },
    sources: applicableSources,
  };
}

export function filterOfficialSources(
  sources = OFFICIAL_SOURCES,
  { filterMode = 'all', stateCode = '', now = NAVIGATOR_META.catalogReviewedAt } = {},
) {
  const enriched = sources.map((source) => ({
    ...source,
    freshness: classifyFreshness(source.lastVerified, {
      now,
      qualityOverride: source.qualityOverride,
    }),
  }));

  if (filterMode === 'central') {
    return enriched.filter((s) => s.stateCode === 'CENTRAL');
  }
  if (filterMode === 'state') {
    return stateCode
      ? enriched.filter((s) => s.stateCode === stateCode)
      : enriched.filter((s) => s.stateCode !== 'CENTRAL');
  }
  if (filterMode === 'attention') {
    return enriched.filter((s) => s.freshness.needsRecheck);
  }
  return enriched;
}

export function filterChecklist(items = EVIDENCE_CHECKLIST, query = '') {
  const term = sanitizePlainText(query, 100).toLowerCase();
  if (!term) return items;
  return items.filter(
    (entry) =>
      entry.item.toLowerCase().includes(term) ||
      entry.group.toLowerCase().includes(term) ||
      entry.why.toLowerCase().includes(term),
  );
}

export function evaluateEvidenceReadiness(checkedMap = {}, items = EVIDENCE_CHECKLIST) {
  const total = items.length;
  const requiredItems = items.filter((i) => i.required);
  const completedCount = items.filter((i) => Boolean(checkedMap[i.id])).length;
  const requiredCompleted = requiredItems.filter((i) => Boolean(checkedMap[i.id])).length;
  const requiredTotal = requiredItems.length;
  const missingRequired = requiredItems.filter((i) => !checkedMap[i.id]);

  return {
    total,
    completedCount,
    percent: total > 0 ? Math.round((completedCount / total) * 100) : 0,
    requiredCompleted,
    requiredTotal,
    readyForDraft: requiredCompleted === requiredTotal,
    missingRequired,
  };
}

export function detectSensitiveData(value) {
  if (typeof value !== 'string' || !value.trim()) return [];
  const findings = [];
  if (/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(value)) findings.push('Aadhaar-like 12-digit number');
  if (/(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/.test(value)) findings.push('phone number');
  if (/\b[A-Z]{5}\d{4}[A-Z]\b/i.test(value)) findings.push('PAN-like identifier');
  if (/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(value)) findings.push('email address');
  if (/\b(?:otp|pin|passcode|password|cvv)\s*[:#=-]?\s*\S{3,16}\b/i.test(value)) {
    findings.push('OTP/PIN/password');
  }
  if (
    /\b(?:ration\s*card(?:\s*no\.?|\s*number)?|rc\s*no\.?|card\s*no\.?)\s*[:#-]?\s*[A-Z0-9/-]{6,22}\b/i.test(
      value,
    ) ||
    /\b(?=[A-Z0-9]{10,16}\b)(?=.*\d{6})[A-Z]{0,4}\d{6,16}\b/i.test(value)
  ) {
    findings.push('ration card number');
  }
  return findings;
}

export function redactSensitiveText(input, maxLength = 500) {
  if (typeof input !== 'string') return { sanitized: '', redactions: [] };
  const redactions = [];
  let output = input;

  const apply = (regex, token, label) => {
    output = output.replace(regex, () => {
      redactions.push(label);
      return token;
    });
  };

  apply(AADHAAR_RE, '[REDACTED-AADHAAR]', 'aadhaar');
  apply(LABELED_RATION_CARD_RE, '[REDACTED-RATION-CARD]', 'ration_card');
  apply(PAN_RE, '[REDACTED-PAN]', 'pan');
  apply(EMAIL_RE, '[REDACTED-EMAIL]', 'email');
  apply(PHONE_RE, '[REDACTED-PHONE]', 'phone');
  apply(OTP_PIN_RE, '[REDACTED-CREDENTIAL]', 'credential');
  apply(RAW_RATION_CARD_RE, '[REDACTED-RATION-CARD]', 'ration_card');

  return {
    sanitized: sanitizePlainText(output, maxLength),
    redactions: [...new Set(redactions)],
  };
}

export function resolveEscalationLadder(context, issueCategoryId = '') {
  const category = ISSUE_CATEGORIES.find((c) => c.id === issueCategoryId) || null;
  const recommendedId = category ? category.recommendedStageId : 'block_office';

  return ESCALATION_STAGES.map((stage) => {
    const resolvedOffice = stage.authorityKey
      ? context?.offices?.[stage.authorityKey] || 'Verify official office title for your jurisdiction'
      : 'Local Fair Price Shop & Village / FPS Vigilance Committee';
    return {
      ...stage,
      resolvedOffice,
      isRecommendedStart: stage.id === recommendedId,
    };
  });
}

export function validateComplaintInput(
  input = {},
  { now = NAVIGATOR_META.catalogReviewedAt } = {},
) {
  const errors = {};
  const stateCode = sanitizePlainText(input.stateCode, 10).toUpperCase();
  const district = sanitizePlainText(input.district, 80);
  const blockOrVillage = sanitizePlainText(input.blockOrVillage, 80);
  const fpsCode = sanitizePlainText(input.fpsCode, 40).toUpperCase();
  const visitDate = sanitizePlainText(input.visitDate, 10);
  const issueCategory = sanitizePlainText(input.issueCategory, 60);
  const boardObserved = sanitizePlainText(input.boardObserved, 40);
  const summary = typeof input.summary === 'string' ? input.summary : '';

  if (!stateCode || !STATE_PROFILES[stateCode]) {
    errors.stateCode = 'Select a state or union territory so the complaint cites the right supply office.';
  }

  if (!district || district.length < 2) {
    errors.district = 'Enter or select your district name (at least 2 characters).';
  } else if (detectSensitiveData(district).length > 0) {
    errors.district = 'Remove personal numbers or contact details from the district field.';
  }

  if (blockOrVillage && detectSensitiveData(blockOrVillage).length > 0) {
    errors.blockOrVillage = 'Remove phone numbers, IDs, or emails from the block/village field.';
  }

  if (fpsCode) {
    const fpsSensitive = detectSensitiveData(fpsCode);
    if (fpsSensitive.length > 0) {
      errors.fpsCode = `Do not enter ${fpsSensitive.join(', ')} in the FPS code field. Use only the public shop code or leave blank.`;
    } else if (!/^[A-Z0-9/_-]{3,32}$/.test(fpsCode)) {
      errors.fpsCode = 'Public FPS code may contain only letters, digits, slashes, underscores, or hyphens.';
    }
  }

  if (!visitDate || !isValidIsoDate(visitDate)) {
    errors.visitDate = 'Enter a valid visit date (YYYY-MM-DD).';
  } else {
    const visitMs = Date.parse(`${visitDate}T00:00:00Z`);
    if (visitMs > resolveNowMs(now)) {
      errors.visitDate = 'Visit date cannot be in the future.';
    }
  }

  if (!ISSUE_CATEGORIES.some((c) => c.id === issueCategory)) {
    errors.issueCategory = 'Select the issue you observed at the ration shop.';
  }

  const allowedBoardStates = ['displayed_updated', 'displayed_stale', 'missing_or_blank', 'portal_unavailable', 'not_checked'];
  if (!allowedBoardStates.includes(boardObserved)) {
    errors.boardObserved = 'Select what you observed on the stock disclosure board or portal.';
  }

  if (summary.length > 500) {
    errors.summary = 'Keep the factual note under 500 characters.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

const BOARD_OBSERVATION_TEXT = {
  displayed_updated: 'Stock disclosure board displayed with a recent date (verify against portal).',
  displayed_stale: 'Stock disclosure board appeared outdated / not updated for the current cycle.',
  missing_or_blank: 'Mandatory stock / entitlement display board was missing, blank, or unreadable.',
  portal_unavailable: 'Official online stock disclosure portal was unavailable or failed to load.',
  not_checked: 'Stock disclosure board/portal status was not checked during this visit.',
};

export function buildComplaintDraft(
  input = {},
  context,
  { checkedEvidence = {}, escalationStageId = '', now = NAVIGATOR_META.catalogReviewedAt } = {},
) {
  const validation = validateComplaintInput(input, { now });
  if (!validation.valid) {
    return { valid: false, errors: validation.errors, draftText: '', redactions: [] };
  }

  const stateProfile = STATE_PROFILES[input.stateCode.toUpperCase()];
  const district = sanitizePlainText(input.district, 80);
  const blockOrVillage = sanitizePlainText(input.blockOrVillage, 80);
  const fpsCode = sanitizePlainText(input.fpsCode, 40).toUpperCase();
  const issue = ISSUE_CATEGORIES.find((c) => c.id === input.issueCategory);
  const targetStageId = escalationStageId || issue.recommendedStageId;
  const ladder = resolveEscalationLadder(context, input.issueCategory);
  const targetStage = ladder.find((s) => s.id === targetStageId) || ladder[1];

  const redacted = redactSensitiveText(input.summary || '', 500);
  const checkedItems = EVIDENCE_CHECKLIST.filter((entry) => Boolean(checkedEvidence[entry.id]));

  const warnings = [];
  if (context?.shopFreshness?.status === 'stale') {
    warnings.push(
      `Directory warning: referenced shop snapshot was last verified ${context.shop.lastVerified} (stale). Confirm current records on ${stateProfile.stockPortalUrl} before sending.`,
    );
  } else if (context?.shopFreshness?.status === 'missing' || context?.shopFreshness?.status === 'unavailable') {
    warnings.push(
      `Directory warning: shop disclosure snapshot is ${context.shopFreshness.status}. Do not assert stock-out solely from missing directory data.`,
    );
  } else if (context?.hasUnlistedDistrict) {
    warnings.push(
      `Jurisdiction note: ${district} is not pre-loaded in this local directory. Verify the exact local office address and designated DGRO on ${stateProfile.stockPortalUrl}.`,
    );
  }

  const lines = [
    'DRAFT COMPLAINT FOR REVIEW (NOT SUBMITTED AUTOMATICALLY)',
    '----------------------------------------------------------------',
    `To: ${targetStage.resolvedOffice}`,
    `Jurisdiction: ${stateProfile.name} | District: ${district}${blockOrVillage ? ` | Block/Village: ${blockOrVillage}` : ''}`,
    `Statutory Basis: ${targetStage.statutoryRef}`,
    `Date of Visit: ${input.visitDate}`,
    `Fair Price Shop Code (public): ${fpsCode || 'Not recorded (add public FPS code if known)'}`,
    `Issue Category: ${issue.label}`,
    `Stock Disclosure Observation: ${BOARD_OBSERVATION_TEXT[input.boardObserved]}`,
    '',
    'Factual Summary:',
    redacted.sanitized || 'Entitlement / stock disclosure issue observed on the date above. Please inspect the stock register and advise next steps.',
    '',
    `Official Source Checked: ${stateProfile.stockPortalUrl}`,
    `National PDS Helpline: ${NAVIGATOR_META.nationalHelpline} (ONORC: ${NAVIGATOR_META.onorcHelpline})`,
    '',
    'Evidence Prepared by Complainant:',
    ...(checkedItems.length > 0
      ? checkedItems.map((entry) => `- [x] ${entry.item}`)
      : ['- [ ] Attach visit notes, board status observation, and redacted receipt copies if available.']),
    '',
    'Request:',
    'Please inspect the shop stock disclosure and distribution record for the cited period, provide a written acknowledgement/reference number, and inform me of the next step under applicable NFSA / State rules.',
    '',
    ...(warnings.length > 0 ? ['Verification Reminders:', ...warnings.map((w) => `- ${w}`), ''] : []),
    'Privacy Notice:',
    'No Aadhaar number, full ration card number, OTP, PIN, password, or bank credential is included in this draft. Share identity/card details only directly with the competent authority if officially required.',
    'Disclaimer: Civic Help Setu does not guarantee complaint acceptance, outcomes, or response timelines.',
  ];

  return {
    valid: true,
    errors: {},
    redactions: redacted.redactions,
    targetStage,
    draftText: lines.join('\n'),
  };
}
