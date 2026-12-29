/**
 * @file engine.js
 * @description Pure, deterministic, testable routing, freshness-auditing,
 * checklist scoring, safe export, and administrator draft validation logic
 * for Issue #7291.
 */

import {
  DOCUMENT_CHECKLIST,
  ELIGIBILITY_RULES,
  EMERGENCY_HELPLINES,
  GUIDE_META,
  LOCAL_AVAILABILITY_LIMITS,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
} from './catalog.js';
import {
  detectSensitiveContent,
  redactSensitiveText,
  safeOfficialHref,
  stripDisallowedKeys,
  validateOfficialGovUrl,
} from './privacy.js';
import {
  DATA_STATUSES,
  DEFAULT_REFERENCE_DATE,
  STALE_AFTER_DAYS,
  daysBetweenIsoDates,
  isValidIsoDate,
  validateIntakeSelection,
  validateSourceRecordShape,
} from './schema.js';

const SOURCE_MAP = new Map(OFFICIAL_SOURCES.map((source) => [source.id, source]));

/**
 * Evaluates effective freshness status for a source record relative to referenceDate.
 * Automatically promotes `verified` records older than STALE_AFTER_DAYS to `stale`.
 * @param {object} source
 * @param {string} [referenceDate]
 * @returns {{ effectiveStatus: string, ageDays: number | null, isStale: boolean, urlCheck: object, reasons: string[] }}
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const reasons = [];
  if (!source || typeof source !== 'object') {
    return {
      effectiveStatus: 'missing',
      ageDays: null,
      isStale: false,
      urlCheck: { valid: false, status: 'unavailable', url: '', host: '' },
      reasons: ['Source record is missing.'],
    };
  }

  const baseStatus = DATA_STATUSES.includes(source.dataStatus) ? source.dataStatus : 'missing';
  const urlCheck = validateOfficialGovUrl(source.url);
  const ageDays = isValidIsoDate(source.lastVerifiedDate)
    ? daysBetweenIsoDates(source.lastVerifiedDate, referenceDate)
    : null;

  let effectiveStatus = baseStatus;
  let isStale = false;

  if (baseStatus === 'verified') {
    if (!urlCheck.valid) {
      effectiveStatus = 'unavailable';
      reasons.push(`Official URL check failed (${urlCheck.status}).`);
    } else if (ageDays === null) {
      effectiveStatus = 'missing';
      reasons.push('Missing or invalid lastVerifiedDate.');
    } else if (ageDays < 0) {
      effectiveStatus = 'conflicting';
      reasons.push('lastVerifiedDate is in the future relative to the reference date.');
    } else if (ageDays > STALE_AFTER_DAYS) {
      effectiveStatus = 'stale';
      isStale = true;
      reasons.push(`Last verified ${ageDays} days ago (exceeds ${STALE_AFTER_DAYS}-day threshold).`);
    }
  } else if (baseStatus === 'stale') {
    isStale = true;
    reasons.push('Source explicitly marked stale pending re-verification.');
  } else if (baseStatus === 'conflicting') {
    reasons.push('Conflicting official disclosures noted — confirm directly via 181 or the official portal.');
  } else if (baseStatus === 'expired') {
    reasons.push('Legacy guidance expired or superseded by Mission Shakti.');
  } else if (baseStatus === 'unavailable') {
    reasons.push('Official portal link is unverified or unavailable in this release.');
  } else if (baseStatus === 'missing') {
    reasons.push('No verified public feed or record exists for this item.');
  }

  return {
    effectiveStatus,
    ageDays,
    isStale,
    urlCheck,
    reasons,
  };
}

/**
 * Computes freshness health summary across all catalog sources.
 * @param {readonly object[]} [sources]
 * @param {string} [referenceDate]
 */
export function auditSources(sources = OFFICIAL_SOURCES, referenceDate = DEFAULT_REFERENCE_DATE) {
  const counts = {
    total: 0,
    verified: 0,
    stale: 0,
    conflicting: 0,
    expired: 0,
    unavailable: 0,
    missing: 0,
    illustrativeEdgeCases: 0,
  };

  const evaluated = (Array.isArray(sources) ? sources : []).map((source) => {
    const audit = evaluateSourceFreshness(source, referenceDate);
    counts.total += 1;
    if (Object.hasOwn(counts, audit.effectiveStatus)) {
      counts[audit.effectiveStatus] += 1;
    } else {
      counts.missing += 1;
    }
    if (source.dataKind === 'illustrative_edge_case') {
      counts.illustrativeEdgeCases += 1;
    }
    return {
      ...source,
      safeUrl: safeOfficialHref(source.url),
      audit,
    };
  });

  return { counts, evaluated, referenceDate };
}

