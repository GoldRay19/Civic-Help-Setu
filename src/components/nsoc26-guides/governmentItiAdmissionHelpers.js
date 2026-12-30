const DAY_MS = 24 * 60 * 60 * 1000;
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const KNOWN_STATE_COUNCIL_DOMAINS = new Set(['scvtup.in', 'www.scvtup.in', 'scvtwb.in', 'www.scvtwb.in']);

export const DEFAULT_MAX_NOTICE_AGE_DAYS = 90;
export const STORAGE_KEY = 'government-iti-admission-counselling:state:v1';

/**
 * Parse a strict YYYY-MM-DD date string into UTC epoch milliseconds.
 * Rejects impossible calendar dates such as 2026-02-30.
 */
export function parseIsoDate(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  const match = ISO_DATE_RE.exec(trimmed);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = Date.UTC(year, month - 1, day);
  const check = new Date(utc);
  if (
    check.getUTCFullYear() !== year
    || check.getUTCMonth() !== month - 1
    || check.getUTCDate() !== day
  ) {
    return null;
  }
  return utc;
}

export function getIsoYear(isoDate) {
  const utc = parseIsoDate(isoDate);
  if (utc === null) return null;
  return new Date(utc).getUTCFullYear();
}

export function daysBetween(startIso, endIso) {
  const start = parseIsoDate(startIso);
  const end = parseIsoDate(endIso);
  if (start === null || end === null) return null;
  return Math.round((end - start) / DAY_MS);
}

/**
 * Validate an external official URL: HTTPS only, non-empty dotted hostname,
 * no embedded credentials, no control chars or whitespace.
 */
export function isValidHttpsUrl(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    if (!parsed.hostname || !parsed.hostname.includes('.')) return false;
    return true;
  } catch {
    return false;
  }
}

export function getDomainTrustInfo(url) {
  if (!isValidHttpsUrl(url)) {
    return { tier: 'invalid', label: 'Invalid or unsafe URL withheld', isGov: false };
  }
  const hostname = new URL(url.trim()).hostname.toLowerCase();
  if (hostname.endsWith('.gov.in') || hostname.endsWith('.nic.in')) {
    return { tier: 'gov', label: 'Official .gov.in / .nic.in domain', isGov: true };
  }
  if (KNOWN_STATE_COUNCIL_DOMAINS.has(hostname)) {
    return { tier: 'state-council', label: 'Known state council domain — confirm link', isGov: false };
  }
  return { tier: 'external-verify', label: 'Non-.gov.in HTTPS — verify via official department', isGov: false };
}

/**
 * Strict freshness guard preventing outdated, expired, superseded, unverified,
 * future-dated, or unsafe-URL admission notices from ever appearing current.
 */
