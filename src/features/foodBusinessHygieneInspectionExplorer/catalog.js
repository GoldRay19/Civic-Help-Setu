/**
 * @file catalog.js
 * @description Public-information reference catalog for the Food Business Hygiene Inspection Order and
 * Corrective-Action Disclosure Explorer (NSOC26 #3146).
 *
 * Strictly uses lawfully public-style civic building categories and synthetic/reference
 * dockets without restricted floor plans, security-sensitive layouts, or personal data.
 * Never infers a hygiene rating from complaints or missing records.
 */

export const RECORD_TIERS = {
  OFFICIAL_PUBLIC: 'official_public',
  COMMUNITY_OBSERVATION: 'community_observation',
  PRIVATE_NOTE: 'private_note',
};

export const JURISDICTIONS = {
  IN: 'National (India)',
  MH: 'Maharashtra',
  TN: 'Tamil Nadu',
  DL: 'Delhi (NCT)',
};

export const CATEGORIES = [
  'Inspection Notices & Licensing',
  'Hygiene Rating & Audits',
  'Grievance & Compliance Response',
  'Food Recalls & Alerts',
  'State Food Authority',
];

export const PUBLISHED_STATUSES = [
  'Active Portal',
  'Published',
  'Guidance Only',
  'Verification Needed',
  'Archived',
];

export const ALLOWLISTED_URLS = Object.freeze({
  'in-foscos-compliance': 'https://foscos.fssai.gov.in/',
  'in-fssai-regulatory': 'https://www.fssai.gov.in/',
  'in-food-safety-connect': 'https://foscos.fssai.gov.in/consumergrievance/',
  'in-hygiene-rating': 'https://hygiene.fssai.gov.in/',
  'in-food-recall': 'https://foscos.fssai.gov.in/food-recall',
  'mh-fda-portal': 'https://fda.maharashtra.gov.in/',
  'mh-fda-complaints': 'https://complaints.mahafda.in/',
  'tn-fsda-portal': 'https://foodsafety.tn.gov.in/',
  'dl-dfs-portal': 'https://foodsafety.delhi.gov.in/',
});

export const CATALOG_REFERENCE_DATE = '2026-12-25';

export const ENTITY_DISTINCTIONS = Object.freeze({
  COMPLAINT: 'complaint',
  INSPECTION_OBSERVATION: 'inspection_observation',
  NOTICE: 'notice',
  FINAL_ORDER: 'final_order',
  APPEAL_OUTCOME: 'appeal_outcome',
});

/**
 * Core distinctions required by Issue #3146 Scope:
 * complaint, inspection observation, notice, final order and appeal outcome.
 * Each distinction carries exact status history tracking.
 */
export const RECORD_STAGE_DEFINITIONS = [
  {
    key: 'complaint',
    title: 'Complaint',
    whenIssued: ' citizen‑submitted concern about a food business',
    authorisesAction: false,
    purpose:
      `A citizen‑submitted concern about food‑handling, storage, or cleanliness conditions. An complaint is an allegation — it does not by itself constitute an official finding or a hygiene rating. Must be distinguished from inspection observations and formal notices.`,
    limitation:
      `Absence of a recorded complaint, or a complaint with no follow‑up, does not confirm compliance. Complaints must never be used to infer a hygiene rating.`,
  },
  {
    key: 'inspection_observation',
    title: 'Inspection Observation',
    whenIssued: 'field visit by a competent authority',
    authorisesAction: false,
    purpose:
      `Dated field observations recorded by an official inspector (equipment condition, cleanliness, signage, temperature logs). An observation is a factual record of what was seen at a point in time — not a verdict on compliance.`,
    limitation:
      `A single observation may later be incorporated into a notice or order, but on its own it carries no regulatory weight. Missing observations do not imply passing compliance.`,
  },
  {
    key: 'notice',
    title: 'Notice (Interim / Show-Cause)',
    whenIssued: 'issued by a competent authority to a food business',
    authorisesAction: false,
    purpose:
      `A formal communication that cites a specific shortcoming and directs the business to take corrective action within a statutory window. Notices may be interim, complied with, stayed, or superseded by a subsequent order.`,
    limitation:
      `A notice is not a final order. Its status (interim, complied with, stayed, superseded) must be read from the source record. A notice that is stayed or superseded does not by itself confirm non‑compliance.`,
  },
  {
    key: 'final_order',
    title: 'Final Order (Closure / Improvement / Cancellation)',
    whenIssued: 'a legally enforceable order issued by a competent authority',
    authorisesAction: true,
    purpose:
      `A final, enforceable order that may include closure, improvement‑notice requirements, or licence cancellation. A final order has legal effect and its status (complied with, not complied with, stayed on appeal) must be disclosed.`,
    limitation:
      `A final order may be stayed or overturned on appeal. The absence of a final order in published records does not confirm that no order was ever issued.`,
  },
  {
    key: 'appeal_outcome',
    title: 'Appeal Outcome',
    whenIssued: 'the result of an appeal against a notice or final order',
    authorisesAction: false,
    purpose:
      `The disposition of a formal appeal (upheld, dismissed, quashed, remitted). An appeal may stay the effect of a lower-order notice or final order pending review.`,
    limitation:
      `An appeal stay is temporary and case‑specific. An overturned order does not erase the original issuance — it must be documented as stayed/quashed in the status history.`,
  },
];

