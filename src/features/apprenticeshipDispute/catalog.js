export const jurisdictions = {
  IN: 'National (Central Baseline)',
  MH: 'Maharashtra',
  TN: 'Tamil Nadu',
  KA: 'Karnataka',
  UP: 'Uttar Pradesh',
};

export const recordTypes = [
  'Public record',
  'Authority',
  'Process stage',
  'Document category',
  'Notice',
  'Milestone',
];

export const schemeTracks = [
  'NAPS / Designated & Optional Trades',
  'NATS / Graduate & Diploma',
  'Statutory & Escalation',
];

export const jurisdictionRuleConfigs = {
  IN: {
    version: '1.0',
    effectiveDate: null,
    lastVerifiedDate: '2026-12-25',
    applicableFramework: 'Apprentices Act, 1961 and applicable Apprenticeship Rules',
    statutoryAuthorityRole: 'Apprenticeship Adviser / Regional Directorate (RDSDE) or BOAT / BOPT',
    portalScope:
      'Apprenticeship India (NAPS) for trade/optional apprentices; NATS portal for graduate/diploma apprentices',
    disputePathSummary:
      'Confirm the registered portal track first, keep written correspondence with the establishment, and refer unresolved contract disputes to the competent Apprenticeship Adviser or Board.',
    conflictNote:
      'Public pages describe stipend bases differently across scheme versions and notifications (percentage-of-minimum-wage basis vs qualification-based revisions). Confirm the current notified rule directly on the official portal.',
  },
  MH: {
    version: '1.0',
    effectiveDate: null,
    lastVerifiedDate: '2026-12-25',
    applicableFramework: 'Apprentices Act, 1961 with Maharashtra state skill/vocational administration',
    statutoryAuthorityRole: 'RDSDE Maharashtra (Mumbai) and DVET Maharashtra Grievance Cell',
    portalScope:
      'Apprenticeship India / NATS based on contract track, alongside DVET Maharashtra and Mahaswayam for state-linked programmes',
    disputePathSummary:
      'Verify whether the contract is registered under a central portal (NAPS/NATS) or a state-linked programme before submitting a grievance through RDSDE Maharashtra or DVET Maharashtra.',
    conflictNote:
      'State-linked skill schemes and central Act contracts use separate grievance desks. Do not assume one portal resolves disputes filed under the other.',
  },
  TN: {
    version: '1.0',
    effectiveDate: null,
    lastVerifiedDate: '2026-12-25',
    applicableFramework: 'Apprentices Act, 1961 with Tamil Nadu state vocational administration',
    statutoryAuthorityRole: 'RDSDE Tamil Nadu (Chennai) and competent Board of Apprenticeship Training',
    portalScope:
      'Apprenticeship India (NAPS) for designated/optional trades; NATS (Southern Region) for graduate/diploma tracks',
    disputePathSummary:
      'Check the contract issuing authority first. Escalate unresolved central-track issues through RDSDE Tamil Nadu or NATS, and keep written acknowledgement references privately.',
    conflictNote:
      'Trade and graduate/diploma apprentices route through different authorities. Confirm the track printed on your registered contract before filing.',
  },
  KA: {
    version: '1.0',
    effectiveDate: null,
    lastVerifiedDate: '2026-12-25',
    applicableFramework: 'Apprentices Act, 1961 with Karnataka regional monitoring',
    statutoryAuthorityRole: 'RDSDE Karnataka (Bengaluru) — Regional Apprenticeship Adviser role',
    portalScope:
      'Apprenticeship India (NAPS) for trade/optional trades; NATS for graduate/diploma apprentices',
    disputePathSummary:
      'Compare registered contract terms, attendance approval, and payment status before approaching the competent Regional Apprenticeship Adviser or Board.',
    conflictNote:
      'Published stipend summaries vary by notification date and track. Verify current applicable rates from the official portal or competent authority.',
  },
  UP: {
    version: '1.0',
    effectiveDate: null,
    lastVerifiedDate: '2026-12-25',
    applicableFramework: 'Apprentices Act, 1961 with Uttar Pradesh regional coordination',
    statutoryAuthorityRole: 'RDSDE Uttar Pradesh (Kanpur) and competent Board of Apprenticeship Training',
    portalScope:
      'Apprenticeship India (NAPS) and NATS by contract type; Sewayojan portal lists state employment/apprenticeship notices',
    disputePathSummary:
      'Confirm whether the notice originated from a central registered contract or a state listing, then pursue written reconciliation before formal escalation.',
    conflictNote:
      'Listing portals and statutory contract portals serve different functions. Confirm where your signed contract is registered before escalating.',
  },
};

