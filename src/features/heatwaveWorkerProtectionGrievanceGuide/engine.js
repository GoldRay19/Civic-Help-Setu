/**
 * Deterministic routing, freshness evaluation, filtering, and redacted-draft engine (#7323).
 * Zero network calls; never invents missing fees, deadlines, live weather, or complaint statuses.
 */

import {
  EVIDENCE_CHECKLISTS,
  FOLLOW_UP_STAGES,
  ISSUE_CATEGORIES,
  JURISDICTION_PROFILES,
  LOCAL_BODY_TYPES,
  RULE_PROVENANCE_RECORDS,
  VERIFIED_NATIONAL_RESOURCES,
  WORKER_SETTINGS,
} from './catalog.js';
import { maskTicketCode, redactSensitiveText } from './privacy.js';
import { isRealIsoDate } from './schema.js';

export const DEFAULT_REFERENCE_DATE = '2026-12-29';

export function getDaysSince(isoDate, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!isRealIsoDate(isoDate) || !isRealIsoDate(referenceDate)) return null;
  const [iy, im, id] = isoDate.split('-').map(Number);
  const [ry, rm, rd] = referenceDate.split('-').map(Number);
  const diffMs = Date.UTC(ry, rm - 1, rd) - Date.UTC(iy, im - 1, id);
  return Math.floor(diffMs / 86_400_000);
}

export function evaluateRecordFreshness(record, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!record || typeof record !== 'object') {
    return { effectiveStatus: 'incomplete', ageDays: null, isStale: false };
  }

  // Explicit non-current states are always preserved transparently.
  if (['conflicting', 'incomplete', 'unavailable', 'superseded', 'outdated'].includes(record.status)) {
    return {
      effectiveStatus: record.status,
      ageDays: getDaysSince(record.lastVerified, referenceDate),
      isStale: record.status === 'outdated' || record.status === 'superseded',
    };
  }

  if (!record.lastVerified) {
    return { effectiveStatus: 'incomplete', ageDays: null, isStale: false };
  }

  const ageDays = getDaysSince(record.lastVerified, referenceDate);
  if (ageDays === null) {
    return { effectiveStatus: 'incomplete', ageDays: null, isStale: false };
  }
  const maxAge = typeof record.maxAgeDays === 'number' && record.maxAgeDays > 0 ? record.maxAgeDays : 90;
  if (ageDays > maxAge) {
    return { effectiveStatus: 'outdated', ageDays, isStale: true };
  }
  return { effectiveStatus: 'current', ageDays, isStale: false };
}

export function resolveJurisdictionProfile(stateCode) {
  const code = String(stateCode || 'OTHER').trim().toUpperCase();
  const match = JURISDICTION_PROFILES.find((item) => item.stateCode === code);
  if (match) {
    return { found: true, isFallback: false, profile: match };
  }
  return {
    found: false,
    isFallback: true,
    profile: {
      stateCode: 'OTHER',
      stateName: 'Other / Unlisted State or UT',
      lastVerified: '2026-12-26',
      labourAuthority: 'Use the CLC State Labour Departments Directory to locate your State/UT Labour Department',
      municipalAuthority: 'Your local Municipal Corporation, Municipality (ULB), or Gram Panchayat',
      districtAuthority: 'District Magistrate / District Disaster Management Authority (DDMA)',
      links: [
        {
          label: 'CLC State Labour Departments Directory',
          authority: 'Chief Labour Commissioner (Central)',
          tier: 'central',
          kind: 'labour',
          url: 'https://clc.gov.in/state-labour-departments/',
          lastVerified: '2026-12-26',
        },
        {
          label: 'MoLE SAMADHAN Portal (State Routing)',
          authority: 'Ministry of Labour & Employment',
          tier: 'central',
          kind: 'labour',
          url: 'https://apps.labour.gov.in/state-samadhan/',
          lastVerified: '2026-12-26',
        },
        {
          label: 'NDMA Heat Wave Guidelines',
          authority: 'NDMA',
          tier: 'central',
          kind: 'disaster',
          url: 'https://ndma.gov.in/Natural-Hazards/Heat-Wave',
          lastVerified: '2026-12-26',
        },
        {
          label: 'CPGRAMS Central Public Grievance Portal',
          authority: 'DARPG',
          tier: 'central',
          kind: 'grievance',
          url: 'https://pgportal.gov.in/',
          lastVerified: '2026-12-25',
        },
      ],
      escalationNote: {
        en: 'This state/UT is not yet individually profiled here. Verify local municipal/labour links directly via the CLC Directory and MoLE SAMADHAN rather than relying on guessed contacts.',
        hi: 'यह राज्य/केंद्र शासित प्रदेश अभी अलग से सूचीबद्ध नहीं है। अनुमानित संपर्क के बजाय CLC निर्देशिका और MoLE SAMADHAN से सीधे आधिकारिक लिंक सत्यापित करें।',
      },
    },
  };
}