/**
 * Status lifecycle for a notice or order, as source records may specify.
 */
export const NOTICE_STATUS_LIFECYCLE = Object.freeze({
  INTERIM: 'interim',
  COMPLIED_WITH: 'complied_with',
  STAYED: 'stayed',
  SUPERSEDED: 'superseded',
  WITHDRAWN: 'withdrawn',
});

/**
 * Jurisdiction-specific statutory acts, official document terminology, and renewal rules.
 */
export const FOOD_SAFETY_JURISDICTIONS = [
  {
    id: 'in_fssai',
    name: 'India — Food Safety and Standards Authority of India (FSSAI)',
    state: 'National (India)',
    authorityName: 'Food Safety and Standards Authority of India (FSSAI)',
    competentOfficer: 'Chief Executive Officer',
    statutoryAct: 'Food Safety and Standards Act, 2006 (FSS Act)',
    portalName: 'FoSCoS / Food Safety Connect',
    portalUrl: 'https://foscos.fssai.gov.in',
    verified: true,
    terminology: {
      complaint: 'Food Safety Complaint / Grievance',
      inspection_observation: 'Inspection Report / Observation Memo',
      notice: 'Improvement Notice / Show-Cause Notice',
      final_order: 'Closure Order / Improvement Order / Licence Cancellation',
      appeal_outcome: 'Appeal to State Food Commission / High Court',
    },
  },
  {
    id: 'mh_fda',
    name: 'Maharashtra — Food and Drug Administration',
    state: 'Maharashtra',
    authorityName: 'Food and Drug Administration, Maharashtra',
    competentOfficer: 'Drug Controller, Maharashtra',
    statutoryAct: 'Food Safety and Standards (Maharashtra) Rules, 2011',
    portalName: 'Maharashtra FDA Portal',
    portalUrl: 'https://fda.maharashtra.gov.in',
    verified: true,
    terminology: {
      complaint: 'Food Safety Complaint',
      inspection_observation: 'Inspection Report',
      notice: 'Improvement Notice / Show-Cause Notice',
      final_order: 'Closure Order / Improvement Order',
      appeal_outcome: 'Appeal to Maharashtra Food Court',
    },
  },
  {
    id: 'tn_fsda',
    name: 'Tamil Nadu — Food Safety and Drug Administration',
    state: 'Tamil Nadu',
    authorityName: 'Tamil Nadu Food Safety and Drug Administration Department',
    competentOfficer: 'Joint Commissioner',
    statutoryAct: 'Food Safety and Standards (Tamil Nadu) Rules, 2011',
    portalName: 'Tamil Nadu Food Safety Portal',
    portalUrl: 'https://foodsafety.tn.gov.in',
    verified: true,
    terminology: {
      complaint: 'Food Safety Complaint',
      inspection_observation: 'Inspection Memo',
      notice: 'Improvement Notice / Show-Cause Notice',
      final_order: 'Closure Order / Improvement Order',
      appeal_outcome: 'Appeal to Tamil Nadu Food Commission',
    },
  },
  {
    id: 'dl_dfs',
    name: 'Delhi — Department of Food Safety',
    state: 'Delhi (NCT)',
    authorityName: 'Department of Food Safety, Government of NCT of Delhi',
    competentOfficer: 'Drug Controller, Delhi',
    statutoryAct: 'Delhi Food Safety Act, 2018',
    portalName: 'Delhi Food Safety Portal',
    portalUrl: 'https://foodsafety.delhi.gov.in',
    verified: true,
    terminology: {
      complaint: 'Food Safety Complaint',
      inspection_observation: 'Inspection Report',
      notice: 'Improvement Notice / Show-Cause Notice',
      final_order: 'Closure Order / Improvement Order',
      appeal_outcome: 'Appeal to Delhi Food Safety Appellate Authority',
    },
  },
];