export const allowedOfficialUrls = Object.freeze([
  'https://www.apprenticeshipindia.gov.in/',
  'https://nats.education.gov.in/',
  'https://dgt.gov.in/',
  'https://www.msde.gov.in/',
  'https://pgportal.gov.in/',
  'https://rdsdemaharashtra.dgt.gov.in/',
  'https://grievanceredressal.dvet.gov.in/',
  'https://mahaswayam.gov.in/',
  'https://rdsdekarnataka.dgt.gov.in/',
  'https://www.rdsdetamilnadu.dgt.gov.in/',
  'https://rdsdeuttarpradesh.dgt.gov.in/',
  'https://sewayojan.up.nic.in/',
]);

export const records = [
  {
    id: 'in-contract-record',
    jurisdiction: 'IN',
    recordType: 'Public record',
    schemeTrack: 'NAPS / Designated & Optional Trades',
    version: '1.0',
    title: 'Apprenticeship India Registered Contract Portal',
    authority: 'Directorate General of Training (DGT), MSDE',
    officialDisclosure:
      'Apprenticeship India hosts digital contract registration, trade details, establishment linkage, attendance status, and portal-level support channels for trade and optional-trade contracts.',
    guidanceNote:
      'Download or note your contract status privately before raising a stipend or amendment request. Do not rely on verbal assurances when portal status differs.',
    url: 'https://www.apprenticeshipindia.gov.in/',
    publishedDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessDays: 30,
    stageOrder: 1,
    nextStageId: 'in-stipend-notice',
    conflictGroup: 'portal-track-split',
    conflictNote:
      'Covers NAPS / designated & optional trades. Graduate and diploma apprentices under NATS must verify their contract on nats.education.gov.in instead.',
  },
  {
    id: 'in-nats-record',
    jurisdiction: 'IN',
    recordType: 'Public record',
    schemeTrack: 'NATS / Graduate & Diploma',
    version: '1.0',
    title: 'National Apprenticeship Training Scheme (NATS) Portal',
    authority: 'Ministry of Education — BOAT / BOPT Regional Boards',
    officialDisclosure:
      'NATS administers graduate, technician, and diploma apprenticeship contracts in coordination with regional Boards of Apprenticeship / Practical Training (SR, WR, NR, ER).',
    guidanceNote:
      'Check which regional Board governs your establishment state before sending a written enquiry or escalation.',
    url: 'https://nats.education.gov.in/',
    publishedDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessDays: 30,
    stageOrder: 1,
    nextStageId: 'in-dgt-framework',
    conflictGroup: 'portal-track-split',
    conflictNote:
      'Applies to graduate/diploma NATS tracks; trade/optional-trade contracts are governed on Apprenticeship India.',
  },
  {
    id: 'in-stipend-notice',
    jurisdiction: 'IN',
    recordType: 'Notice',
    schemeTrack: 'NAPS / Designated & Optional Trades',
    version: '1.0',
    title: 'Stipend Rules & Minimum Rate Notification Guidance',
    authority: 'Ministry of Skill Development and Entrepreneurship (MSDE)',
    officialDisclosure:
      'Official MSDE and DGT publications govern statutory minimum stipend obligations and any central government share disbursed via Direct Benefit Transfer (DBT).',
    guidanceNote:
      'Because published summaries cite different minimum-stipend bases across older rules and newer notifications, verify the currently effective gazette/portal rate for your trade and contract period. Do not assume a single figure.',
    url: 'https://www.msde.gov.in/',
    publishedDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessDays: 30,
    stageOrder: 2,
    nextStageId: 'in-dgt-framework',
    conflictGroup: 'stipend-rate-basis',
    conflictNote:
      'Conflicting public references exist between minimum-wage-percentage formulas and revised qualification-based stipend summaries. Confirm the current official notification before asserting a rate.',
  },
  {
    id: 'in-dgt-framework',
    jurisdiction: 'IN',
    recordType: 'Process stage',
    schemeTrack: 'Statutory & Escalation',
    version: '1.0',
    title: 'Apprentices Act, 1961 & Statutory Dispute Referral',
    authority: 'Directorate General of Training (DGT), MSDE',
    officialDisclosure:
      'DGT publishes the Apprentices Act framework, Apprenticeship Rules, and regional/grievance officer information. Contract disagreements are referred to the competent Apprenticeship Adviser under the statutory dispute process.',
    guidanceNote:
      'Confirm current statutory referral steps, any appeal window, and required enclosures directly with the competent Apprenticeship Adviser or Apprenticeship Council. This workspace does not adjudicate disputes.',
    url: 'https://dgt.gov.in/',
    publishedDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessDays: 60,
    stageOrder: 3,
    nextStageId: 'in-document-categories',
    conflictGroup: 'stipend-rate-basis',
    conflictNote:
      'Framework guidance must be read alongside the latest stipend amendment notification for the affected training period.',
  },
  {
    id: 'in-document-categories',
    jurisdiction: 'IN',
    recordType: 'Document category',
    schemeTrack: 'Statutory & Escalation',
    version: '1.0',
    title: 'Non-Sensitive Contract & Attendance Reconciliation Checklist',
    authority: 'Directorate General of Training (DGT), MSDE',
    officialDisclosure:
      'Dispute preparation typically compares the registered contract terms, approved attendance records, month-wise payment status, and prior written correspondence with the establishment.',
    guidanceNote:
      'Prepare a clean summary of affected months and discrepancies. Keep bank account numbers, Aadhaar numbers, passwords, and OTPs out of shared notes and public uploads.',
    url: 'https://www.apprenticeshipindia.gov.in/',
    publishedDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessDays: 60,
    stageOrder: 4,
    nextStageId: 'in-cpgrams-escalation',
  },
  {
    id: 'in-cpgrams-escalation',
    jurisdiction: 'IN',
    recordType: 'Milestone',
    schemeTrack: 'Statutory & Escalation',
    version: '1.0',
    title: 'CPGRAMS Public Grievance Escalation Milestone',
    authority: 'DARPG — Centralised Public Grievance Redress and Monitoring System',
    officialDisclosure:
      'CPGRAMS accepts administrative public grievances directed to participating Central Ministries and Departments, including MSDE/DGT, and issues a registration ID for tracking.',
    guidanceNote:
      'Use CPGRAMS only after checking portal helpdesk and regional Apprenticeship Adviser routes first, and attach only redacted, relevant correspondence on the official portal itself.',
    url: 'https://pgportal.gov.in/',
    publishedDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessDays: 30,
    stageOrder: 5,
  },
  {
    id: 'mh-rdsde-authority',
    jurisdiction: 'MH',
    recordType: 'Authority',
    schemeTrack: 'NAPS / Designated & Optional Trades',
    version: '1.0',
    title: 'RDSDE Maharashtra (Mumbai)',
    authority: 'Regional Directorate of Skill Development and Entrepreneurship — Maharashtra',
    officialDisclosure:
      'RDSDE Maharashtra oversees central vocational training and apprenticeship monitoring under the Apprentices Act in Maharashtra.',
    guidanceNote:
      'Confirm on the official site whether your establishment falls under RDSDE Maharashtra or the Western Region Board (NATS) before writing.',
    url: 'https://rdsdemaharashtra.dgt.gov.in/',
    publishedDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessDays: 30,
    stageOrder: 1,
    nextStageId: 'mh-dvet-grievance',
  },
  {
    id: 'mh-dvet-grievance',
    jurisdiction: 'MH',
    recordType: 'Process stage',
    schemeTrack: 'Statutory & Escalation',
    version: '1.0',
    title: 'DVET Maharashtra Grievance Redressal Portal',
    authority: 'Directorate of Vocational Education and Training (DVET), Maharashtra',
    officialDisclosure:
      'DVET Maharashtra provides a dedicated grievance redressal portal for vocational training and institute-level queries within Maharashtra.',
    guidanceNote:
      'Use this channel for DVET-administered vocational/state issues. Record the acknowledgement reference privately without storing portal passwords here.',
    url: 'https://grievanceredressal.dvet.gov.in/',
    publishedDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessDays: 30,
    stageOrder: 2,
    nextStageId: 'mh-mahaswayam-notice',
    conflictGroup: 'mh-scheme-routing',
    conflictNote:
      'State DVET grievance routing is distinct from central NAPS/NATS portal ticketing. Verify which scheme issued your contract.',
  },
  {
    id: 'mh-mahaswayam-notice',
    jurisdiction: 'MH',
    recordType: 'Notice',
    schemeTrack: 'NAPS / Designated & Optional Trades',
    version: '1.0',
    title: 'Mahaswayam State Employment & Skill Portal',
    authority: 'Department of Skill, Employment, Entrepreneurship and Innovation, Maharashtra',
    officialDisclosure:
      'Mahaswayam hosts state-level skill, employment, and apprenticeship programme notices and helpdesk details for Maharashtra.',
    guidanceNote:
      'Cross-check whether your stipend concern belongs to a state-sponsored programme on Mahaswayam or a statutory contract registered on Apprenticeship India.',
    url: 'https://mahaswayam.gov.in/',
    publishedDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessDays: 30,
    stageOrder: 3,
    conflictGroup: 'mh-scheme-routing',
    conflictNote:
      'State programme notices on Mahaswayam may follow different disbursement workflows than central DBT stipend support.',
  },
  {
    id: 'tn-rdsde-authority',
    jurisdiction: 'TN',
    recordType: 'Authority',
    schemeTrack: 'NAPS / Designated & Optional Trades',
    version: '1.0',
    title: 'RDSDE Tamil Nadu (Chennai)',
    authority: 'Regional Directorate of Skill Development and Entrepreneurship — Tamil Nadu',
    officialDisclosure:
      'RDSDE Tamil Nadu acts as the regional field office linking DGT, state administration, ITIs, and industries for apprenticeship implementation in Tamil Nadu.',
    guidanceNote:
      'Check published notices and official contact paths on the RDSDE portal before sending formal representations.',
    url: 'https://www.rdsdetamilnadu.dgt.gov.in/',
    publishedDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessDays: 30,
    stageOrder: 1,
    nextStageId: 'tn-nats-sr-record',
  },
  {
    id: 'tn-nats-sr-record',
    jurisdiction: 'TN',
    recordType: 'Public record',
    schemeTrack: 'NATS / Graduate & Diploma',
    version: '1.0',
    title: 'NATS Portal — Southern Region Apprenticeship Contracts',
    authority: 'Ministry of Education — BOAT (Southern Region) via NATS',
    officialDisclosure:
      'Graduate and diploma apprenticeship contracts in Tamil Nadu are administered through the NATS portal in coordination with the Southern Region Board.',
    guidanceNote:
      'Keep your contract reference private and confirm the active grievance procedure inside the NATS portal for Southern Region establishments.',
    url: 'https://nats.education.gov.in/',
    publishedDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessDays: 30,
    stageOrder: 2,
  },
  {
    id: 'ka-rdsde-authority',
    jurisdiction: 'KA',
    recordType: 'Authority',
    schemeTrack: 'NAPS / Designated & Optional Trades',
    version: '1.0',
    title: 'RDSDE Karnataka (Bengaluru)',
    authority: 'Regional Directorate of Skill Development and Entrepreneurship — Karnataka',
    officialDisclosure:
      'RDSDE Karnataka coordinates and monitors skill and apprenticeship training in Karnataka, with the Regional Director serving in the Regional Apprenticeship Adviser capacity under the Apprentices Act.',
    guidanceNote:
      'Request written attendance and stipend reconciliation from the establishment first, then review official escalation guidance published by RDSDE Karnataka.',
    url: 'https://rdsdekarnataka.dgt.gov.in/',
    publishedDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessDays: 30,
    stageOrder: 1,
    nextStageId: 'ka-document-milestone',
  },
  {
    id: 'ka-document-milestone',
    jurisdiction: 'KA',
    recordType: 'Milestone',
    schemeTrack: 'Statutory & Escalation',
    version: '1.0',
    title: 'Karnataka Follow-Up & Regional Adviser Referral Milestone',
    authority: 'Directorate General of Training (DGT), MSDE',
    officialDisclosure:
      'Unresolved apprenticeship contract or stipend disputes can be documented for referral to the competent Regional Apprenticeship Adviser or escalated via DGT/CPGRAMS channels where applicable.',
    guidanceNote:
      'Confirm any deadlines, required enclosures, and hearing procedures directly with the competent authority; no deadline is assumed here.',
    url: 'https://dgt.gov.in/',
    publishedDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessDays: 60,
    stageOrder: 2,
  },
  {
    id: 'up-rdsde-authority',
    jurisdiction: 'UP',
    recordType: 'Authority',
    schemeTrack: 'NAPS / Designated & Optional Trades',
    version: '1.0',
    title: 'RDSDE Uttar Pradesh (Kanpur)',
    authority: 'Regional Directorate of Skill Development and Entrepreneurship — Uttar Pradesh',
    officialDisclosure:
      'RDSDE Uttar Pradesh (Kanpur) oversees vocational training, ITIs, and central apprenticeship monitoring within Uttar Pradesh.',
    guidanceNote:
      'Verify your contract track and establishment registration before preparing a formal enquiry to RDSDE Uttar Pradesh.',
    url: 'https://rdsdeuttarpradesh.dgt.gov.in/',
    publishedDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessDays: 30,
    stageOrder: 1,
    nextStageId: 'up-sewayojan-notice',
  },
  {
    id: 'up-sewayojan-notice',
    jurisdiction: 'UP',
    recordType: 'Notice',
    schemeTrack: 'NAPS / Designated & Optional Trades',
    version: '1.0',
    title: 'Sewayojan Portal — Apprenticeship Listings & Compliance Notices',
    authority: 'Directorate of Training and Employment, Uttar Pradesh',
    officialDisclosure:
      'Sewayojan lists employment fairs, apprenticeship openings, and employment-service notices relevant to Uttar Pradesh candidates.',
    guidanceNote:
      'A listing notice does not replace a registered apprenticeship contract. Confirm contract registration on Apprenticeship India or NATS before disputing terms.',
    url: 'https://sewayojan.up.nic.in/',
    publishedDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessDays: 30,
    stageOrder: 2,
    conflictGroup: 'up-listing-vs-contract',
    conflictNote:
      'State listing portals announce opportunities, while statutory contract/stipend rights depend on the registered contract on Apprenticeship India or NATS.',
  },
];

