import { safeHttpUrl } from '../../utils/safeContent';

export const CATALOG_SCHEMA_VERSION = 1;

export const ALLOWED_CHANNEL_TYPES = [
  'immediate_relief',
  'ex_gratia',
  'insurance',
  'other_compensation',
];

export const PATHWAY_IDS = [
  'flood',
  'fire',
  'storm',
  'crop_damage',
  'dwelling_damage',
];

export const COMPENSATION_CHANNELS = [
  {
    id: 'immediate_relief',
    label: 'Immediate Relief & Essential Support',
    category: 'government',
    payerKind: 'Government / District Administration',
    description:
      'Emergency shelter, dry rations, drinking water, clothing, utensils, and urgent safety assistance notified during or right after a disaster.',
    keyDistinction:
      'Short-term humanitarian relief managed by district administration or disaster response authorities. It does not calculate or replace long-term damage compensation or private insurance claims.',
    officialVerification:
      'Confirm camp lists, supply schedules, and temporary assistance notices directly with your district control room or tehsil office.',
    grievanceChannel: 'District Control Room / SDM / District Magistrate Grievance Cell',
  },
  {
    id: 'ex_gratia',
    label: 'Ex-Gratia & Government Disaster Assistance',
    category: 'government',
    payerKind: 'State / UT Government (SDRF / NDRF framework)',
    description:
      'Event-specific relief assistance notified through government orders for qualifying losses such as dwelling damage, crop loss, or livelihood disruption.',
    keyDistinction:
      'Governed strictly by official State/UT and district notifications, eligibility criteria, and survey verification. It is not a private insurance contract, and this tool never calculates or promises an amount.',
    officialVerification:
      'Read the exact operative government order (GO) and its effective date published for your district and disaster event.',
    grievanceChannel: 'District Collector / State Relief Commissioner / CPGRAMS (pgportal.gov.in)',
  },
  {
    id: 'insurance',
    label: 'Insurance Claims (Crop / Property / Fire)',
    category: 'insurance',
    payerKind: 'Private or Public-Sector Insurer (IRDAI-regulated)',
    description:
      'Contractual claims filed under Pradhan Mantri Fasal Bima Yojana (PMFBY), home/dwelling insurance, fire insurance, or commercial property policies.',
    keyDistinction:
      'Separate from government relief and ex-gratia aid. Coverage, deductibles, intimation windows, and surveyor assessments are governed by your policy terms and insurer guidelines, not district relief orders.',
    officialVerification:
      'Verify policy status, claim intimation window, and surveyor assignment directly with your insurer or official PMFBY portal.',
    grievanceChannel:
      'Insurer Grievance Redressal Officer → IRDAI Bima Bharosa (irdai.gov.in) / Insurance Ombudsman',
  },
  {
    id: 'other_compensation',
    label: 'Other Statutory / Sectoral Compensation',
    category: 'other',
    payerKind: 'Municipal, Utility, Welfare Board, or Statutory Body',
    description:
      'Separate schemes such as welfare board aid (construction/labour boards), utility-related damage enquiries, municipal relief programmes, or statutory compensation routes.',
    keyDistinction:
      'Operates under distinct legislation, registration requirements, and offices. Confirm whether claiming under one channel affects disclosure requirements in another.',
    officialVerification:
      'Check the specific welfare board, municipal body, or statutory authority order applicable to your district.',
    grievanceChannel: 'Respective Board / Department Nodal Officer or Statutory Appellate Authority',
  },
];