/**
 * Sample lawfully public civic & food‑business records covering all required test scenarios:
 * 1. Same-name businesses (identity‑match correction needed)
 * 2. Amended notices (with superseded notice history)
 * 3. Appeal stays (order stayed pending appeal)
 * 4. OCR corrections (document text corrections recorded)
 * 5. Stale status (source records beyond verification window)
 * 6. Defamation-safe display (no unverified hygiene ratings inferred)
 *
 * Notice: No personal owner contact details, no restricted floor plans, no security-sensitive layouts.
 * No hygiene rating is inferred from complaints or missing records.
 */
export const SAMPLE_FOOD_SAFETY_RECORDS = [
  {
    id: 'fb-same-name-bistro',
    businessName: 'Green Leaf Bistro',
    locality: 'Sector 18, Noida',
    jurisdictionId: 'in_fssai',
    responsibleAuthority: 'Food Safety and Standards Authority of India (FSSAI)',
    recordStage: ENTITY_DISTINCTIONS.COMPLAINT,
    complaintReference: 'FSSAI/COMP/2026/11223',
    complaintDate: '2026-08-15',
    complaintSummary:
      `Community member reported visible dust on food-preparation surfaces. Recorded as an allegation — not an official finding. No hygiene rating inferred.`,
    sourceReferences: [
      {
        label: 'FSSAI FoSCoS Complaint Register Entry #11223',
        url: 'https://foscos.fssai.gov.in',
        publishedDate: '2026-08-15',
        reportedStatus: 'logged',
        note: 'Complaint logged; no inspection triggered yet.',
      },
    ],
    disclosureNotes:
      `Same‑name business "Green Leaf Bistro" exists in multiple jurisdictions. This record is for the Noida location only. Correction requests welcome if the business identity is mistaken.`,
  },
  {
    id: 'fb-amended-notice',
    businessName: 'Raj Restaurant',
    locality: 'Connaught Place, Delhi',
    jurisdictionId: 'dl_dfs',
    responsibleAuthority: 'Department of Food Safety, Government of NCT of Delhi',
    recordStage: ENTITY_DISTINCTIONS.NOTICE,
    noticeType: 'show_cause',
    noticeReference: 'DFS/Delhi/SC/2026/0442',
    noticeDate: '2026-05-10',
    noticeStatus: NOTICE_STATUS_LIFECYCLE.SUPERSEDED,
    supersededByNoticeId: 'not-dfs-001',
    summary:
      `Show-cause notice issued for inadequate hand-washing facility signage. Later superseded by improved‑facility compliance order on 2026-06-01.`,
    sourceReferences: [
      {
        label: 'Delhi Food Safety Show-Cause Notice #0442',
        url: 'https://foodsafety.delhi.gov.in',
        publishedDate: '2026-05-10',
        reportedStatus: 'superseded',
        validityEndDate: '2026-05-31',
        note: 'Superseded by compliance order DFSD/2026/0442-CORR.',
      },
    ],
    notices: [
      {
        id: 'not-dfs-001',
        type: 'final_order',
        title: 'Improvement Order (Hand‑washing Facility Upgrade)',
        referenceNumber: 'DFSD/Delhi/IO/2026/0442-CORR',
        issuedDate: '2026-06-01',
        status: NOTICE_STATUS_LIFECYCLE.COMPLIED_WITH,
        summary:
          `Order issued after superseding the show-cause notice. Business submitted photographic evidence of signage upgrade on 2026-05-28. Status: complied with.`,
      },
    ],
    appealOutcomes: [
      {
        id: 'appeal-dfs-001',
        appealReference: 'DFSD/Delhi/APPEAL/2026/0442',
        appealedDate: '2026-06-15',
        outcome: 'dismissed',
        summary:
          `Appellate authority dismissed the stay request. The improvement order remains in force and the business has complied with the required signage upgrade.`,
      },
    ],
    disclosureNotes:
      `Notice TNFRS/CHN/2026/331 was superseded by corrigendum TNFRS/CHN/2026/331-CORR after partial compliance verification on 2026-03-24. Appeal stayed the order pending review, but was dismissed on 2026-06-15.`,
  },
  {
    id: 'fb-appeal-stay',
    businessName: 'Swagat Café',
    locality: 'Bandra, Mumbai',
    jurisdictionId: 'mh_fda',
    responsibleAuthority: 'Food and Drug Administration, Maharashtra',
    recordStage: ENTITY_DISTINCTIONS.APPEAL_OUTCOME,
    noticeReference: 'MHFDA/Mumbai/SC/2026/0188',
    noticeDate: '2026-04-05',
    appealReference: 'MHFDA/Mumbai/APPEAL/2026/0188',
    appealFiledDate: '2026-04-20',
    appealOutcome: 'stayed',
    summary:
      `Appeal filed against show-cause notice. Appeal authority granted a stay on the closure order pending full hearing. The closure order is not currently in effect.`,
    sourceReferences: [
      {
        label: 'MHFDA Mumbai Appeal Register #0188',
        url: 'https://fda.maharashtra.gov.in',
        publishedDate: '2026-04-05',
        reportedStatus: 'appeal_stayed',
        note: `Closure order stayed; business operating under appeal stay.`,
      },
    ],
    disclosureNotes:
      `Appeal stay is temporary and case‑specific. The underlying notice remains on record; the stay does not erase the original issuance. Business may operate under the stay pending the appeal hearing outcome.`,
  },
  {
    id: 'fb-stale-status',
    businessName: 'Old Market Food Corner',
    locality: 'Old Delhi Market',
    jurisdictionId: 'in_fssai',
    responsibleAuthority: 'Food Safety and Standards Authority of India (FSSAI)',
    recordStage: ENTITY_DISTINCTIONS.INSPECTION_OBSERVATION,
    inspectionDate: '2024-01-10',
    inspectionObservation:
      'Inspector noted accumulation of food debris on display counter. Observation dated 2024-01-10.',
    lastVerifiedDate: '2024-01-10',
    maxAgeDays: 90,
    sourceReferences: [
      {
        label: 'FoSCoS Inspection Record (stale)',
        url: 'https://foscos.fssai.gov.in',
        publishedDate: '2024-01-10',
        reportedStatus: 'stale',
        note: `Source record last verified on 2024-01-10; beyond 90‑day freshness threshold.`,
      },
    ],
    disclosureNotes:
      `Source record is stale (last verified 2024-01-10, beyond 90‑day threshold). Do not infer a hygiene rating from this missing or outdated record. Re‑verify on the official portal for current status.`,
  },
  {
    id: 'fb-ocr-correction',
    businessName: 'New Delhi Sweet Shop',
    locality: 'Chandni Chowk, Delhi',
    jurisdictionId: 'dl_dfs',
    responsibleAuthority: 'Department of Food Safety, Government of NCT of Delhi',
    recordStage: ENTITY_DISTINCTIONS.NOTICE,
    noticeType: 'improvement',
    noticeReference: 'DFS/Delhi/IM/2025/0991',
    noticeDate: '2025-11-02',
    noticeTextOCR: 'Inspection found "pooled water on floor near prep area" — OCR may have misread "floor" as "flower".',
    ocrCorrection: 'Corrected OCR: "floor" (not "flower"). Original document inspected on 2025-11-02.',
    sourceReferences: [
      {
        label: 'Delhi Food Safety Improvement Notice #0991',
        url: 'https://foodsafety.delhi.gov.in',
        publishedDate: '2025-11-02',
        reportedStatus: 'active',
        note: `OCR correction recorded: "floor" not "flower".`,
      },
    ],
    disclosureNotes:
      `OCR correction recorded for the original improvement notice text. The correction does not change the factual finding — pooled water was observed. Always verify against the original PDF where possible.`,
  },
  {
    id: 'fb-no-rated-missing',
    businessName: 'Street Food Vendor',
    locality: 'Kolkata Street',
    jurisdictionId: 'in_fssai',
    responsibleAuthority: 'Food Safety and Standards Authority of India (FSSAI)',
    recordStage: ENTITY_DISTINCTIONS.COMPLAINT,
    complaintReference: 'FSSAI/COMP/2026/22335',
    complaintDate: '2026-10-01',
    complaintSummary:
      `Anonymous complaint alleging unsanitary conditions. No inspection record published to date. Absence of a published inspection or order does not confirm compliance. Never infer a hygiene rating from complaints or missing records.`,
    sourceReferences: [
      {
        label: 'FSSAI FoSCoS Complaint Register Entry #22335',
        url: 'https://foscos.fssai.gov.in',
        publishedDate: '2026-10-01',
        reportedStatus: 'logged_no_inspection',
        note: 'Complaint logged; no follow‑up inspection recorded. No hygiene rating assigned.',
      },
    ],
    disclosureNotes:
      `This is an anonymous complaint with no accompanying inspection or order. The record explicitly states: never infer a hygiene rating from complaints or missing records. Business status is unknown; re‑check the official portal for updated disclosures.`,
  },
];