export const correctionReasons = [
  'Broken link',
  'Stale or outdated guidance',
  'Conflicting official information',
  'Wrong jurisdiction or authority',
  'Date or version mismatch',
];

export const moderationActions = {
  approve: 'approved',
  reject: 'rejected',
  revise: 'revise',
  retire: 'retired',
};

export const todayIso = () => new Date().toISOString().slice(0, 10);

export function isValidIsoDate(value) {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  );
}

export function isTrustedOfficialUrl(urlString) {
  try {
    const parsed = new URL(urlString);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return false;
    return allowedOfficialUrls.includes(urlString);
  } catch {
    return false;
  }
}

export function indexRecords(rows) {
  if (!Array.isArray(rows)) throw new Error('Catalogue must be an array.');
  const map = new Map();

  for (const row of rows) {
    if (!row || typeof row !== 'object') throw new Error('Invalid catalogue entry.');
    if (
      !/^[a-z]{2}-[a-z0-9-]+$/.test(row.id || '') ||
      !Object.hasOwn(jurisdictions, row.jurisdiction) ||
      !row.id.startsWith(`${row.jurisdiction.toLowerCase()}-`) ||
      !recordTypes.includes(row.recordType) ||
      !schemeTracks.includes(row.schemeTrack) ||
      typeof row.version !== 'string' ||
      !row.version.trim() ||
      ![row.title, row.authority, row.officialDisclosure, row.guidanceNote, row.url].every(
        (v) => typeof v === 'string' && v.trim().length > 0,
      ) ||
      !Number.isInteger(row.freshnessDays) ||
      row.freshnessDays < 1 ||
      !isValidIsoDate(row.lastVerifiedDate) ||
      (row.publishedDate !== null &&
        (!isValidIsoDate(row.publishedDate) || row.publishedDate > row.lastVerifiedDate)) ||
      (row.effectiveDate !== null &&
        (!isValidIsoDate(row.effectiveDate) || row.effectiveDate > row.lastVerifiedDate)) ||
      !isTrustedOfficialUrl(row.url)
    ) {
      throw new Error(`Invalid source record: ${row?.id || 'unknown'}`);
    }

    const prior = map.get(row.id);
    if (prior && JSON.stringify(prior) !== JSON.stringify(row)) {
      throw new Error(`Conflicting duplicate source ID: ${row.id}`);
    }
    map.set(row.id, row);
  }

  for (const row of map.values()) {
    if (row.nextStageId !== undefined) {
      const target = map.get(row.nextStageId);
      if (!target || target.id === row.id || target.jurisdiction !== row.jurisdiction) {
        throw new Error(`Invalid stage transition from ${row.id} to ${row.nextStageId}`);
      }
    }
  }

  return [...map.values()].sort(
    (a, b) =>
      a.jurisdiction.localeCompare(b.jurisdiction, 'en') ||
      (a.stageOrder ?? 99) - (b.stageOrder ?? 99) ||
      a.id.localeCompare(b.id, 'en'),
  );
}