export const DISTRICT_OPTIONS = [
  { id: 'UP-PRAYAGRAJ', stateCode: 'UP', stateName: 'Uttar Pradesh', districtName: 'Prayagraj' },
  { id: 'UP-GORAKHPUR', stateCode: 'UP', stateName: 'Uttar Pradesh', districtName: 'Gorakhpur' },
  { id: 'UP-VARANASI', stateCode: 'UP', stateName: 'Uttar Pradesh', districtName: 'Varanasi' },
  { id: 'DL-CENTRAL', stateCode: 'DL', stateName: 'Delhi (NCT)', districtName: 'Central Delhi' },
  { id: 'DL-EAST', stateCode: 'DL', stateName: 'Delhi (NCT)', districtName: 'East Delhi' },
  { id: 'DL-NORTHEAST', stateCode: 'DL', stateName: 'Delhi (NCT)', districtName: 'North East Delhi' },
  { id: 'MH-PUNE', stateCode: 'MH', stateName: 'Maharashtra', districtName: 'Pune' },
  { id: 'MH-KOLHAPUR', stateCode: 'MH', stateName: 'Maharashtra', districtName: 'Kolhapur' },
  { id: 'MH-THANE', stateCode: 'MH', stateName: 'Maharashtra', districtName: 'Thane' },
  { id: 'OD-PURI', stateCode: 'OD', stateName: 'Odisha', districtName: 'Puri' },
  { id: 'OD-CUTTACK', stateCode: 'OD', stateName: 'Odisha', districtName: 'Cuttack' },
  { id: 'OD-KENDRAPARA', stateCode: 'OD', stateName: 'Odisha', districtName: 'Kendrapara' },
  { id: 'OTHER', stateCode: 'IN', stateName: 'Other State / UT', districtName: 'Other / Unlisted District' },
];