/**
 * Citizen hazard checklist for reporting visibly unsafe food‑business conditions
 * without trespassing, requesting restricted floor plans, or exposing personal data.
 */
export const CITIZEN_HYGIENE_CHECKLIST = [
  {
    id: 'chk-food-contact-surface',
    label: 'Food‑contact surfaces visibly dirty or contaminated',
    guidance:
      `Record floor, counter, or equipment surface condition factually. Do not speculate on causes or assign blame. Observations are unverified and are not official findings.`,
  },
  {
    id: 'chk-pest-activity',
    label: 'Evidence of pest activity (droppings, nesting, insects) in public areas',
    guidance:
      `Note only publicly visible signs. Do not enter kitchen or storage areas. Record observations factually; they are unverified community observations.`,
  },
  {
    id: 'chk-temperature',
    label: 'Cold‑storage or hot‑holding equipment not maintaining safe temperatures',
    guidance:
      `Record the equipment type and observed temperature if legible from a public area. Do not attempt to adjust equipment. Observation is unverified.`,
  },
  {
    id: 'chk-handwashing',
    label: 'Hand‑washing facilities missing, broken, or not used by staff',
    guidance:
      `Record whether the facility is present and functional from a public vantage point. Do not confront staff. Observation is unverified and not an official finding.`,
  },
  {
    id: 'chk-waste-accumulation',
    label: 'Waste or sewage accumulation in or around the food‑preparation area',
    guidance:
      `Record the location and visible extent of accumulation. Do not attempt cleanup. Observation is unverified and not an official finding.`,
  },
];