export function detectCatalogConflicts(rows) {
  const groups = new Map();
  for (const row of rows) {
    if (!row.conflictGroup) continue;
    if (!groups.has(row.conflictGroup)) groups.set(row.conflictGroup, []);
    groups.get(row.conflictGroup).push(row.id);
  }
  return groups;
}

export function assessFreshness(row, reviewEntry, referenceDay = todayIso()) {
  const decision = reviewEntry?.state || null;
  const hasConflict = Boolean(row.conflictGroup || row.conflictNote);

  if (decision === 'retired') {
    return {
      state: 'retired',
      label: 'Retired — do not rely on this source',
      isStale: false,
      isConflicting: hasConflict,
      isUnavailable: false,
      isRetired: true,
    };
  }

  if (!isValidIsoDate(row.lastVerifiedDate) || !isValidIsoDate(referenceDay) || row.lastVerifiedDate > referenceDay) {
    return {
      state: 'invalid-date',
      label: 'Unverified date — confirm directly with authority',
      isStale: true,
      isConflicting: hasConflict,
      isUnavailable: true,
      isRetired: false,
    };
  }

  const ageMs = Date.parse(referenceDay) - Date.parse(row.lastVerifiedDate);
  const isStale = ageMs >= row.freshnessDays * 86400000;
  const isDisputed = decision === 'pending' || decision === 'revise';

  if (isStale) {
    return {
      state: isDisputed ? 'stale-disputed' : 'stale',
      label: isDisputed
        ? 'Stale · Disputed · Confirm with authority'
        : 'Stale · Confirm with authority',
      isStale: true,
      isConflicting: hasConflict || isDisputed,
      isUnavailable: false,
      isRetired: false,
    };
  }

  if (decision === 'pending') {
    return {
      state: 'pending',
      label: 'Correction reported · Unverified pending review',
      isStale: false,
      isConflicting: true,
      isUnavailable: false,
      isRetired: false,
    };
  }

  if (decision === 'revise') {
    return {
      state: 'revise',
      label: 'Correction required · Review in progress',
      isStale: false,
      isConflicting: true,
      isUnavailable: false,
      isRetired: false,
    };
  }

  if (decision === 'rejected') {
    return {
      state: 'rejected',
      label: 'Report closed · Verify original source',
      isStale: false,
      isConflicting: hasConflict,
      isUnavailable: false,
      isRetired: false,
    };
  }

  if (decision === 'approved') {
    return {
      state: hasConflict ? 'approved-conflict' : 'approved',
      label: hasConflict
        ? 'Source checked · Overlap / conflict noted'
        : 'Source checked',
      isStale: false,
      isConflicting: hasConflict,
      isUnavailable: false,
      isRetired: false,
    };
  }

  return {
    state: 'unverified',
    label: hasConflict
      ? 'Live review unavailable · Overlap / conflict noted'
      : 'Live review unavailable · Confirm directly',
    isStale: false,
    isConflicting: hasConflict,
    isUnavailable: true,
    isRetired: false,
  };
}