/**
 * Filters audited sources by search text, effective status, and jurisdiction.
 * @param {readonly object[]} auditedSources
 * @param {{ query?: string, status?: string, jurisdiction?: string }} [filters]
 */
export function filterSources(auditedSources, { query = '', status = 'all', jurisdiction = 'all' } = {}) {
  if (!Array.isArray(auditedSources)) return [];
  const normalizedQuery = String(query || '').trim().toLowerCase();
  const normalizedJurisdiction = String(jurisdiction || 'all').trim().toLowerCase();

  return auditedSources.filter((src) => {
    const effective = src.audit?.effectiveStatus || src.dataStatus;
    if (status !== 'all' && effective !== status) return false;
    if (normalizedJurisdiction !== 'all' && String(src.jurisdiction || '').toLowerCase() !== normalizedJurisdiction) {
      return false;
    }
    if (!normalizedQuery) return true;
    const haystack = [
      src.title,
      src.authority,
      src.jurisdiction,
      src.ruleVersion,
      src.coverageNote,
      src.limitationNote,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });
}

/**
 * Looks up a source by ID with freshness evaluation attached.
 * @param {string} sourceId
 * @param {string} [referenceDate]
 */
export function getSourceWithAudit(sourceId, referenceDate = DEFAULT_REFERENCE_DATE) {
  const source = SOURCE_MAP.get(sourceId);
  if (!source) {
    return {
      id: sourceId || 'unknown',
      title: 'Missing source reference',
      authority: 'Not verified',
      jurisdiction: 'Unknown',
      ruleVersion: 'N/A',
      lastVerifiedDate: '',
      safeUrl: '',
      dataStatus: 'missing',
      audit: {
        effectiveStatus: 'missing',
        ageDays: null,
        isStale: false,
        urlCheck: { valid: false, status: 'unavailable', url: '', host: '' },
        reasons: ['Referenced source ID was not found in the catalog.'],
      },
    };
  }
  return {
    ...source,
    safeUrl: safeOfficialHref(source.url),
    audit: evaluateSourceFreshness(source, referenceDate),
  };
}

/**
 * Core jurisdiction-aware routing engine for citizen intake selections.
 * Pure function with zero network calls or narrative storage.
 * @param {object} intake
 * @param {string} [referenceDate]
 */
export function routeSupportPathways(intake, referenceDate = DEFAULT_REFERENCE_DATE) {
  const stateIds = STATE_PROFILES.map((s) => s.id);
  const validation = validateIntakeSelection(intake, stateIds);
  if (!validation.valid) {
    return {
      ok: false,
      errors: validation.errors,
      profile: null,
      helplines: [],
      followUpSteps: [],
      eligibilityRules: [],
      warnings: [],
      availabilityLimits: [],
    };
  }

  const profile = STATE_PROFILES.find((s) => s.id === intake.stateId) || STATE_PROFILES[STATE_PROFILES.length - 1];
  const needs = new Set(intake.supportNeeds);
  const warnings = [];

  if (intake.urgency === 'immediate_danger') {
    warnings.push({
      severity: 'critical',
      code: 'IMMEDIATE_DANGER',
      textEn: 'Call 112 (Emergency) or 181 (Women Helpline) immediately, or move to a safe public place, hospital, or police station. Do not delay safety to gather paperwork.',
      textHi: 'तुरंत 112 (आपातकालीन) या 181 (महिला हेल्पलाइन) पर कॉल करें, या किसी सुरक्षित सार्वजनिक स्थान, अस्पताल या पुलिस स्टेशन जाएं। कागज़ात के लिए सुरक्षा में देरी न करें।',
    });
  }

  if (intake.callerContext === 'minor_or_with_children') {
    warnings.push({
      severity: 'high',
      code: 'MINOR_SAFEGUARD',
      textEn: 'Because a minor (under 18) may be involved, call 1098 (Child Helpline) alongside 181/112 so Child Welfare Committee (CWC) protections can be activated. Note: statutory mandatory reporting rules apply to crimes against children.',
      textHi: 'यदि नाबालिग (18 वर्ष से कम) शामिल है, तो 181/112 के साथ 1098 (चाइल्ड हेल्पलाइन) पर संपर्क करें ताकि बाल कल्याण समिति (CWC) सुरक्षा लागू हो सके। बच्चों के विरुद्ध अपराधों में अनिवार्य रिपोर्टिंग कानून लागू होते हैं।',
    });
  }

  if (intake.areaType === 'rural_or_block') {
    warnings.push({
      severity: 'info',
      code: 'RURAL_TRANSIT_LIMIT',
      textEn: 'Local availability limit: travel from rural/block areas to a district HQ Sakhi OSC can take longer. Ask 181/112 about nearest police help desk or hospital coordination.',
      textHi: 'स्थानीय उपलब्धता सीमा: ग्रामीण/ब्लॉक क्षेत्रों से जिला मुख्यालय सखी OSC तक यात्रा में अधिक समय लग सकता है। 181/112 से निकटतम सहायता डेस्क के बारे में पूछें।',
    });
  }

  if (intake.evidenceRisk === 'shared_device_risk') {
    warnings.push({
      severity: 'high',
      code: 'SHARED_DEVICE',
      textEn: 'Shared-device risk selected: keep this tool in Session-Only mode (do not save locally), use incognito mode, and use Quick Exit when done.',
      textHi: 'साझा उपकरण जोखिम चयनित: इस टूल को केवल सत्र मोड में रखें (स्थानीय सेव न करें), इनकॉग्निटो मोड उपयोग करें, और अंत में क्विक एग्ज़िट दबाएं।',
    });
  }

  const stateSources = profile.sourceIds.map((id) => getSourceWithAudit(id, referenceDate));
  for (const src of stateSources) {
    if (src.audit.effectiveStatus !== 'verified') {
      warnings.push({
        severity: 'warning',
        code: `SOURCE_${src.audit.effectiveStatus.toUpperCase()}`,
        textEn: `${src.title} is marked [${src.audit.effectiveStatus.toUpperCase()}]: ${src.limitationNote || src.audit.reasons[0] || 'Confirm directly via 181.'}`,
        textHi: `${src.title} की स्थिति [${src.audit.effectiveStatus.toUpperCase()}] है: कृपया 181 या आधिकारिक पोर्टल से पुष्टि करें।`,
      });
    }
  }

  const helplineIds = new Set(['helpline-112', 'helpline-181']);
  if (intake.callerContext === 'minor_or_with_children') helplineIds.add('helpline-1098');
  if (needs.has('legal_aid') || needs.has('protection_order')) helplineIds.add('helpline-15100');
  if (needs.has('cyber_harassment')) helplineIds.add('helpline-1930');

  const helplines = EMERGENCY_HELPLINES.filter((h) => helplineIds.has(h.id)).map((h) => ({
    ...h,
    source: getSourceWithAudit(h.sourceId, referenceDate),
  }));

  const followUpSteps = [];
  let order = 1;

  if (intake.urgency === 'immediate_danger' || needs.has('police_safety')) {
    followUpSteps.push({
      id: 'step-immediate-rescue',
      order: order++,
      titleEn: 'Immediate Safety & Emergency Dispatch',
      titleHi: 'तत्काल सुरक्षा एवं आपातकालीन बचाव',
      actionEn: 'Call 112 for immediate police/ambulance dispatch or 181 for crisis rescue coordination. Ask for a Zero FIR receipt if reporting a cognizable offence outside your home jurisdiction.',
      actionHi: 'तत्काल पुलिस/एम्बुलेंस हेतु 112 या संकट सहायता हेतु 181 पर कॉल करें। अन्य क्षेत्र में होने पर ज़ीरो FIR रसीद मांगें।',
      authority: 'ERSS 112 / Local Police / Women Helpline 181',
      feeNote: 'Free emergency service.',
      liveStatusNote: 'Response time depends on local dispatch; no live status integrated here.',
      source: getSourceWithAudit('src-erss-112', referenceDate),
    });
  }

  if (needs.has('one_stop_centre')) {
    followUpSteps.push({
      id: 'step-osc-intake',
      order: order++,
      titleEn: 'Connect with District Sakhi One Stop Centre (OSC)',
      titleHi: 'जिला सखी वन स्टॉप सेंटर (OSC) से जुड़ें',
      actionEn: 'Call 181 to verify the nearest Sakhi OSC address and current desk readiness before travelling. Request integrated assistance: counselling, police facilitation, legal orientation, medical aid, or video-conferencing.',
      actionHi: 'यात्रा से पहले 181 पर कॉल कर निकटतम सखी OSC का पता और डेस्क स्थिति जांचें। एकीकृत सहायता (परामर्श, पुलिस, कानूनी, चिकित्सा) का अनुरोध करें।',
      authority: profile.nodalDepartment,
      feeNote: 'Free under Mission Shakti (Sambal).',
      liveStatusNote: 'Live centre queue/staffing is NOT available in Civic Help Setu.',
      source: getSourceWithAudit('src-mission-shakti', referenceDate),
    });
  }

  if (needs.has('medical_aid')) {
    followUpSteps.push({
      id: 'step-medical-care',
      order: order++,
      titleEn: 'Medical Care & Medico-Legal Documentation',
      titleHi: 'चिकित्सा देखभाल एवं मेडिको-लीगल दस्तावेज़ीकरण',
      actionEn: 'Visit a public hospital, CHC, or ask the OSC/112 to facilitate care. Request a copy of your prescription, medical report, or MLC slip if safe to keep offline.',
      actionHi: 'सरकारी अस्पताल, CHC जाएं या OSC/112 की सहायता लें। सुरक्षित हो तो पर्ची/MLC प्रति ऑफ़लाइन रखें।',
      authority: 'Public Hospital / District Health Facility (facilitated via OSC)',
      feeNote: 'Verify hospital charges; emergency care & OSC facilitation are free under scheme norms.',
      liveStatusNote: 'No live hospital capacity integrated.',
      source: getSourceWithAudit('src-pwdva-act', referenceDate),
    });
  }

  if (needs.has('emergency_shelter')) {
    followUpSteps.push({
      id: 'step-shelter',
      order: order++,
      titleEn: 'Temporary Shelter (Up to 5 Days) & Extended Referral',
      titleHi: 'अस्थायी आश्रय (5 दिन तक) एवं विस्तारित रेफ़रल',
      actionEn: 'Request temporary emergency shelter at the Sakhi OSC (up to 5 days under Mission Shakti). If longer stay is needed, ask for formal referral to a Shakti Sadan or notified shelter home.',
      actionHi: 'सखी OSC में 5 दिन तक अस्थायी आश्रय मांगें। अधिक समय के लिए शक्ति सदन या अधिसूचित आश्रय गृह में रेफ़रल का अनुरोध करें।',
      authority: `${profile.nodalDepartment} / Shakti Sadan`,
      feeNote: 'Free during approved temporary stay.',
      liveStatusNote: 'Live bed occupancy is NOT available here — confirm via 181 before travelling.',
      source: getSourceWithAudit('src-mission-shakti', referenceDate),
    });
  }

  if (needs.has('protection_order')) {
    followUpSteps.push({
      id: 'step-protection-officer',
      order: order++,
      titleEn: 'Protection Officer & PWDVA Court Remedy Pathway',
      titleHi: 'संरक्षण अधिकारी एवं PWDVA न्यायालय आदेश मार्ग',
      actionEn: `Approach the notified Protection Officer (${profile.protectionOfficerBasis}) to prepare a Domestic Incident Report (DIR) and discuss Magistrate orders under PWDVA Sec. 12 (Protection, Residence, Monetary, Custody, Compensation).`,
      actionHi: `अधिसूचित संरक्षण अधिकारी से संपर्क करें ताकि घरेलू घटना रिपोर्ट (DIR) तैयार हो सके और धारा 12 आदेशों पर मार्गदर्शन मिले।`,
      authority: 'District Protection Officer / Judicial Magistrate',
      feeNote: profile.feeStatus,
      liveStatusNote: 'Statutory aims (3 days first hearing / 60 days disposal) are indicative only.',
      source: getSourceWithAudit('src-pwdva-act', referenceDate),
    });
  }

  if (needs.has('legal_aid')) {
    followUpSteps.push({
      id: 'step-legal-aid',
      order: order++,
      titleEn: 'Apply for Free Legal Aid (DLSA / SLSA / NALSA)',
      titleHi: 'निःशुल्क कानूनी सहायता हेतु आवेदन (DLSA / SLSA / NALSA)',
      actionEn: 'Call 15100 or visit the District Legal Services Authority (DLSA) at the district court complex (or via OSC). Women and children qualify under Legal Services Authorities Act Sec. 12(c) regardless of income.',
      actionHi: '15100 पर कॉल करें या जिला न्यायालय परिसर स्थित DLSA से संपर्क करें। धारा 12(c) के अंतर्गत महिलाएं और बच्चे आय सीमा के बिना पात्र हैं।',
      authority: 'NALSA / SLSA / DLSA',
      feeNote: 'Free legal aid under Sec. 12(c).',
      liveStatusNote: 'Panel lawyer allocation times depend on local DLSA workload.',
      source: getSourceWithAudit('src-nalsa', referenceDate),
    });
  }

  if (needs.has('cyber_harassment')) {
    followUpSteps.push({
      id: 'step-cyber-portal',
      order,
      titleEn: 'Report Online Abuse, Stalking, or Digital Harassment',
      titleHi: 'ऑनलाइन उत्पीड़न, पीछा करने या डिजिटल दुर्व्यवहार की रिपोर्टिंग',
      actionEn: 'Preserve screenshots offline with timestamps and file directly on cybercrime.gov.in (for financial fraud call 1930 immediately). Never upload screenshots or case IDs to Civic Help Setu.',
      actionHi: 'स्क्रीनशॉट ऑफ़लाइन सुरक्षित रखें और cybercrime.gov.in पर रिपोर्ट करें (वित्तीय धोखाधड़ी हेतु 1930)। इस टूल में स्क्रीनशॉट अपलोड न करें।',
      authority: 'National Cyber Crime Reporting Portal (I4C, MHA)',
      feeNote: 'No portal filing fee.',
      liveStatusNote: 'Live complaint status is only available on cybercrime.gov.in.',
      source: getSourceWithAudit('src-cybercrime', referenceDate),
    });
  }

  const eligibilityRules = ELIGIBILITY_RULES.map((rule) => ({
    ...rule,
    source: getSourceWithAudit(rule.sourceId, referenceDate),
  }));

  const availabilityLimits = LOCAL_AVAILABILITY_LIMITS.map((limit) => ({
    ...limit,
    source: getSourceWithAudit(limit.sourceId, referenceDate),
  }));

  return {
    ok: true,
    errors: {},
    profile: {
      ...profile,
      sources: stateSources,
    },
    helplines,
    followUpSteps,
    eligibilityRules,
    warnings,
    availabilityLimits,
  };
}

/**
 * Computes checklist completion summary from a map of checked item IDs.
 * @param {Record<string, boolean>} checkedMap
 */
export function calculateChecklistProgress(checkedMap = {}) {
  const safeMap = checkedMap && typeof checkedMap === 'object' ? checkedMap : {};
  const total = DOCUMENT_CHECKLIST.length;
  const completed = DOCUMENT_CHECKLIST.filter((item) => Boolean(safeMap[item.id])).length;
  return {
    total,
    completed,
    percent: total === 0 ? 0 : Math.round((completed / total) * 100),
    pendingItems: DOCUMENT_CHECKLIST.filter((item) => !safeMap[item.id]),
  };
}

/**
 * Builds a strictly non-identifying, PII-redacted JSON export payload.
 * @param {object} params
 */
export function buildSafeExportPayload({ intake, checkedChecklist = {}, referenceDate = DEFAULT_REFERENCE_DATE }) {
  const routed = routeSupportPathways(intake, referenceDate);
  const progress = calculateChecklistProgress(checkedChecklist);

  const rawPayload = {
    tool: 'Domestic Violence Protection and One-Stop Centre Service Navigator (#7291)',
    ruleVersion: GUIDE_META.ruleVersion,
    exportedAt: referenceDate,
    disclaimer: GUIDE_META.disclaimer,
    privacyGuarantee: 'No incident narratives, names, addresses, phone numbers, FIR/CNR numbers, or uploads are included.',
    selectedContext: {
      stateId: intake?.stateId || '',
      urgency: intake?.urgency || '',
      callerContext: intake?.callerContext || '',
      areaType: intake?.areaType || '',
      supportNeeds: Array.isArray(intake?.supportNeeds) ? [...intake.supportNeeds] : [],
    },
    jurisdictionSummary: routed.ok
      ? {
          stateName: routed.profile.nameEn,
          nodalDepartment: routed.profile.nodalDepartment,
          dataStatus: routed.profile.dataStatus,
          availabilityLimit: routed.profile.availabilityLimit,
        }
      : null,
    helplines: routed.ok
      ? routed.helplines.map((h) => ({ number: h.number, name: h.nameEn, availability: h.availability }))
      : EMERGENCY_HELPLINES.slice(0, 2).map((h) => ({ number: h.number, name: h.nameEn, availability: h.availability })),
    checklistProgress: {
      completed: progress.completed,
      total: progress.total,
      checkedItemIds: DOCUMENT_CHECKLIST.filter((item) => Boolean(checkedChecklist[item.id])).map((item) => item.id),
    },
    followUpStepTitles: routed.ok ? routed.followUpSteps.map((s) => `${s.order}. ${s.titleEn}`) : [],
  };

  return stripDisallowedKeys(rawPayload);
}

/**
 * Validates an administrator's local JSON source draft without mutating live data.
 * Automatically redacts accidental PII and rejects non-official URLs for verified records.
 * @param {string} rawJsonText
 * @param {string} [referenceDate]
 */
export function validateAdminSourceDraft(rawJsonText, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (typeof rawJsonText !== 'string' || !rawJsonText.trim()) {
    return {
      valid: false,
      errors: ['Paste a JSON source record draft to validate.'],
      warnings: [],
      sanitizedDraft: null,
      freshness: null,
    };
  }

  let parsed;
  try {
    parsed = JSON.parse(rawJsonText);
  } catch (err) {
    return {
      valid: false,
      errors: [`Invalid JSON syntax: ${err.message}`],
      warnings: [],
      sanitizedDraft: null,
      freshness: null,
    };
  }

  const shape = validateSourceRecordShape(parsed);
  const errors = [...shape.errors];
  const warnings = [];

  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    const piiScan = detectSensitiveContent(rawJsonText);
    if (piiScan.flagged) {
      warnings.push(
        `Sensitive content pattern(s) detected (${piiScan.categories.join(', ')}) and redacted from preview output.`,
      );
    }

    if (typeof parsed.url === 'string' && parsed.url.trim()) {
      const urlCheck = validateOfficialGovUrl(parsed.url);
      if (!urlCheck.valid) {
        errors.push(
          `Official URL rejected (${urlCheck.status}). Verified links must use HTTPS on a .gov.in or .nic.in domain.`,
        );
      }
    }
  }

  const sanitizedDraft =
    parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? stripDisallowedKeys({
          id: redactSensitiveText(parsed.id || '', { max: 80 }),
          title: redactSensitiveText(parsed.title || '', { max: 160 }),
          authority: redactSensitiveText(parsed.authority || '', { max: 160 }),
          jurisdiction: redactSensitiveText(parsed.jurisdiction || '', { max: 80 }),
          tier: redactSensitiveText(parsed.tier || 'state', { max: 40 }),
          url: parsed.url ? safeOfficialHref(parsed.url) : '',
          ruleVersion: redactSensitiveText(parsed.ruleVersion || '', { max: 60 }),
          lastVerifiedDate: isValidIsoDate(parsed.lastVerifiedDate) ? parsed.lastVerifiedDate : '',
          dataStatus: DATA_STATUSES.includes(parsed.dataStatus) ? parsed.dataStatus : 'missing',
          dataKind: parsed.dataKind === 'illustrative_edge_case' ? 'illustrative_edge_case' : 'official_reference',
          coverageNote: redactSensitiveText(parsed.coverageNote || '', { max: 300 }),
          limitationNote: redactSensitiveText(parsed.limitationNote || '', { max: 300 }),
        })
      : null;

  const freshness = sanitizedDraft ? evaluateSourceFreshness(sanitizedDraft, referenceDate) : null;
  if (freshness && freshness.effectiveStatus === 'stale' && sanitizedDraft.dataStatus === 'verified') {
    warnings.push(`Source date is older than ${STALE_AFTER_DAYS} days and will render as [STALE].`);
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    sanitizedDraft,
    freshness,
  };
}