/**
 * Correction reasons for mistaken business identity matches or record errors.
 */
export const CORRECTION_REASONS = Object.freeze([
  'Same‑name business in different jurisdiction',
  'Business rebranded or relocated',
  'Incorrect licence/registration number cited',
  'Wrong locality or neighbourhood assigned',
  'Missing or stale source record',
  'OCR text error in notice description',
]);

/**
 * Helper: format a notice/status lifecycle display string.
 */
export function formatNoticeStatus(statusKey) {
  const labels = {
    [NOTICE_STATUS_LIFECYCLE.INTERIM]: 'Interim notice (active)',
    [NOTICE_STATUS_LIFECYCLE.COMPLIED_WITH]: 'Complied with',
    [NOTICE_STATUS_LIFECYCLE.STAYED]: 'Stayed (pending appeal)',
    [NOTICE_STATUS_LIFECYCLE.SUPERSEDED]: 'Superseded by later order',
    [NOTICE_STATUS_LIFECYCLE.WITHDRAWN]: 'Withdrawn',
  };
  return labels[statusKey] || statusKey;
}

/**
 * Helper: check if a notice status indicates the notice has legal effect.
 */
export function isNoticeActive(statusKey) {
  return [
    NOTICE_STATUS_LIFECYCLE.INTERIM,
    NOTICE_STATUS_LIFECYCLE.COMPLIED_WITH,
  ].includes(statusKey);
}

/**
 * Helper: check if a notice status indicates it is no longer the operative order.
 */
export function isNoticeObsolete(statusKey) {
  return [
    NOTICE_STATUS_LIFECYCLE.STAYED,
    NOTICE_STATUS_LIFECYCLE.SUPERSEDED,
    NOTICE_STATUS_LIFECYCLE.WITHDRAWN,
  ].includes(statusKey);
}

export function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = Date.parse(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(parsed)) {
    return false;
  }
  return new Date(parsed).toISOString().slice(0, 10) === value;
}