export function searchCatalog(
  rows,
  {
    jurisdiction = '',
    recordType = '',
    schemeTrack = '',
    freshness = '',
    query = '',
    reviews = {},
    referenceDay = todayIso(),
  } = {},
) {
  if (jurisdiction === 'unavailable') return [];

  const tokens = query
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  return rows.filter((row) => {
    if (jurisdiction && row.jurisdiction !== jurisdiction) return false;
    if (recordType && row.recordType !== recordType) return false;
    if (schemeTrack && row.schemeTrack !== schemeTrack) return false;

    const assessment = assessFreshness(row, reviews[row.id], referenceDay);
    if (freshness === 'stale' && !assessment.isStale) return false;
    if (freshness === 'conflicting' && !assessment.isConflicting) return false;
    if (freshness === 'checked' && !['approved', 'approved-conflict'].includes(assessment.state)) {
      return false;
    }
    if (freshness === 'needs-review' && !['pending', 'revise'].includes(reviews[row.id]?.state)) {
      return false;
    }

    if (!tokens.length) return true;

    const haystack = [
      row.id,
      row.title,
      row.authority,
      row.recordType,
      row.schemeTrack,
      row.officialDisclosure,
      row.guidanceNote,
      row.conflictNote || '',
      row.jurisdiction,
      jurisdictions[row.jurisdiction],
      row.url,
      'apprenticeship stipend contract dispute grievance',
    ]
      .join(' ')
      .toLowerCase();

    return tokens.every((token) => haystack.includes(token));
  });
}

export function formatCitation(row, assessment) {
  return [
    row.id,
    `v${row.version}`,
    row.title,
    row.authority,
    jurisdictions[row.jurisdiction],
    row.url,
    `Published: ${row.publishedDate || 'Date unavailable'}`,
    `Effective: ${row.effectiveDate || 'Date unavailable'}`,
    `Last verified: ${row.lastVerifiedDate}`,
    assessment.label,
  ].join(' · ');
}
