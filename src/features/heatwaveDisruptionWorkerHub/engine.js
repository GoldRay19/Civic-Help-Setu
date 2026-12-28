import {
  DOCUMENT_CHECKLISTS,
  GOVERNANCE_TIERS,
  ISSUE_CATEGORIES,
  JURISDICTION_PROFILES,
  NATIONAL_OFFICIAL_LINKS,
} from './catalog.js';
import { isValidIsoDate, validateRuleCatalog } from './schema.js';
import { safeOfficialHttpsUrl } from './privacy.js';

const MS_PER_DAY = 86400000;

/**
 * Returns today's date in IST (Asia/Kolkata) as YYYY-MM-DD.
 */
export function getTodayIstIso() {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date());
}

function toUtcMs(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Evaluates source freshness and effective display status for a catalog record.
 */
export function evaluateRecordFreshness(record, referenceDate = getTodayIstIso()) {
  const safeRef = isValidIsoDate(referenceDate) ? referenceDate : getTodayIstIso();
  const daysSinceVerified = Math.max(0, Math.round((toUtcMs(safeRef) - toUtcMs(record.lastVerified)) / MS_PER_DAY));
  const isOutdated = daysSinceVerified > record.maxAgeDays;

  let effectiveStatus = record.status;
  if (record.status === 'current' && isOutdated) {
    effectiveStatus = 'outdated';
  }

  let seasonState = 'unconfirmed';
  if (record.effectiveFrom && record.effectiveTo) {
    if (safeRef < record.effectiveFrom) seasonState = 'upcoming';
    else if (safeRef > record.effectiveTo) seasonState = 'expired';
    else seasonState = 'active';
  } else if (record.effectiveFrom) {
    seasonState = safeRef >= record.effectiveFrom ? 'active' : 'upcoming';
  }

  const requiresWarning = ['outdated', 'conflicting', 'incomplete', 'unavailable', 'superseded'].includes(effectiveStatus);

  return {
    daysSinceVerified,
    isOutdated,
    effectiveStatus,
    seasonState,
    requiresWarning,
  };
}

/**
 * Validates and enriches catalog records with freshness and tier metadata.
 */
export function parseAndEnrichCatalog(rows, referenceDate = getTodayIstIso()) {
  const validRows = validateRuleCatalog(rows);
  return validRows.map((record) => ({
    ...record,
    freshness: evaluateRecordFreshness(record, referenceDate),
    tierMeta: GOVERNANCE_TIERS[record.tier],
    categoryMeta: ISSUE_CATEGORIES[record.category],
  }));
}

/**
 * Filters enriched records by state, tier, category, data origin, freshness status, and text query.
 */
export function filterRuleRecords(records, filters = {}) {
  const {
    stateCode = '',
    tier = '',
    category = '',
    dataOrigin = '',
    status = '',
    search = '',
  } = filters;

  const q = String(search || '').trim().toLowerCase();

  return records.filter((rec) => {
    if (stateCode) {
      if (stateCode === 'IN') {
        if (rec.stateCode !== 'IN') return false;
      } else if (rec.stateCode !== stateCode && rec.stateCode !== 'IN') {
        return false;
      }
    }
    if (tier && rec.tier !== tier) return false;
    if (category && rec.category !== category) return false;
    if (dataOrigin && rec.dataOrigin !== dataOrigin) return false;
    if (status && rec.freshness.effectiveStatus !== status) return false;

    if (q) {
      const haystack = [
        rec.id,
        rec.authority,
        rec.state,
        rec.district,
        rec.localBody,
        rec.ruleVersion,
        rec.title.en,
        rec.title.hi,
        rec.summary.en,
        rec.summary.hi,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

/**
 * Resolves a state jurisdiction profile with an explicit unlisted-state fallback.
 */
export function resolveJurisdictionProfile(stateCode) {
  const code = String(stateCode || '').trim().toUpperCase();
  const match = JURISDICTION_PROFILES.find((p) => p.stateCode === code);
  if (match) {
    return {
      ...match,
      isFallback: false,
    };
  }

  return {
    stateCode: code || 'OTHER',
    stateName: code ? `State/UT (${code}) — Unlisted` : 'Other / Unlisted State or UT',
    lastVerified: '2026-12-26',
    isFallback: true,
    tierSummary: {
      central: 'NDMA, IMD, NCDC, MoLE SAMADHAN, e-Shram GMS, and CPGRAMS apply nationwide.',
      state: 'No state-specific heat order link is indexed yet. Check your State Labour Department via the CLC directory.',
      district: 'Confirm active heat-wave timing/rest orders with your District Magistrate / DDMA control room.',
      local_body: 'Contact your local Municipal Corporation, Nagar Palika, or Gram Panchayat office for ward water and shade points.',
    },
    links: NATIONAL_OFFICIAL_LINKS.slice(0, 5).map((l) => ({
      label: l.label.en,
      authority: l.authority,
      tier: l.tier,
      url: l.url,
      lastVerified: l.lastVerified,
    })),
    escalationNote: {
      en: 'Local Ward/Panchayat Office → District DDMA / District Labour Officer → State Labour Dept (via CLC directory) → MoLE SAMADHAN / CPGRAMS.',
      hi: 'स्थानीय वार्ड/पंचायत कार्यालय → जिला DDMA / जिला श्रम अधिकारी → राज्य श्रम विभाग (CLC निर्देशिका से) → MoLE SAMADHAN / CPGRAMS।',
    },
  };
}

/**
 * Computes the jurisdiction-aware guided decision output for a resident or worker.
 */
export function buildGuidedRecommendation(answers = {}, enrichedRecords = []) {
  const {
    emergency = 'no',
    role = 'resident',
    category = 'water_supply',
    stateCode = 'DL',
    localBodyType = 'municipal_corporation',
    retaliationRisk = 'no',
  } = answers;

  const isEmergency = emergency === 'yes';
  const catMeta = ISSUE_CATEGORIES[category] || ISSUE_CATEGORIES.water_supply;
  const profile = resolveJurisdictionProfile(stateCode);

  let primaryTier = catMeta.defaultTier;
  if (category === 'wage_shift_dispute' && retaliationRisk === 'yes') {
    primaryTier = 'central';
  } else if (localBodyType === 'gram_panchayat' && primaryTier === 'local_body') {
    primaryTier = 'district';
  }

  const applicableTiers = ['local_body', 'district', 'state', 'central'].map((tierKey) => ({
    ...GOVERNANCE_TIERS[tierKey],
    isPrimary: tierKey === primaryTier,
    responsibility: profile.tierSummary[tierKey],
  }));

  const isWorkerIssue =
    role === 'outdoor_worker' ||
    category === 'outdoor_work_safety' ||
    category === 'wage_shift_dispute';

  const escalationLadder = [
    {
      level: 1,
      tier: localBodyType === 'gram_panchayat' ? 'local_body' : 'local_body',
      label: {
        en: localBodyType === 'gram_panchayat'
          ? 'Gram Panchayat / Block Office or Site Supervisor'
          : 'Ward Office / Municipal Utility Desk / Site Supervisor',
        hi: localBodyType === 'gram_panchayat'
          ? 'ग्राम पंचायत / ब्लॉक कार्यालय या साइट पर्यवेक्षक'
          : 'वार्ड कार्यालय / नगर उपयोगिता डेस्क / साइट पर्यवेक्षक',
      },
      safeUrl: profile.links.find((l) => l.tier === 'local_body')?.url || null,
    },
    {
      level: 2,
      tier: 'district',
      label: {
        en: isWorkerIssue
          ? 'District Labour Officer / District Magistrate (DDMA)'
          : 'District Disaster Management Authority (DDMA) / Collectorate',
        hi: isWorkerIssue
          ? 'जिला श्रम अधिकारी / जिला मजिस्ट्रेट (DDMA)'
          : 'जिला आपदा प्रबंधन प्राधिकरण (DDMA) / कलेक्ट्रेट',
      },
      safeUrl: profile.links.find((l) => l.tier === 'district')?.url || 'https://clc.gov.in/state-labour-departments/',
    },
    {
      level: 3,
      tier: 'state',
      label: {
        en: isWorkerIssue
          ? 'State Labour Department / BOCW Welfare Board'
          : 'State Disaster Management / Utility Board',
        hi: isWorkerIssue
          ? 'राज्य श्रम विभाग / BOCW कल्याण बोर्ड'
          : 'राज्य आपदा प्रबंधन / उपयोगिता बोर्ड',
      },
      safeUrl: profile.links.find((l) => l.tier === 'state')?.url || 'https://clc.gov.in/state-labour-departments/',
    },
    {
      level: 4,
      tier: 'central',
      label: {
        en: isWorkerIssue
          ? 'MoLE SAMADHAN / e-Shram GMS / CPGRAMS'
          : 'CPGRAMS Public Grievance Portal (DARPG)',
        hi: isWorkerIssue
          ? 'MoLE SAMADHAN / ई-श्रम GMS / CPGRAMS'
          : 'CPGRAMS लोक शिकायत पोर्टल (DARPG)',
      },
      safeUrl: isWorkerIssue ? 'https://apps.labour.gov.in/state-samadhan/' : 'https://pgportal.gov.in/',
    },
  ].map((step) => ({
    ...step,
    safeUrl: step.safeUrl ? safeOfficialHttpsUrl(step.safeUrl) || null : null,
  }));

  const relevantRecords = enrichedRecords.filter((rec) => {
    const stateMatch = rec.stateCode === profile.stateCode || rec.stateCode === 'IN';
    const catMatch = rec.category === category || rec.category === 'outdoor_work_safety' && isWorkerIssue;
    return stateMatch && catMatch;
  });

  const warnings = [];
  if (isEmergency) {
    warnings.push({
      code: 'emergency',
      en: 'Possible medical emergency: call 108 (ambulance) or 112 (emergency) immediately. Civic Help Setu is NOT an emergency dispatch system.',
      hi: 'संभावित चिकित्सा आपातकाल: तुरंत 108 (एम्बुलेंस) या 112 पर कॉल करें। Civic Help Setu आपातकालीन डिस्पैच प्रणाली नहीं है।',
    });
  }
  if (profile.isFallback) {
    warnings.push({
      code: 'unlisted_state',
      en: 'No state-specific rules are indexed for this state/UT yet. Showing verified national fallback links — confirm local orders with your DM/DDMA or Labour Officer.',
      hi: 'इस राज्य/केंद्र शासित प्रदेश हेतु राज्य-विशिष्ट नियम अभी दर्ज नहीं हैं। राष्ट्रीय वैकल्पिक लिंक दिखाए जा रहे हैं।',
    });
  }
  if (retaliationRisk === 'yes') {
    warnings.push({
      code: 'retaliation_privacy',
      en: 'Retaliation concern noted: avoid naming coworkers or sharing your exact phone/address in public notes. Consider central/state labour helplines (SAMADHAN / e-Shram GMS / CLC directory) for safer formal routing.',
      hi: 'प्रतिशोध चिंता दर्ज: सार्वजनिक नोट में सहकर्मियों के नाम, फ़ोन या घर का पता न लिखें। सुरक्षित मार्ग के लिए SAMADHAN / ई-श्रम GMS / CLC निर्देशिका देखें।',
    });
  }
  if (relevantRecords.some((r) => r.freshness.effectiveStatus === 'conflicting')) {
    warnings.push({
      code: 'conflicting_data',
      en: 'One or more matching official records have conflicting dates/clauses. Confirm directly with the issuing authority before relying on specific windows.',
      hi: 'एक या अधिक संबंधित आधिकारिक रिकॉर्ड में तिथियों/नियमों का विरोधाभास है। कृपया जारीकर्ता प्राधिकरण से पुष्टि करें।',
    });
  }
  if (relevantRecords.some((r) => r.freshness.effectiveStatus === 'outdated')) {
    warnings.push({
      code: 'outdated_data',
      en: 'One or more matching records are past their freshness review window (outdated/stale). Verify live status on the official link.',
      hi: 'एक या अधिक संबंधित रिकॉर्ड समीक्षा अवधि से पुराने हो चुके हैं। आधिकारिक लिंक पर नवीनतम स्थिति जाँचें।',
    });
  }
  if (relevantRecords.some((r) => r.freshness.effectiveStatus === 'unavailable')) {
    warnings.push({
      code: 'unavailable_data',
      en: 'Some ward/district data is currently unavailable. Use the fallback district directory or national SACHET/IMD portals.',
      hi: 'कुछ वार्ड/जिला डेटा वर्तमान में अनुपलब्ध है। वैकल्पिक जिला निर्देशिका या SACHET/IMD देखें।',
    });
  }

  return {
    isEmergency,
    role,
    category,
    categoryMeta: catMeta,
    localBodyType,
    retaliationRisk,
    primaryTier,
    applicableTiers,
    profile,
    escalationLadder,
    documentItems: DOCUMENT_CHECKLISTS[category] || DOCUMENT_CHECKLISTS.water_supply,
    relevantRecords,
    warnings,
    ruleVersionsSeen: [...new Set(relevantRecords.map((r) => r.ruleVersion))],
  };
}

/**
 * Computes summary counts across the enriched catalog.
 */
export function summarizeCatalogMetrics(records = []) {
  return records.reduce(
    (acc, rec) => {
      acc.total += 1;
      if (rec.dataOrigin === 'official_reference') acc.official += 1;
      else acc.demo += 1;

      const s = rec.freshness.effectiveStatus;
      if (s === 'current') acc.current += 1;
      else if (s === 'outdated') acc.outdated += 1;
      else if (s === 'conflicting') acc.conflicting += 1;
      else if (s === 'incomplete') acc.incomplete += 1;
      else if (s === 'unavailable') acc.unavailable += 1;
      else if (s === 'superseded') acc.superseded += 1;
      return acc;
    },
    {
      total: 0,
      official: 0,
      demo: 0,
      current: 0,
      outdated: 0,
      conflicting: 0,
      incomplete: 0,
      unavailable: 0,
      superseded: 0,
    },
  );
}

/**
 * Produces a privacy-minimized plain-text summary suitable for copying or printing.
 * Never includes unmasked reference codes or raw PII.
 */
export function buildPrintableSummary({
  recommendation,
  checkedDocIds = [],
  savedNotes = [],
  referenceDate = getTodayIstIso(),
  lang = 'en',
}) {
  const checkedSet = new Set(checkedDocIds);
  const lines = [
    'Civic Help Setu — Heatwave Service Disruption & Worker Protection Summary',
    `Generated (IST date): ${referenceDate}`,
    'Notice: Information & navigation aid only. Not a government service, legal determination, emergency dispatch, or guarantee of outcome.',
    '',
    `Geography: ${recommendation.profile.stateName}${recommendation.profile.isFallback ? ' (Fallback: national links)' : ''}`,
    `Issue category: ${recommendation.categoryMeta[lang] || recommendation.categoryMeta.en}`,
    `Primary tier: ${GOVERNANCE_TIERS[recommendation.primaryTier]?.[lang] || recommendation.primaryTier}`,
    `Rule versions referenced: ${recommendation.ruleVersionsSeen.length ? recommendation.ruleVersionsSeen.join(', ') : 'None indexed yet'}`,
    '',
    'Escalation ladder:',
    ...recommendation.escalationLadder.map(
      (s) => `  ${s.level}. ${s.label[lang] || s.label.en}${s.safeUrl ? ` — ${s.safeUrl}` : ''}`,
    ),
    '',
    'Document preparation checklist:',
    ...recommendation.documentItems.map(
      (d) => `  [${checkedSet.has(d.id) ? 'x' : ' '}] ${d[lang] || d.en}`,
    ),
  ];

  if (savedNotes.length > 0) {
    lines.push('', 'Saved local notes (redacted & masked):');
    savedNotes.slice(0, 5).forEach((n) => {
      lines.push(`  - Ref: ${n.maskedReference || 'None'} | ${n.note || '(no note)'}`);
    });
  }

  return lines.join('\n');
}