export function evaluateNoticeFreshness(notice, asOfDate, maxAgeDays = DEFAULT_MAX_NOTICE_AGE_DAYS) {
  if (!notice || typeof notice !== 'object') {
    return { status: 'unavailable', label: 'Unavailable', canTreatAsCurrent: false, ageDays: null, reason: 'Notice details are missing.' };
  }

  if (notice.status === 'superseded') {
    return {
      status: 'superseded',
      label: 'Superseded — do not rely',
      canTreatAsCurrent: false,
      ageDays: daysBetween(notice.lastVerified, asOfDate),
      reason: 'Replaced by a newer corrigendum or official notice.',
    };
  }

  if (notice.status === 'unavailable') {
    return {
      status: 'unavailable',
      label: 'Unavailable — check official portal',
      canTreatAsCurrent: false,
      ageDays: null,
      reason: 'No verified live notice is bundled for this item.',
    };
  }

  if (!notice.sourceUrl || !isValidHttpsUrl(notice.sourceUrl)) {
    return {
      status: 'invalid-url',
      label: 'Source URL missing or unsafe',
      canTreatAsCurrent: false,
      ageDays: null,
      reason: 'A valid HTTPS official source URL without embedded credentials is required.',
    };
  }

  const verifiedUtc = parseIsoDate(notice.lastVerified);
  const asOfUtc = parseIsoDate(asOfDate);
  if (verifiedUtc === null || asOfUtc === null) {
    return {
      status: 'unverified',
      label: 'Unverified date',
      canTreatAsCurrent: false,
      ageDays: null,
      reason: 'Last-verified date is missing or invalid.',
    };
  }

  if (verifiedUtc > asOfUtc) {
    return {
      status: 'invalid-date',
      label: 'Future verification date rejected',
      canTreatAsCurrent: false,
      ageDays: null,
      reason: 'Verification date cannot be in the future.',
    };
  }

  const ageDays = Math.round((asOfUtc - verifiedUtc) / DAY_MS);

  if (notice.deadlineDate) {
    const deadlineUtc = parseIsoDate(notice.deadlineDate);
    if (deadlineUtc === null) {
      return {
        status: 'invalid-date',
        label: 'Invalid deadline date',
        canTreatAsCurrent: false,
        ageDays,
        reason: 'The recorded deadline date is not a valid YYYY-MM-DD date.',
      };
    }
    if (deadlineUtc < asOfUtc) {
      return {
        status: 'expired',
        label: 'Deadline passed — archived',
        canTreatAsCurrent: false,
        ageDays,
        reason: `Notice deadline (${notice.deadlineDate}) passed before ${asOfDate}.`,
      };
    }
  }

  const asOfYear = getIsoYear(asOfDate);
  if (
    notice.noticeType === 'admission'
    && Number.isInteger(notice.cycleYear)
    && asOfYear !== null
    && notice.cycleYear < asOfYear
  ) {
    return {
      status: 'expired',
      label: `Previous cycle (${notice.cycleYear}) — outdated`,
      canTreatAsCurrent: false,
      ageDays,
      reason: `This notice belongs to the ${notice.cycleYear} admission cycle, not ${asOfYear}.`,
    };
  }

  if (notice.status === 'unverified') {
    return {
      status: 'unverified',
      label: 'Unverified — confirm before relying',
      canTreatAsCurrent: false,
      ageDays,
      reason: 'This notice has not been marked verified.',
    };
  }

  if (ageDays > maxAgeDays) {
    return {
      status: 'outdated',
      label: `Outdated (${ageDays} days since check)`,
      canTreatAsCurrent: false,
      ageDays,
      reason: `Last verified ${ageDays} days ago, exceeding the ${maxAgeDays}-day freshness limit.`,
    };
  }

  return {
    status: 'current',
    label: `Verified (${ageDays} day${ageDays === 1 ? '' : 's'} ago)`,
    canTreatAsCurrent: true,
    ageDays,
    reason: 'Valid HTTPS source verified within the freshness window with no expired deadline or cycle.',
  };
}

/**
 * Partition notices into strictly current vs quarantined (expired, outdated,
 * superseded, unverified, unavailable, or invalid). Guarantees no outdated
 * admission notice can appear in currentNotices.
 */
export function partitionNoticesForDisplay(notices, asOfDate, maxAgeDays = DEFAULT_MAX_NOTICE_AGE_DAYS) {
  const list = Array.isArray(notices) ? notices : [];
  const currentNotices = [];
  const quarantinedNotices = [];

  for (const notice of list) {
    const assessment = evaluateNoticeFreshness(notice, asOfDate, maxAgeDays);
    const enriched = { ...notice, assessment };
    if (assessment.canTreatAsCurrent) {
      currentNotices.push(enriched);
    } else {
      quarantinedNotices.push(enriched);
    }
  }

  const hiddenOutdatedCount = quarantinedNotices.filter((item) => (
    item.assessment.status === 'outdated'
    || item.assessment.status === 'expired'
    || item.assessment.status === 'superseded'
  )).length;

  return { currentNotices, quarantinedNotices, hiddenOutdatedCount };
}

export function evaluateDeadlineStatus(deadlineDate, asOfDate) {
  if (!deadlineDate || !String(deadlineDate).trim()) {
    return {
      status: 'unavailable',
      label: 'Not published / unavailable — confirm on official State/UT portal',
      daysRemaining: null,
    };
  }
  const days = daysBetween(asOfDate, deadlineDate);
  if (days === null) {
    return {
      status: 'unverified',
      label: 'Invalid or unverified date format',
      daysRemaining: null,
    };
  }
  if (days < 0) {
    return {
      status: 'passed',
      label: `Closed ${Math.abs(days)} day${Math.abs(days) === 1 ? '' : 's'} ago (${deadlineDate})`,
      daysRemaining: days,
    };
  }
  if (days === 0) {
    return { status: 'urgent', label: `Due today (${deadlineDate}) — confirm cut-off time on official portal`, daysRemaining: 0 };
  }
  if (days <= 7) {
    return { status: 'urgent', label: `${days} day${days === 1 ? '' : 's'} remaining (${deadlineDate}) — verify exact cut-off time`, daysRemaining: days };
  }
  return { status: 'upcoming', label: `${days} days remaining (${deadlineDate}) — verify updates on portal`, daysRemaining: days };
}