export function buildRoutingPlan({
  category = 'missing_drinking_water',
  workerSetting = 'construction_site',
  stateCode = 'OTHER',
  localBodyType = 'municipal_corporation',
  retaliationConcern = false,
  isEmergencyNow = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const safeCategory = ISSUE_CATEGORIES[category] ? category : 'missing_drinking_water';
  const safeSetting = WORKER_SETTINGS[workerSetting] ? workerSetting : 'construction_site';
  const safeLocalBody = LOCAL_BODY_TYPES[localBodyType] ? localBodyType : 'unsure';

  const catInfo = ISSUE_CATEGORIES[safeCategory];
  const settingInfo = WORKER_SETTINGS[safeSetting];
  const jurisdiction = resolveJurisdictionProfile(stateCode);
  const { profile } = jurisdiction;

  const recommendedLinks = [];
  const seenUrls = new Set();
  const pushLink = (link) => {
    if (!link || !link.url || seenUrls.has(link.url)) return;
    seenUrls.add(link.url);
    recommendedLinks.push(link);
  };

  // Prioritize jurisdiction links based on category + worker setting
  const wantLabour =
    catInfo.primaryAuthorityType === 'labour' ||
    catInfo.primaryAuthorityType === 'dual' ||
    retaliationConcern ||
    safeSetting === 'construction_site' ||
    safeSetting === 'factory_industrial' ||
    safeSetting === 'unorganised_gig';
  const wantMunicipal =
    catInfo.primaryAuthorityType === 'municipal' ||
    catInfo.primaryAuthorityType === 'dual' ||
    safeSetting === 'municipal_sanitation' ||
    safeSetting === 'public_visitor';

  if (wantLabour) {
    profile.links.filter((l) => l.kind === 'labour' || (safeSetting === 'construction_site' && l.kind === 'bocw')).forEach(pushLink);
  }
  if (wantMunicipal) {
    profile.links.filter((l) => l.kind === 'municipal' || l.kind === 'water' || l.kind === 'disaster').forEach(pushLink);
  }
  // Remaining jurisdiction links (general grievance, health, etc.)
  profile.links.forEach(pushLink);

  // Add targeted verified central links based on branching
  if (safeSetting === 'construction_site') {
    pushLink({
      label: 'MoLE BOCW Welfare Board Portal',
      authority: 'Ministry of Labour & Employment',
      tier: 'central',
      kind: 'bocw',
      url: 'https://apps.labour.gov.in/bocw/',
      lastVerified: '2026-12-26',
    });
  }
  if (safeSetting === 'factory_industrial') {
    pushLink({
      label: 'DGFASLI Occupational Safety & Health Portal',
      authority: 'DGFASLI',
      tier: 'central',
      kind: 'labour',
      url: 'https://dgfasli.gov.in/',
      lastVerified: '2026-12-26',
    });
  }
  if (safeSetting === 'unorganised_gig') {
    pushLink({
      label: 'e-Shram Grievance Management System',
      authority: 'Ministry of Labour & Employment (e-Shram)',
      tier: 'central',
      kind: 'labour',
      url: 'https://gms.eshram.gov.in/',
      lastVerified: '2026-12-26',
    });
  }
  if (safeSetting === 'rural_public_works' || safeLocalBody === 'gram_panchayat') {
    pushLink({
      label: 'MGNREGA Social Audit Reports Portal',
      authority: 'Ministry of Rural Development',
      tier: 'central',
      kind: 'municipal',
      url: 'https://mnregaweb4.nic.in/netnrega/SocialAudit/SA_Reports.aspx?lcheck=eng',
      lastVerified: '2026-12-26',
    });
  }
  if (wantLabour) {
    pushLink({
      label: 'MoLE SAMADHAN Portal (State Routing)',
      authority: 'Ministry of Labour & Employment',
      tier: 'central',
      kind: 'labour',
      url: 'https://apps.labour.gov.in/state-samadhan/',
      lastVerified: '2026-12-26',
    });
    pushLink({
      label: 'CLC State Labour Departments Directory',
      authority: 'Chief Labour Commissioner (Central)',
      tier: 'central',
      kind: 'labour',
      url: 'https://clc.gov.in/state-labour-departments/',
      lastVerified: '2026-12-26',
    });
  }
  pushLink({
    label: 'NDMA Heat Wave Guidelines',
    authority: 'NDMA',
    tier: 'central',
    kind: 'disaster',
    url: 'https://ndma.gov.in/Natural-Hazards/Heat-Wave',
    lastVerified: '2026-12-26',
  });
  pushLink({
    label: 'IMD District-Wise Weather & Heat Nowcast',
    authority: 'IMD',
    tier: 'central',
    kind: 'disaster',
    url: 'https://mausam.imd.gov.in/responsive/districtWiseNowcastGIS.php',
    lastVerified: '2026-12-26',
  });
  pushLink({
    label: 'CPGRAMS Central Public Grievance Portal',
    authority: 'DARPG',
    tier: 'central',
    kind: 'grievance',
    url: 'https://pgportal.gov.in/',
    lastVerified: '2026-12-25',
  });

  // Collect matching provenance records (including transparent demo edge cases for that state/category)
  const matchingRecords = RULE_PROVENANCE_RECORDS.filter(
    (rec) =>
      (rec.stateCode === 'ALL' || rec.stateCode === profile.stateCode) &&
      (rec.category === safeCategory || rec.origin === 'official_reference'),
  ).map((rec) => ({
    ...rec,
    freshness: evaluateRecordFreshness(rec, referenceDate),
  }));

  const warnings = [];
  if (isEmergencyNow) {
    warnings.push({
      code: 'emergency_first',
      severity: 'critical',
      en: 'Possible medical emergency selected: Call 112 or 108 immediately. Do NOT delay care to submit a complaint.',
      hi: 'संभावित चिकित्सा आपातकाल चुना गया है: तुरंत 112 या 108 पर कॉल करें। शिकायत दर्ज करने के लिए इलाज में देरी न करें।',
    });
  }
  if (retaliationConcern || safeCategory === 'retaliation_wage_risk') {
    warnings.push({
      code: 'retaliation_protection',
      severity: 'warning',
      en: 'Retaliation / wage-cut concern flagged: Consider documenting incidents privately offline and checking whether a worker union, legal-aid desk, or official state labour office supports confidential/collective inquiries. This guide does not store identities or submit reports.',
      hi: 'प्रतिशोध / वेतन-कटौती जोखिम: घटनाओं को निजी रूप से ऑफलाइन दर्ज करें और श्रमिक संघ, कानूनी सहायता या राज्य श्रम कार्यालय से गोपनीय/सामूहिक शिकायत विकल्प पूछें। यह गाइड पहचान संग्रहीत नहीं करती।',
    });
  }
  if (jurisdiction.isFallback) {
    warnings.push({
      code: 'unlisted_jurisdiction',
      severity: 'info',
      en: 'Selected state/UT is not yet individually profiled. Showing verified Central fallback portals only — no local numbers or fees are invented.',
      hi: 'चयनित राज्य/केंद्र शासित प्रदेश की अलग प्रोफ़ाइल अभी नहीं है। केवल सत्यापित केंद्रीय पोर्टल दिखाए जा रहे हैं — कोई स्थानीय नंबर या शुल्क गढ़ा नहीं गया है।',
    });
  }
  if (safeLocalBody === 'unsure') {
    warnings.push({
      code: 'unsure_local_body',
      severity: 'info',
      en: 'Not sure of your local body? Check whether your area falls under a Municipal Corporation, Nagar Palika/ULB, or Gram Panchayat before filing a facility complaint.',
      hi: 'स्थानीय निकाय स्पष्ट नहीं है? शिकायत से पहले जाँच लें कि आपका क्षेत्र नगर निगम, नगर पालिका या ग्राम पंचायत में आता है।',
    });
  }

  return {
    category: catInfo,
    workerSetting: settingInfo,
    localBody: LOCAL_BODY_TYPES[safeLocalBody],
    jurisdiction: profile,
    isFallback: jurisdiction.isFallback,
    primaryPath: retaliationConcern
      ? 'labour'
      : catInfo.primaryAuthorityType,
    feeStatus: catInfo.feeStatus,
    deadlineStatus: catInfo.deadlineStatus,
    recommendedLinks,
    checklist: EVIDENCE_CHECKLISTS[safeCategory] || [],
    followUpStages: FOLLOW_UP_STAGES,
    matchingRecords,
    warnings,
    lastVerified: profile.lastVerified,
  };
}

export function filterResources({ query = '', tier = 'all' } = {}) {
  const needle = String(query || '').trim().toLowerCase();
  return VERIFIED_NATIONAL_RESOURCES.filter((res) => {
    if (tier !== 'all' && res.tier !== tier) return false;
    if (!needle) return true;
    const hay = `${res.title.en} ${res.title.hi} ${res.authority} ${res.geography} ${res.summary.en}`.toLowerCase();
    return hay.includes(needle);
  });
}

export function filterProvenanceRecords({
  status = 'all',
  origin = 'all',
  query = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const needle = String(query || '').trim().toLowerCase();
  return RULE_PROVENANCE_RECORDS.map((rec) => ({
    ...rec,
    freshness: evaluateRecordFreshness(rec, referenceDate),
  })).filter((rec) => {
    if (origin !== 'all' && rec.origin !== origin) return false;
    if (status !== 'all' && rec.freshness.effectiveStatus !== status) return false;
    if (!needle) return true;
    const hay = `${rec.id} ${rec.title.en} ${rec.title.hi} ${rec.authority} ${rec.stateCode} ${rec.note.en}`.toLowerCase();
    return hay.includes(needle);
  });
}

export function buildRedactedDraftSummary({
  category,
  workerSetting,
  stateCode,
  wardOrLandmark = '',
  summaryText = '',
  ticketRef = '',
  checkedChecklistIds = [],
} = {}) {
  const plan = buildRoutingPlan({ category, workerSetting, stateCode });
  const safeWard = redactSensitiveText(wardOrLandmark, { max: 160 });
  const safeText = redactSensitiveText(summaryText, { max: 1200 });
  const maskedTicket = maskTicketCode(ticketRef);

  const lines = [
    'Heatwave Public Facility & Worker Protection — Personal Preparation Draft',
    '(Informational only — NOT submitted to any government portal by Civic Help Setu)',
    `Jurisdiction: ${plan.jurisdiction.stateName} (${plan.jurisdiction.stateCode})`,
    `Issue Category: ${plan.category.en}`,
    `Setting: ${plan.workerSetting.en}`,
    `Checklist items marked ready: ${Array.isArray(checkedChecklistIds) ? checkedChecklistIds.length : 0}/${plan.checklist.length}`,
  ];
  if (safeWard) lines.push(`Area / Ward / Landmark (redacted): ${safeWard}`);
  if (maskedTicket) lines.push(`Reference Ticket (masked): ${maskedTicket}`);
  if (safeText) {
    lines.push('Factual Notes (redacted):');
    lines.push(safeText);
  }
  lines.push(`Primary Escalation Path: ${plan.jurisdiction.escalationNote.en}`);
  lines.push(`Fee / Deadline Status: Not confirmed in this guide — verify on the official issuing portal.`);
  lines.push(`Last Verified Reference Date: ${plan.lastVerified}`);
  return lines.join('\n');
}