export const SOURCE_RECORDS = [
  {
    id: 'in-mha-ndmindia',
    authority: 'Disaster Management Division, Ministry of Home Affairs (GoI)',
    jurisdiction: 'All India (Framework)',
    stateCode: 'IN',
    districtScope: ['*'],
    channelType: 'ex_gratia',
    pathways: ['flood', 'fire', 'storm', 'crop_damage', 'dwelling_damage'],
    schemeOrderRef: 'MHA-DM-SDRF-FRAMEWORK-2026',
    schemeVersion: 2,
    supersedesOrderRef: 'MHA-DM-SDRF-FRAMEWORK-2022',
    orderChangeSummary:
      'Updated framework reference highlighting written deficiency notice tracking and clear separation from private insurance claims. Confirm operative State/UT amounts and conditions directly in your state notification.',
    revisedAddedDocs: ['written_deficiency_reply'],
    effectiveDate: '2026-04-01',
    lastVerified: '2026-12-20',
    maxAgeDays: 90,
    url: 'https://ndmindia.mha.gov.in/',
    portalLabel: 'MHA Disaster Management Division',
    guidanceNote:
      'National framework reference for SDRF/NDRF norms. Individual applications and eligibility are decided exclusively by the State/UT Disaster Management Authority and District Administration.',
    grievanceRoute: 'Escalate via District Collector / State Relief Commissioner, then CPGRAMS if unresolved.',
    grievanceUrl: 'https://pgportal.gov.in/',
    isGovernment: true,
  },
  {
    id: 'in-ndma-guidelines',
    authority: 'National Disaster Management Authority (NDMA)',
    jurisdiction: 'All India (Preparedness & Alerts)',
    stateCode: 'IN',
    districtScope: ['*'],
    channelType: 'immediate_relief',
    pathways: ['flood', 'fire', 'storm', 'dwelling_damage'],
    schemeOrderRef: 'NDMA-GUIDANCE-2026',
    schemeVersion: 1,
    supersedesOrderRef: null,
    orderChangeSummary: null,
    revisedAddedDocs: [],
    effectiveDate: '2026-01-15',
    lastVerified: '2026-12-20',
    maxAgeDays: 90,
    url: 'https://ndma.gov.in/',
    portalLabel: 'NDMA Official Portal',
    guidanceNote:
      'Published disaster management guidelines and official safety advisories. Check SACHET alerts (sachet.ndma.gov.in) for district-level emergency notifications.',
    grievanceRoute: 'For immediate shelter or essential relief issues, contact the District Control Room / 112.',
    grievanceUrl: 'https://sachet.ndma.gov.in/',
    isGovernment: true,
  },
  {
    id: 'up-rahat-commissioner',
    authority: 'Office of the Relief Commissioner, Uttar Pradesh',
    jurisdiction: 'Uttar Pradesh (Districts via DM / Tehsil)',
    stateCode: 'UP',
    districtScope: ['UP-PRAYAGRAJ', 'UP-GORAKHPUR', 'UP-VARANASI'],
    channelType: 'ex_gratia',
    pathways: ['flood', 'fire', 'storm', 'crop_damage', 'dwelling_damage'],
    schemeOrderRef: 'UP-RAHAT-ORDER-2026-R2',
    schemeVersion: 2,
    supersedesOrderRef: 'UP-RAHAT-ORDER-2024-R1',
    orderChangeSummary:
      'Revised order requires recording the official Lekhpal/Tehsil survey acknowledgement reference and written discrepancy explanation when damage category differs from the initial application.',
    revisedAddedDocs: ['survey_acknowledgement', 'written_deficiency_reply'],
    effectiveDate: '2026-06-10',
    lastVerified: '2026-12-18',
    maxAgeDays: 60,
    url: 'https://rahat.up.gov.in/',
    portalLabel: 'UP Rahat Portal',
    guidanceNote:
      'Primary state relief portal for Uttar Pradesh. Confirm district-specific survey camp schedules, eligible calamities, and notification dates with the District Magistrate or Tehsil office.',
    grievanceRoute: 'SDM / Additional District Magistrate (Finance & Revenue) → Relief Commissioner, UP.',
    grievanceUrl: 'https://rahat.up.gov.in/',
    isGovernment: true,
  },
  {
    id: 'dl-ddma-revenue',
    authority: 'Delhi Disaster Management Authority (DDMA) / Revenue Dept.',
    jurisdiction: 'NCT of Delhi (District Magistrate Offices)',
    stateCode: 'DL',
    districtScope: ['DL-CENTRAL', 'DL-EAST', 'DL-NORTHEAST'],
    channelType: 'ex_gratia',
    pathways: ['flood', 'fire', 'storm', 'dwelling_damage'],
    schemeOrderRef: 'DL-DDMA-DIR-2026-R2',
    schemeVersion: 2,
    supersedesOrderRef: 'DL-DDMA-DIR-2024-04',
    orderChangeSummary:
      'Revised direction emphasizes joint-occupant/co-owner written confirmation and keeping a dated copy of any inspection or deficiency communication.',
    revisedAddedDocs: ['joint_applicant_consent', 'survey_acknowledgement'],
    effectiveDate: '2026-07-01',
    lastVerified: '2026-12-19',
    maxAgeDays: 60,
    url: 'https://delhi.gov.in/disaster-management',
    portalLabel: 'Delhi Disaster Management Portal',
    guidanceNote:
      'Check the relevant District Magistrate / Sub-Divisional Magistrate circular for the notified event before submitting documents. Unnotified events follow separate welfare or insurance routes.',
    grievanceRoute: 'Sub-Divisional Magistrate → District Magistrate / Divisional Commissioner, Delhi.',
    grievanceUrl: 'https://delhi.gov.in/disaster-management',
    isGovernment: true,
  },
  {
    id: 'mh-rfd-district',
    authority: 'Government of Maharashtra (Revenue & District Administration)',
    jurisdiction: 'Maharashtra (District Collectorate / Taluka)',
    stateCode: 'MH',
    districtScope: ['MH-PUNE', 'MH-KOLHAPUR', 'MH-THANE'],
    channelType: 'ex_gratia',
    pathways: ['flood', 'fire', 'storm', 'crop_damage', 'dwelling_damage'],
    schemeOrderRef: 'MH-RFD-GR-2026-V2',
    schemeVersion: 2,
    supersedesOrderRef: 'MH-RFD-GR-2024-02',
    orderChangeSummary:
      'Updated government resolution note clarifying panchnama/spot survey verification records and separate disclosure for PMFBY crop insurance versus state relief.',
    revisedAddedDocs: ['survey_acknowledgement', 'insurance_disclosure_note'],
    effectiveDate: '2026-05-20',
    lastVerified: '2026-12-18',
    maxAgeDays: 60,
    url: 'https://maharashtra.gov.in/',
    portalLabel: 'Government of Maharashtra Portal',
    guidanceNote:
      'District Collectorates publish taluka-level panchnama schedules and calamity GR updates. Verify exact eligibility and covered assets from the operative Government Resolution.',
    grievanceRoute: 'Tahsildar → Sub-Divisional Officer (SDO) → District Collector, Maharashtra.',
    grievanceUrl: 'https://maharashtra.gov.in/',
    isGovernment: true,
  },
  {
    id: 'od-src-relief',
    authority: 'Government of Odisha (Special Relief Commissioner / District Admin)',
    jurisdiction: 'Odisha (District Collectorate / Block / Tahasil)',
    stateCode: 'OD',
    districtScope: ['OD-PURI', 'OD-CUTTACK', 'OD-KENDRAPARA'],
    channelType: 'ex_gratia',
    pathways: ['flood', 'fire', 'storm', 'crop_damage', 'dwelling_damage'],
    schemeOrderRef: 'OD-SRC-ORDER-2026-02',
    schemeVersion: 2,
    supersedesOrderRef: 'OD-SRC-ORDER-2025-01',
    orderChangeSummary:
      'Updated cyclone/flood assessment note highlighting post-storm re-verification requests when roof/dwelling severity changes after initial rapid survey.',
    revisedAddedDocs: ['survey_acknowledgement', 'written_deficiency_reply'],
    effectiveDate: '2026-08-05',
    lastVerified: '2026-12-20',
    maxAgeDays: 60,
    url: 'https://odisha.gov.in/',
    portalLabel: 'Government of Odisha Portal',
    guidanceNote:
      'Confirm cyclone, flood, and crop-loss notification timelines directly with the Tahasildar or District Emergency Operation Centre.',
    grievanceRoute: 'Tahasildar → District Collector → Special Relief Commissioner, Odisha.',
    grievanceUrl: 'https://odisha.gov.in/',
    isGovernment: true,
  },
  {
    id: 'in-pmfby-crop-insurance',
    authority: 'Ministry of Agriculture & Farmers Welfare (PMFBY)',
    jurisdiction: 'All India (Participating States / Notified Crops)',
    stateCode: 'IN',
    districtScope: ['*'],
    channelType: 'insurance',
    pathways: ['crop_damage', 'flood', 'storm'],
    schemeOrderRef: 'PMFBY-OG-2026-V2',
    schemeVersion: 2,
    supersedesOrderRef: 'PMFBY-OG-2020-V1',
    orderChangeSummary:
      'Updated operational checklist reminder for crop-loss intimation receipts, joint landholder consent notes, and distinguishing insurance surveyor findings from revenue crop-cutting surveys.',
    revisedAddedDocs: ['insurance_policy_copy', 'insurance_disclosure_note'],
    effectiveDate: '2026-03-01',
    lastVerified: '2026-12-19',
    maxAgeDays: 90,
    url: 'https://pmfby.gov.in/',
    portalLabel: 'PMFBY Crop Insurance Portal',
    guidanceNote:
      'Regulated crop insurance programme — distinct from government SDRF/ex-gratia relief. Verify enrolled season, notified crop, and loss-intimation window with your insurer or district agriculture office.',
    grievanceRoute: 'Insurer / District Agriculture Officer → State Crop Insurance Grievance Cell → IRDAI.',
    grievanceUrl: 'https://pmfby.gov.in/',
    isGovernment: false,
  },
  {
    id: 'in-irdai-insurance-grievance',
    authority: 'Insurance Regulatory and Development Authority of India (IRDAI)',
    jurisdiction: 'All India (Private & Public Insurance Policyholders)',
    stateCode: 'IN',
    districtScope: ['*'],
    channelType: 'insurance',
    pathways: ['flood', 'fire', 'storm', 'crop_damage', 'dwelling_damage'],
    schemeOrderRef: 'IRDAI-POLICYHOLDER-2026',
    schemeVersion: 1,
    supersedesOrderRef: null,
    orderChangeSummary: null,
    revisedAddedDocs: [],
    effectiveDate: '2026-01-01',
    lastVerified: '2026-12-20',
    maxAgeDays: 90,
    url: 'https://irdai.gov.in/',
    portalLabel: 'IRDAI Official Portal',
    guidanceNote:
      'Official regulator for private and public insurers (fire, dwelling, property, and crop policies). Use this route only for insurance claim delays or surveyor disputes — not for government ex-gratia relief.',
    grievanceRoute: 'Insurer Grievance Redressal Officer → IRDAI Bima Bharosa → Insurance Ombudsman.',
    grievanceUrl: 'https://irdai.gov.in/',
    isGovernment: false,
  },
  {
    id: 'in-cpgrams-grievance',
    authority: 'Department of Administrative Reforms & Public Grievances (CPGRAMS)',
    jurisdiction: 'All India (Public Administration Grievances)',
    stateCode: 'IN',
    districtScope: ['*'],
    channelType: 'other_compensation',
    pathways: ['flood', 'fire', 'storm', 'crop_damage', 'dwelling_damage'],
    schemeOrderRef: 'DARPG-CPGRAMS-2026',
    schemeVersion: 1,
    supersedesOrderRef: null,
    orderChangeSummary: null,
    revisedAddedDocs: [],
    effectiveDate: '2026-01-01',
    lastVerified: '2026-12-20',
    maxAgeDays: 90,
    url: 'https://pgportal.gov.in/',
    portalLabel: 'CPGRAMS Public Grievance Portal',
    guidanceNote:
      'Use for unresolved administrative delays or missing written responses on government relief applications after approaching the district authority. Not for private insurance contract disputes.',
    grievanceRoute: 'Lodge structured administrative grievance referencing your application & notice numbers (no bank/OTP data).',
    grievanceUrl: 'https://pgportal.gov.in/',
    isGovernment: true,
  },
  {
    id: 'in-services-portal',
    authority: 'National Government Services Portal (services.india.gov.in)',
    jurisdiction: 'All India (Directory of Official Services)',
    stateCode: 'IN',
    districtScope: ['*'],
    channelType: 'other_compensation',
    pathways: ['flood', 'fire', 'storm', 'crop_damage', 'dwelling_damage'],
    schemeOrderRef: 'NGSP-DIR-2026',
    schemeVersion: 1,
    supersedesOrderRef: null,
    orderChangeSummary: null,
    revisedAddedDocs: [],
    effectiveDate: '2026-02-01',
    lastVerified: '2026-12-20',
    maxAgeDays: 90,
    url: 'https://services.india.gov.in/',
    portalLabel: 'National Government Services Portal',
    guidanceNote:
      'Official discovery directory for locating state/district certificates, welfare boards, and statutory relief services when your district is not yet individually listed here.',
    grievanceRoute: 'Use the grievance link listed on the specific state/district service page.',
    grievanceUrl: 'https://www.india.gov.in/topics/disaster-management',
    isGovernment: true,
  },
];