/**
 * Scan free-text notes for accidental sensitive personal data before export or storage.
 */
export function detectSensitiveData(text) {
  const input = String(text ?? '');
  if (!input.trim()) return [];

  const findings = [];
  if (/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(input)) {
    findings.push('possible 12-digit ID/Aadhaar number');
  }
  if (/\b[A-Z]{5}\d{4}[A-Z]\b/.test(input)) {
    findings.push('possible PAN number');
  }
  if (/(?:\+91[\s-]?)?\b[6-9]\d{9}\b/.test(input)) {
    findings.push('possible mobile phone number');
  }
  if (/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(input)) {
    findings.push('possible email address');
  }
  if (/\b(?:otp|password|passcode|pin|cvv|ifsc|account\s*(?:no|number|#)|bank\s*account|roll\s*(?:no|number)|application\s*(?:no|number|id))\s*[:=-]\s*[A-Z0-9]{4,}\b/i.test(input)) {
    findings.push('possible credential, bank, or application identifier');
  }
  if (/\b(?:otp|password|passcode)\s+[A-Z0-9]{4,}\b/i.test(input)) {
    findings.push('possible OTP or password value');
  }
  return findings;
}

export function validateStateSourceConfig(config, asOfDate) {
  const errors = [];
  const stateName = String(config?.stateName || '').trim();
  const authority = String(config?.authority || '').trim();
  const portalUrl = String(config?.portalUrl || '').trim();
  const lastVerified = String(config?.lastVerified || '').trim();
  const deadlineDate = String(config?.deadlineDate || '').trim();
  const cycleLabel = String(config?.cycleLabel || '').trim();
  const contactNote = String(config?.contactNote || '').trim();

  if (!stateName) errors.push('Select or enter a State / UT name.');
  if (!authority) errors.push('Enter the responsible State/UT directorate or council name.');
  if (!isValidHttpsUrl(portalUrl)) {
    errors.push('Enter a valid HTTPS official portal URL without embedded credentials.');
  }
  if (!lastVerified) {
    errors.push('Enter the last-verified date (YYYY-MM-DD).');
  } else {
    const parsed = parseIsoDate(lastVerified);
    const asOfUtc = parseIsoDate(asOfDate);
    if (parsed === null) {
      errors.push('Last-verified date must be a valid YYYY-MM-DD date.');
    } else if (asOfUtc !== null && parsed > asOfUtc) {
      errors.push('Last-verified date cannot be in the future.');
    }
  }

  if (deadlineDate && parseIsoDate(deadlineDate) === null) {
    errors.push('Deadline date must be a valid YYYY-MM-DD date or left blank.');
  }

  const noteFindings = detectSensitiveData([authority, cycleLabel, contactNote].join(' '));
  if (noteFindings.length > 0) {
    errors.push(`Remove sensitive personal information before saving (${noteFindings.join(', ')}).`);
  }

  return { valid: errors.length === 0, errors };
}

export function validateNoticeEntry(entry, asOfDate) {
  const errors = [];
  const title = String(entry?.title || '').trim();
  const authority = String(entry?.authority || '').trim();
  const sourceUrl = String(entry?.sourceUrl || '').trim();
  const lastVerified = String(entry?.lastVerified || '').trim();
  const deadlineDate = String(entry?.deadlineDate || '').trim();
  const cycleYearRaw = String(entry?.cycleYear ?? '').trim();

  if (!title) errors.push('Enter the notice title.');
  if (!authority) errors.push('Enter the issuing authority.');
  if (!isValidHttpsUrl(sourceUrl)) {
    errors.push('Enter a valid HTTPS official source URL without embedded credentials.');
  }
  if (!lastVerified || parseIsoDate(lastVerified) === null) {
    errors.push('Enter a valid last-verified date (YYYY-MM-DD).');
  } else {
    const verifiedUtc = parseIsoDate(lastVerified);
    const asOfUtc = parseIsoDate(asOfDate);
    if (asOfUtc !== null && verifiedUtc > asOfUtc) {
      errors.push('Verification date cannot be in the future.');
    }
  }
  if (deadlineDate && parseIsoDate(deadlineDate) === null) {
    errors.push('Deadline date must be a valid YYYY-MM-DD date or left blank.');
  }
  if (cycleYearRaw && !/^\d{4}$/.test(cycleYearRaw)) {
    errors.push('Admission cycle year must be a 4-digit year (e.g. 2026) or left blank.');
  }

  const sensitiveFindings = detectSensitiveData([title, authority, entry?.summary || ''].join(' '));
  if (sensitiveFindings.length > 0) {
    errors.push(`Remove sensitive personal information (${sensitiveFindings.join(', ')}).`);
  }

  return { valid: errors.length === 0, errors };
}

export function validateInstituteContact(entry, asOfDate) {
  const errors = [];
  const instituteName = String(entry?.instituteName || '').trim();
  const district = String(entry?.district || '').trim();
  const officialUrl = String(entry?.officialUrl || '').trim();
  const lastVerified = String(entry?.lastVerified || '').trim();
  const officeHoursNote = String(entry?.officeHoursNote || '').trim();

  if (!instituteName) errors.push('Enter the official institute name.');
  if (!district) errors.push('Enter the district or city.');
  if (!isValidHttpsUrl(officialUrl)) {
    errors.push('Enter a valid HTTPS official institute or directory URL.');
  }
  if (!lastVerified || parseIsoDate(lastVerified) === null) {
    errors.push('Enter a valid last-verified date (YYYY-MM-DD).');
  } else {
    const verifiedUtc = parseIsoDate(lastVerified);
    const asOfUtc = parseIsoDate(asOfDate);
    if (asOfUtc !== null && verifiedUtc > asOfUtc) {
      errors.push('Verification date cannot be in the future.');
    }
  }

  const sensitiveFindings = detectSensitiveData([instituteName, officeHoursNote].join(' '));
  if (sensitiveFindings.length > 0) {
    errors.push(`Do not save personal phone numbers, emails, or identifiers (${sensitiveFindings.join(', ')}).`);
  }

  return { valid: errors.length === 0, errors };
}

export function filterTrades(trades, filters = {}) {
  const list = Array.isArray(trades) ? trades : [];
  const query = String(filters.query || '').trim().toLowerCase();
  const type = filters.type || 'all';
  const education = filters.education || 'all';
  const duration = filters.duration || 'all';

  return list.filter((trade) => {
    if (type !== 'all' && trade.type !== type) return false;
    if (duration !== 'all' && String(trade.durationYears) !== String(duration)) return false;
    if (education !== 'all') {
      if (education === '8th' && trade.educationKey !== '8th') return false;
      if (education === '10th' && !['8th', '10th'].includes(trade.educationKey)) return false;
      // 10th-science-math qualifies for all listed CTS trades
    }
    if (query) {
      const haystack = [
        trade.name,
        trade.sector,
        trade.type,
        trade.skillsFocus,
        trade.workContexts,
        trade.minEducation,
      ].join(' ').toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

export function resolveStateConfig(stateName, preloadedConfigs = [], customConfigs = {}) {
  if (stateName && customConfigs && customConfigs[stateName]) {
    return {
      ...customConfigs[stateName],
      isCustom: true,
      isPreVerified: false,
    };
  }
  const found = (preloadedConfigs || []).find((item) => item.stateName === stateName);
  if (found) {
    return { ...found, isCustom: false, isPreVerified: true };
  }
  return {
    stateName: stateName || 'Not selected',
    authority: 'Confirm from official State/UT Skill Development / Training Directorate',
    portalUrl: '',
    lastVerified: '',
    status: 'unavailable',
    admissionMode: 'Unavailable — verify on official State/UT portal',
    cycleLabel: 'Not pre-configured for this State/UT',
    deadlines: [],
    contactNote: 'This State/UT portal is not pre-verified in this guide. Use dgt.gov.in or india.gov.in to find it, then configure it below.',
    isCustom: false,
    isPreVerified: false,
  };
}

export function loadSavedState(storage, key = STORAGE_KEY) {
  const empty = {
    selectedState: 'Maharashtra',
    checkedStages: [],
    checkedDocs: [],
    savedTradeIds: [],
    customStateConfigs: {},
    customNotices: [],
    savedContacts: [],
    personalNote: '',
  };
  if (!storage) return { data: empty, warning: '' };

  try {
    const raw = storage.getItem(key);
    if (!raw) return { data: empty, warning: '' };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { data: empty, warning: 'Saved guide data was unreadable and has been reset for this session.' };
    }
    return {
      data: {
        selectedState: typeof parsed.selectedState === 'string' ? parsed.selectedState : 'Maharashtra',
        checkedStages: Array.isArray(parsed.checkedStages) ? parsed.checkedStages : [],
        checkedDocs: Array.isArray(parsed.checkedDocs) ? parsed.checkedDocs : [],
        savedTradeIds: Array.isArray(parsed.savedTradeIds) ? parsed.savedTradeIds.slice(0, 3) : [],
        customStateConfigs: parsed.customStateConfigs && typeof parsed.customStateConfigs === 'object' && !Array.isArray(parsed.customStateConfigs)
          ? parsed.customStateConfigs
          : {},
        customNotices: Array.isArray(parsed.customNotices) ? parsed.customNotices : [],
        savedContacts: Array.isArray(parsed.savedContacts) ? parsed.savedContacts : [],
        personalNote: typeof parsed.personalNote === 'string' ? parsed.personalNote : '',
      },
      warning: '',
    };
  } catch {
    return { data: empty, warning: 'Browser storage could not be read. Progress stays in this tab only.' };
  }
}

export function saveState(storage, state, key = STORAGE_KEY) {
  if (!storage) return { ok: false, error: 'Browser storage is unavailable. Export your preparation note before closing.' };
  try {
    storage.setItem(key, JSON.stringify(state));
    return { ok: true, error: '' };
  } catch {
    return { ok: false, error: 'Browser storage is unavailable or full. Export your preparation note before closing.' };
  }
}

export function buildPreparationSummary({
  guideTitle,
  selectedState,
  stateConfig,
  stages,
  checkedStages,
  documents,
  checkedDocs,
  trades,
  savedTradeIds,
  currentNotices,
  quarantinedCount,
  savedContacts,
  personalNote,
  asOfDate,
}) {
  const checkedStageSet = new Set(checkedStages || []);
  const checkedDocSet = new Set(checkedDocs || []);
  const tradeNames = (trades || [])
    .filter((trade) => (savedTradeIds || []).includes(trade.id))
    .map((trade) => `${trade.name} (${trade.durationYears} yr, ${trade.type})`);
  const stageDone = (stages || []).filter((stage) => checkedStageSet.has(stage.id)).length;
  const docDone = (documents || []).filter((doc) => checkedDocSet.has(doc.id)).length;

  return [
    guideTitle,
    '='.repeat(guideTitle.length),
    `Prepared as of: ${asOfDate}`,
    `Selected State/UT: ${selectedState || 'Not selected'}`,
    `Authority: ${stateConfig?.authority || 'Confirm on official portal'}`,
    `Portal URL: ${stateConfig?.portalUrl || 'Not configured — check dgt.gov.in / india.gov.in'}`,
    `Portal last verified: ${stateConfig?.lastVerified || 'Unverified'}`,
    '',
    `Admission stages completed: ${stageDone}/${(stages || []).length}`,
    `Documents prepared: ${docDone}/${(documents || []).length}`,
    `Shortlisted trades (${tradeNames.length}): ${tradeNames.length ? tradeNames.join('; ') : 'None yet'}`,
    `Current verified notices shown: ${(currentNotices || []).length}`,
    `Outdated / unavailable / superseded notices quarantined: ${quarantinedCount}`,
    '',
    'Saved verified institute contacts:',
    ...(savedContacts?.length
      ? savedContacts.map((c) => `- ${c.instituteName} (${c.district}) | ${c.officialUrl} | Verified: ${c.lastVerified}`)
      : ['- None saved yet.']),
    '',
    'Personal reminder notes (review before sharing):',
    personalNote?.trim() ? personalNote.trim() : 'None.',
    '',
    'DISCLAIMER: Personal preparation note only. This guide is not an official government portal, does not submit applications, and makes no guarantee of eligibility, fees, dates, or seat allotment.',
  ].join('\n');
}