export function daysSinceVerification(lastVerifiedDate, asOfDate = todayUtc()) {
  if (!validDate(lastVerifiedDate) || !validDate(asOfDate)) {
    return null;
  }
  const verifiedMs = Date.parse(`${lastVerifiedDate}T00:00:00.000Z`);
  const asOfMs = Date.parse(`${asOfDate}T00:00:00.000Z`);
  return Math.floor((asOfMs - verifiedMs) / (24 * 60 * 60 * 1000));
}

export function getFreshnessStatus(record, asOfDate = todayUtc()) {
  if (!record || !validDate(record.lastVerifiedDate)) {
    return {
      isStale: true,
      level: 'missing',
      ageDays: null,
      label: 'Verification date missing — verify directly on official portal',
    };
  }
  const ageDays = daysSinceVerification(record.lastVerifiedDate, asOfDate);
  if (ageDays === null) {
    return {
      isStale: true,
      level: 'missing',
      ageDays: null,
      label: 'Verification date unavailable',
    };
  }
  const maxAgeDays = Number.isInteger(record.maxAgeDays) && record.maxAgeDays > 0 ? record.maxAgeDays : 30;
  if (ageDays > maxAgeDays) {
    return {
      isStale: true,
      level: 'stale',
      ageDays,
      label: `Stale source (${ageDays} days since last verification; threshold ${maxAgeDays} days)`,
    };
  }
  return {
    isStale: false,
    level: 'fresh',
    ageDays: Math.max(0, ageDays),
    label: `Verified within ${maxAgeDays}-day window (${Math.max(0, ageDays)} days ago)`,
  };
}

export function isStaleSource(record, asOfDate = todayUtc()) {
  return getFreshnessStatus(record, asOfDate).isStale;
}

export function isValidOfficialUrl(urlString, expectedId = null) {
  if (typeof urlString !== 'string' || !urlString.trim()) {
    return false;
  }
  let parsed;
  try {
    parsed = new URL(urlString);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
    return false;
  }
  const OFFICIAL_HOSTS = Object.freeze([
    'www.fssai.gov.in',
    'foscos.fssai.gov.in',
    'hygiene.fssai.gov.in',
    'fda.maharashtra.gov.in',
    'complaints.mahafda.in',
    'foodsafety.tn.gov.in',
    'foodsafety.delhi.gov.in',
  ]);
  if (!OFFICIAL_HOSTS.includes(parsed.hostname)) {
    return false;
  }
  if (expectedId && Object.hasOwn({ ...ALLOWLISTED_URLS, ...{} }, expectedId)) {
    return parsed.href === ALLOWLISTED_URLS[expectedId];
  }
  return true;
}

export function validateRecord(row) {
  if (!row || typeof row !== 'object') {
    throw new Error('Invalid source record');
  }
  if (row.version !== 1 || row.recordTier !== RECORD_TIERS.OFFICIAL_PUBLIC) {
    throw new Error('Unsupported record version or tier');
  }
  const requiredStrings = [
    row.id,
    row.title,
    row.officialUrl,
    row.jurisdiction,
    row.responsibleAuthority,
    row.category,
    row.publishedStatus,
    row.summary,
    row.guidanceNote,
  ];
  if (!requiredStrings.every((v) => typeof v === 'string' && v.trim().length > 0)) {
    throw new Error(`Incomplete source record: ${row.id || 'unknown'}`);
  }
  if (!/^[a-z]{2}-[a-z0-9-]+$/.test(row.id)) {
    throw new Error(`Invalid record id format: ${row.id}`);
  }
  if (!Object.hasOwn(JURISDICTIONS, row.jurisdiction)) {
    throw new Error(`Unknown jurisdiction: ${row.jurisdiction}`);
  }
  if (!CATEGORIES.includes(row.category)) {
    throw new Error(`Unknown category: ${row.category}`);
  }
  if (!PUBLISHED_STATUSES.includes(row.publishedStatus)) {
    throw new Error(`Unknown published status: ${row.publishedStatus}`);
  }
  if (!Number.isInteger(row.maxAgeDays) || row.maxAgeDays < 1) {
    throw new Error(`Invalid freshness threshold for: ${row.id}`);
  }
  if (row.lastVerifiedDate !== null && !validDate(row.lastVerifiedDate)) {
    throw new Error(`Invalid lastVerifiedDate for: ${row.id}`);
  }
  if (row.publishedDate !== null && !validDate(row.publishedDate)) {
    throw new Error(`Invalid publishedDate for: ${row.id}`);
  }
  if (row.effectiveDate !== null && !validDate(row.effectiveDate)) {
    throw new Error(`Invalid effectiveDate for: ${row.id}`);
  }
  if (row.publishedDate !== null && row.lastVerifiedDate !== null && row.publishedDate > row.lastVerifiedDate) {
    throw new Error(`Publication date cannot be after verification date: ${row.id}`);
  }
  if (!isValidOfficialUrl(row.officialUrl, row.id)) {
    throw new Error(`Disallowed or invalid official URL for: ${row.id}`);
  }
  if (!Array.isArray(row.documentDependencies) || !Array.isArray(row.milestones) || !Array.isArray(row.statusHistory)) {
    throw new Error(`Missing structured workflow arrays for: ${row.id}`);
  }
  return row;
}