export const todayIso = () => new Date().toISOString().slice(0, 10);

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) return false;
  return new Date(parsed).toISOString().slice(0, 10) === value;
}

export function indexSources(rows = SOURCE_RECORDS) {
  const byId = new Map();
  for (const row of rows) {
    if (
      !row ||
      typeof row.id !== 'string' ||
      !/^[a-z0-9-]+$/.test(row.id) ||
      typeof row.authority !== 'string' ||
      !row.authority.trim() ||
      typeof row.jurisdiction !== 'string' ||
      !row.jurisdiction.trim() ||
      typeof row.schemeOrderRef !== 'string' ||
      !row.schemeOrderRef.trim() ||
      !ALLOWED_CHANNEL_TYPES.includes(row.channelType) ||
      !Array.isArray(row.pathways) ||
      row.pathways.length === 0 ||
      row.pathways.some((p) => !PATHWAY_IDS.includes(p)) ||
      !Array.isArray(row.districtScope) ||
      row.districtScope.length === 0 ||
      !Number.isInteger(row.schemeVersion) ||
      row.schemeVersion < 1 ||
      !Number.isInteger(row.maxAgeDays) ||
      row.maxAgeDays < 1 ||
      !isValidIsoDate(row.effectiveDate) ||
      !isValidIsoDate(row.lastVerified) ||
      row.effectiveDate > row.lastVerified
    ) {
      throw new Error(`Invalid disaster relief source record: ${row?.id || 'unknown'}`);
    }

    const safeUrl = safeHttpUrl(row.url);
    if (!safeUrl || !safeUrl.startsWith('https://')) {
      throw new Error(`Unsafe URL in source record: ${row.id}`);
    }

    if (row.grievanceUrl) {
      const safeGrievanceUrl = safeHttpUrl(row.grievanceUrl);
      if (!safeGrievanceUrl || !safeGrievanceUrl.startsWith('https://')) {
        throw new Error(`Unsafe grievance URL in source record: ${row.id}`);
      }
    }

    const existing = byId.get(row.id);
    if (existing && JSON.stringify(existing) !== JSON.stringify(row)) {
      throw new Error(`Conflicting duplicate source record: ${row.id}`);
    }
    byId.set(row.id, row);
  }
  return [...byId.values()].sort((a, b) => a.id.localeCompare(b.id, 'en'));
}

export function getSourceFreshness(source, asOfDate = todayIso()) {
  if (!source || !isValidIsoDate(source.lastVerified) || !isValidIsoDate(asOfDate)) {
    return { code: 'unverified', label: 'Unverified date — confirm with authority' };
  }
  if (source.lastVerified > asOfDate) {
    return { code: 'unverified', label: 'Future verification date — confirm with authority' };
  }
  const ageDays = Math.floor((Date.parse(asOfDate) - Date.parse(source.lastVerified)) / 86400000);
  if (ageDays >= source.maxAgeDays) {
    return {
      code: 'stale',
      label: `Stale (${ageDays}d since check) — re-verify with authority`,
    };
  }
  return { code: 'verified', label: 'Verified within review window' };
}

export function getApplicableSources(districtId, pathway, channelType = '', rows = SOURCE_RECORDS) {
  const indexed = indexSources(rows);
  return indexed.filter((src) => {
    const matchesDistrict =
      src.districtScope.includes('*') ||
      (districtId && src.districtScope.includes(districtId));
    const matchesPathway = !pathway || src.pathways.includes(pathway);
    const matchesChannel = !channelType || src.channelType === channelType;
    return matchesDistrict && matchesPathway && matchesChannel;
  });
}

export function getPrimaryAuthorityOrder(districtId, pathway, channelType = 'ex_gratia', rows = SOURCE_RECORDS) {
  const rankCandidates = (list) =>
    [...list].sort((a, b) => {
      const aDistrict = a.districtScope.includes('*') ? 1 : 0;
      const bDistrict = b.districtScope.includes('*') ? 1 : 0;
      if (aDistrict !== bDistrict) return aDistrict - bDistrict;
      if (a.pathways.length !== b.pathways.length) return a.pathways.length - b.pathways.length;
      return a.id.localeCompare(b.id, 'en');
    });

  const applicable = getApplicableSources(districtId, pathway, channelType, rows);
  if (applicable.length > 0) {
    return rankCandidates(applicable)[0];
  }

  // Fall back strictly within the selected channel so government relief and insurance never bleed into each other.
  const sameChannel = getApplicableSources(districtId, '', channelType, rows);
  return sameChannel.length > 0 ? rankCandidates(sameChannel)[0] : null;
}