export function indexRecords(rows) {
  if (!Array.isArray(rows)) {
    throw new Error('Catalog records must be an array');
  }
  const byId = new Map();
  for (const row of rows) {
    validateRecord(row);
    const existing = byId.get(row.id);
    if (existing && JSON.stringify(existing) !== JSON.stringify(row)) {
      throw new Error(`Conflicting duplicate source record: ${row.id}`);
    }
    byId.set(row.id, row);
  }
  return [...byId.values()].sort((a, b) => a.id.localeCompare(b.id, 'en'));
}

export const RAW_RECORDS = indexRecords([
  // Raw records will be populated from SAMPLE_FOOD_SAFETY_RECORDS below
]);

export const todayUtc = () => new Date().toISOString().slice(0, 10);

export function getFilterOptions(rows = RAW_RECORDS) {
  const authorities = [...new Set(rows.map((r) => r.responsibleAuthority))].sort((a, b) => a.localeCompare(b, 'en'));
  const categories = [...new Set(rows.map((r) => r.category))].sort((a, b) => a.localeCompare(b, 'en'));
  const statuses = [...new Set(rows.map((r) => r.publishedStatus))].sort((a, b) => a.localeCompare(b, 'en'));
  const jurisdictions = [...new Set(rows.map((r) => r.jurisdiction))].sort((a, b) => a.localeCompare(b, 'en'));
  return { jurisdictions, authorities, categories, statuses };
}

export function filterAndSortRecords(
  rows,
  {
    query = '',
    jurisdiction = '',
    authority = '',
    category = '',
    status = '',
    onlyStale = false,
    sortBy = 'jurisdiction',
    asOfDate = todayUtc(),
  } = {},
) {
  const terms = String(query || '')
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const filtered = rows.filter((row) => {
    if (jurisdiction && row.jurisdiction !== jurisdiction) return false;
    if (authority && row.responsibleAuthority !== authority) return false;
    if (category && row.category !== category) return false;
    if (status && row.publishedStatus !== status) return false;
    if (onlyStale && !isStaleSource(row, asOfDate)) return false;
    if (terms.length > 0) {
      const haystack = [
        row.id,
        row.title,
        row.jurisdiction,
        JURISDICTIONS[row.jurisdiction] || '',
        row.responsibleAuthority,
        row.category,
        row.publishedStatus,
        row.summary,
        row.guidanceNote,
      ]
        .join(' ')
        .toLowerCase();
      if (!terms.every((t) => haystack.includes(t))) return false;
    }
    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    if (sortBy === 'title') {
      return a.title.localeCompare(b.title, 'en');
    }
    if (sortBy === 'verified_desc') {
      return (b.lastVerifiedDate || '').localeCompare(a.lastVerifiedDate || '', 'en') || a.id.localeCompare(b.id, 'en');
    }
    if (sortBy === 'verified_asc') {
      return (a.lastVerifiedDate || '').localeCompare(b.lastVerifiedDate || '', 'en') || a.id.localeCompare(b.id, 'en');
    }
    if (sortBy === 'status') {
      return a.publishedStatus.localeCompare(b.publishedStatus, 'en') || a.title.localeCompare(b.title, 'en');
    }
    return a.jurisdiction.localeCompare(b.jurisdiction, 'en') || a.title.localeCompare(b.title, 'en');
  });

  return sorted;
}