export function isCuratedDistrict(districtId) {
  return Boolean(
    districtId &&
      districtId !== 'OTHER' &&
      DISTRICT_OPTIONS.some((d) => d.id === districtId),
  );
}

export function findSourceByOrderRef(orderRef, rows = SOURCE_RECORDS) {
  const needle = typeof orderRef === 'string' ? orderRef.trim().toUpperCase() : '';
  if (!needle) return null;
  const indexed = indexSources(rows);
  return (
    indexed.find(
      (s) =>
        s.schemeOrderRef.toUpperCase() === needle ||
        (s.supersedesOrderRef && s.supersedesOrderRef.toUpperCase() === needle),
    ) || null
  );
}

export function getDistrictMeta(districtId) {
  return DISTRICT_OPTIONS.find((d) => d.id === districtId) || DISTRICT_OPTIONS[DISTRICT_OPTIONS.length - 1];
}

export function getSupersededOrderReferences(rows = SOURCE_RECORDS) {
  return indexSources(rows)
    .filter((s) => Boolean(s.supersedesOrderRef))
    .map((s) => ({
      oldOrderRef: s.supersedesOrderRef,
      newOrderRef: s.schemeOrderRef,
      authority: s.authority,
      jurisdiction: s.jurisdiction,
      effectiveDate: s.effectiveDate,
      lastVerified: s.lastVerified,
      changeSummary: s.orderChangeSummary,
      addedDocs: s.revisedAddedDocs || [],
      sourceId: s.id,
    }));
}
