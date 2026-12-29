// Verified official procurement portals and policy references checked on 2026-12-28.
// This catalogue intentionally bundles no live contract award, inspection, or payment findings.

export const NON_AUTHORITY_DISCLAIMER =
  'Informational linkage explorer only. No automatic approval, certification, payment processing, or legal determination is performed by Civic Help Setu. Missing records are unknown, not evidence of non-performance.';

export const MISSING_DATA_DISCLAIMER =
  'Absence of a delivery milestone, inspection certificate, payment advice, or completion notice here means only that the record is not present or not publicly linked in this view. Always verify directly with the issuing procuring authority.';

export const AUTHORITIES = Object.freeze({
  cppp: Object.freeze({
    id: 'cppp',
    name: 'Central Public Procurement Portal (NIC)',
    authorityType: 'e-procurement-portal',
    level: 'national',
    state: 'India',
    officialPortalUrl: 'https://eprocure.gov.in/eprocure/app?page=ResultOfTenders&service=page',
    hosts: Object.freeze(['eprocure.gov.in']),
    lastVerifiedDate: '2026-12-28',
    availability: 'available',
  }),
  gem: Object.freeze({
    id: 'gem',
    name: 'Government e-Marketplace (GeM)',
    authorityType: 'public-marketplace',
    level: 'national',
    state: 'India',
    officialPortalUrl: 'https://gem.gov.in/',
    hosts: Object.freeze(['gem.gov.in', 'www.gem.gov.in']),
    lastVerifiedDate: '2026-12-28',
    availability: 'available',
  }),
  doe: Object.freeze({
    id: 'doe',
    name: 'Department of Expenditure, Ministry of Finance',
    authorityType: 'financial-rule-authority',
    level: 'national',
    state: 'India',
    officialPortalUrl: 'https://doe.gov.in/',
    hosts: Object.freeze(['doe.gov.in', 'www.doe.gov.in']),
    lastVerifiedDate: '2026-12-28',
    availability: 'available',
  }),
  pfms: Object.freeze({
    id: 'pfms',
    name: 'Public Financial Management System (Controller General of Accounts)',
    authorityType: 'treasury-disbursement-system',
    level: 'national',
    state: 'India',
    officialPortalUrl: 'https://pfms.nic.in/',
    hosts: Object.freeze(['pfms.nic.in']),
    lastVerifiedDate: '2026-12-28',
    availability: 'available',
  }),
  dopt: Object.freeze({
    id: 'dopt',
    name: 'Department of Personnel and Training (RTI Online)',
    authorityType: 'information-request-portal',
    level: 'national',
    state: 'India',
    officialPortalUrl: 'https://rtionline.gov.in/',
    hosts: Object.freeze(['rtionline.gov.in']),
    lastVerifiedDate: '2026-12-28',
    availability: 'available',
  }),
});

export const LIFECYCLE_STAGES = Object.freeze([
  Object.freeze({ id: 'award', order: 1, label: 'Contract Award / Work Order' }),
  Object.freeze({ id: 'milestone', order: 2, label: 'Delivery Milestone' }),
  Object.freeze({ id: 'inspection', order: 3, label: 'Inspection / Acceptance Record' }),
  Object.freeze({ id: 'payment', order: 4, label: 'Payment Certificate / Sanction' }),
  Object.freeze({ id: 'completion', order: 5, label: 'Completion / Handover Notice' }),
  Object.freeze({ id: 'amendment', order: 6, label: 'Amendment / Corrigendum' }),
]);

export const DOCUMENT_STATUS_CODES = Object.freeze([
  'recorded',
  'partial',
  'pending_disclosure',
  'superseded',
  'withdrawn',
  'unavailable',
  'conflicting',
  'unknown',
]);

export const DATA_LAYERS = Object.freeze({
  official_catalogue: 'Official source catalogue',
  user_transcribed: 'User-imported · unverified',
  synthetic_demonstration: 'Synthetic demonstration · not an official filing',
  derived_indicator: 'Derived indicator · informational only',
  public_submission: 'Public submission · unverified',
});

export const SOURCE_HEALTH_LABELS = Object.freeze({
  healthy: 'Recently verified source',
  stale: 'Source verification overdue (> 90 days)',
  unavailable: 'Source marked unavailable',
  withheld: 'Source withheld for editorial review',
  'reported-for-review': 'Source flagged for editorial review',
  conflicting: 'Conflicting source versions',
  unverified: 'Source verification date missing or invalid',
});

export const sourceCatalog = Object.freeze([
  Object.freeze({
    id: 'cppp-tender-results',
    seriesId: 'cppp-tender-results',
    version: 1,
    previousVersion: null,
    authorityId: 'cppp',
    state: 'India',
    jurisdiction: 'India',
    kind: 'award-disclosure',
    availability: 'available',
    dataLayer: 'official_catalogue',
    source: Object.freeze({
      title: 'Central Public Procurement Portal · Results of Tenders & Bid Awards',
      authority: 'Central Public Procurement Portal (NIC)',
      url: 'https://eprocure.gov.in/eprocure/app?page=ResultOfTenders&service=page',
      publicationDate: null,
      effectiveFrom: null,
      effectiveTo: null,
      retrievedAt: '2026-12-28T10:00:00.000Z',
      checked: '2026-12-28',
      checksum: null,
      scope: 'Central ministries, CPSEs and autonomous bodies publishing tender award notices',
      note: 'Shows tender award announcements where published. Post-award delivery milestones, measurement entries and payment advices are typically held separately by the procuring division.',
    }),
  }),
  Object.freeze({
    id: 'gem-crac-payment-framework',
    seriesId: 'gem-crac-payment-framework',
    version: 1,
    previousVersion: null,
    authorityId: 'gem',
    state: 'India',
    jurisdiction: 'India',
    kind: 'acceptance-and-payment-guidance',
    availability: 'available',
    dataLayer: 'official_catalogue',
    source: Object.freeze({
      title: 'Government e-Marketplace (GeM) · PRC, CRAC & Payment Lifecycle Portal',
      authority: 'Government e-Marketplace (GeM)',
      url: 'https://gem.gov.in/',
      publicationDate: null,
      effectiveFrom: null,
      effectiveTo: null,
      retrievedAt: '2026-12-28T10:00:00.000Z',
      checked: '2026-12-28',
      checksum: null,
      scope: 'Direct online goods and services procurement via GeM buyer/consignee workflows',
      note: 'GeM distinguishes Provisional Receipt Certificate (PRC), Consignee Receipt and Acceptance Certificate (CRAC), and payment processing timelines. Contract-level records require checking the relevant buyer order reference.',
    }),
  }),
  Object.freeze({
    id: 'doe-procurement-manuals-gfr',
    seriesId: 'doe-procurement-manuals-gfr',
    version: 1,
    previousVersion: null,
    authorityId: 'doe',
    state: 'India',
    jurisdiction: 'India',
    kind: 'financial-rules-and-manuals',
    availability: 'available',
    dataLayer: 'official_catalogue',
    source: Object.freeze({
      title: 'Department of Expenditure · GFR 2017 & Manuals for Procurement of Goods / Works',
      authority: 'Department of Expenditure, Ministry of Finance',
      url: 'https://doe.gov.in/',
      publicationDate: null,
      effectiveFrom: null,
      effectiveTo: null,
      retrievedAt: '2026-12-28T10:00:00.000Z',
      checked: '2026-12-28',
      checksum: null,
      scope: 'Central public procurement rules, inspection norms, bill certification and contract closure',
      note: 'Consult the applicable Manual edition and office memoranda directly on doe.gov.in. State works departments may follow state-specific public works codes.',
    }),
  }),
  Object.freeze({
    id: 'pfms-disbursement-portal',
    seriesId: 'pfms-disbursement-portal',
    version: 1,
    previousVersion: null,
    authorityId: 'pfms',
    state: 'India',
    jurisdiction: 'India',
    kind: 'payment-tracking-portal',
    availability: 'available',
    dataLayer: 'official_catalogue',
    source: Object.freeze({
      title: 'Public Financial Management System (PFMS) · Fund & Expenditure Portal',
      authority: 'Public Financial Management System (Controller General of Accounts)',
      url: 'https://pfms.nic.in/',
      publicationDate: null,
      effectiveFrom: null,
      effectiveTo: null,
      retrievedAt: '2026-12-28T10:00:00.000Z',
      checked: '2026-12-28',
      checksum: null,
      scope: 'Central scheme expenditure, agency disbursements and payment advice tracking',
      note: 'An award notice on an e-procurement portal does not automatically expose PFMS sanction or payment advice records publicly. Verify bill/sanction details with the DDO or PAO.',
    }),
  }),
  Object.freeze({
    id: 'dopt-rti-missing-records',
    seriesId: 'dopt-rti-missing-records',
    version: 1,
    previousVersion: null,
    authorityId: 'dopt',
    state: 'India',
    jurisdiction: 'India',
    kind: 'record-request-channel',
    availability: 'available',
    dataLayer: 'official_catalogue',
    source: Object.freeze({
      title: 'Central RTI Online Portal · Request Undisclosed Inspection or Payment Records',
      authority: 'Department of Personnel and Training (RTI Online)',
      url: 'https://rtionline.gov.in/',
      publicationDate: null,
      effectiveFrom: null,
      effectiveTo: null,
      retrievedAt: '2026-12-28T10:00:00.000Z',
      checked: '2026-12-28',
      checksum: null,
      scope: 'Central public authorities under the Right to Information Act',
      note: 'When inspection sheets, measurement books, CRACs, or completion certificates are not published online, residents may request certified copies from the relevant Public Information Officer (state portals apply to state agencies).',
    }),
  }),
]);

const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})$/;
const SHA256_RE = /^sha256:[a-f0-9]{64}$/i;

function isRealDay(value) {
  if (typeof value !== 'string' || !CALENDAR_DATE.test(value)) return false;
  const parsed = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed) && new Date(parsed).toISOString().slice(0, 10) === value;
}

export function validateSourceCatalog(rows = sourceCatalog) {
  const seenIds = new Set();
  const seenSeriesVersion = new Set();
  const issues = [];
  const byId = new Map((Array.isArray(rows) ? rows : []).map((row) => [row?.id, row]));

  for (const record of Array.isArray(rows) ? rows : []) {
    if (!record || !/^[a-z0-9-]+$/.test(record.id || '') || seenIds.has(record.id)) {
      issues.push({ id: record?.id || 'unknown', reason: 'Missing or duplicate stable source ID' });
      continue;
    }
    seenIds.add(record.id);

    const seriesKey = `${record.seriesId || ''}:${record.version}`;
    if (!/^[a-z0-9-]+$/.test(record.seriesId || '') || !Number.isSafeInteger(record.version) || record.version < 1 || seenSeriesVersion.has(seriesKey)) {
      issues.push({ id: record.id, reason: 'Invalid or duplicate source series version' });
      continue;
    }
    seenSeriesVersion.add(seriesKey);

    if (record.version === 1 ? record.previousVersion !== null : !byId.has(record.previousVersion)) {
      issues.push({ id: record.id, reason: 'Broken previousVersion lineage' });
      continue;
    }

    const authority = AUTHORITIES[record.authorityId];
    if (!authority || record.source?.authority !== authority.name) {
      issues.push({ id: record.id, reason: 'Unknown or mismatched authority metadata' });
      continue;
    }

    try {
      const parsed = new URL(record.source.url);
      if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.port || !authority.hosts.includes(parsed.hostname.toLowerCase())) {
        throw new Error('disallowed');
      }
    } catch {
      issues.push({ id: record.id, reason: 'Invalid or non-allowlisted HTTPS source URL' });
      continue;
    }

    const { publicationDate, effectiveFrom, effectiveTo, checked, retrievedAt, checksum } = record.source;
    const validDates =
      isRealDay(checked) &&
      (publicationDate === null || (isRealDay(publicationDate) && publicationDate <= checked)) &&
      (effectiveFrom === null || isRealDay(effectiveFrom)) &&
      (effectiveTo === null || isRealDay(effectiveTo)) &&
      (!effectiveFrom || !effectiveTo || effectiveFrom <= effectiveTo) &&
      typeof retrievedAt === 'string' && ISO_TIMESTAMP.test(retrievedAt) && !Number.isNaN(Date.parse(retrievedAt)) &&
      (checksum === null || SHA256_RE.test(checksum));

    if (!validDates || !record.state || !record.jurisdiction || !['available', 'unavailable'].includes(record.availability)) {
      issues.push({ id: record.id, reason: 'Invalid source dates, checksum, jurisdiction, or availability' });
    }
  }
  return issues;
}

export const illustrativeDemoBundle = Object.freeze({
  schemaVersion: 1,
  bundleNotice: 'Synthetic demonstration bundle illustrating normalized linkage, inferred joins, stale verification and missing completion disclosure. Not an official government filing.',
  authorities: [
    {
      id: 'auth-demo-municipal',
      name: 'Illustrative Municipal Engineering Division (Demo)',
      authorityType: 'municipal-works-division',
      level: 'local',
      state: 'Maharashtra',
      officialPortalUrl: 'https://eprocure.gov.in/eprocure/app',
      lastVerifiedDate: '2026-12-10',
      availability: 'available',
    },
    {
      id: 'auth-demo-health-supply',
      name: 'Illustrative State Medical Supplies Cell (Demo)',
      authorityType: 'procurement-cell',
      level: 'state',
      state: 'Karnataka',
      officialPortalUrl: 'https://gem.gov.in/',
      lastVerifiedDate: '2026-12-20',
      availability: 'available',
    },
  ],
  locations: [
    {
      id: 'loc-demo-pune-ward12',
      country: 'India',
      state: 'Maharashtra',
      district: 'Pune',
      blockOrUlb: 'Pune Municipal Area',
      siteLabel: 'Ward 12 Water Pumping Station (Illustrative)',
      jurisdictionScope: 'local',
    },
    {
      id: 'loc-demo-mysuru-chc',
      country: 'India',
      state: 'Karnataka',
      district: 'Mysuru',
      blockOrUlb: 'Nanjangud Block',
      siteLabel: 'Block Health Solar Cold-Chain Unit (Illustrative)',
      jurisdictionScope: 'district',
    },
  ],
  effectivePeriods: [
    {
      id: 'per-demo-pump-2026',
      label: 'Supply & Commissioning FY 2025-26',
      validFrom: '2025-11-01',
      validTo: '2026-09-30',
      milestoneDueDate: '2026-04-30',
      inspectionWindowDays: 15,
      paymentReleaseWindowDays: 30,
      timezone: 'Asia/Kolkata',
      periodBasis: 'Illustrative schedule terms',
    },
    {
      id: 'per-demo-solar-2026',
      label: 'Delivery & Handover FY 2026-27',
      validFrom: '2026-05-01',
      validTo: '2026-12-31',
      milestoneDueDate: '2026-08-15',
      inspectionWindowDays: 10,
      paymentReleaseWindowDays: 10,
      timezone: 'Asia/Kolkata',
      periodBasis: 'Illustrative GeM contract delivery window',
    },
  ],
  statuses: [
    { id: 'stat-demo-award-recorded', code: 'recorded', stage: 'award', label: 'Award notice recorded (synthetic demo)', isTerminal: false, basis: 'Contract award summary entry', derivedFromDocumentIds: ['doc-demo-pump-award'], sourceHealth: 'healthy', isOfficialFinding: false },
    { id: 'stat-demo-ms-superseded', code: 'superseded', stage: 'milestone', label: 'Milestone v1 superseded by revised delivery schedule', isTerminal: false, basis: 'Superseded by v2', derivedFromDocumentIds: ['doc-demo-pump-ms-v1'], sourceHealth: 'healthy', isOfficialFinding: false },
    { id: 'stat-demo-ms-recorded', code: 'recorded', stage: 'milestone', label: 'Revised milestone delivery logged', isTerminal: false, basis: 'Consignment receipt entry', derivedFromDocumentIds: ['doc-demo-pump-ms-v2'], sourceHealth: 'healthy', isOfficialFinding: false },
    { id: 'stat-demo-insp-partial', code: 'partial', stage: 'inspection', label: 'Inspection summary recorded; calibration sheet absent', isTerminal: false, basis: 'Partial inspection attachment', derivedFromDocumentIds: ['doc-demo-pump-insp'], sourceHealth: 'stale', isOfficialFinding: false },
    { id: 'stat-demo-pay-inferred', code: 'pending_disclosure', stage: 'payment', label: 'First running bill advice linked by contract ID (inferred)', isTerminal: false, basis: 'Inferred match on contract reference', derivedFromDocumentIds: ['doc-demo-pump-pay'], sourceHealth: 'healthy', isOfficialFinding: false },
    { id: 'stat-demo-solar-complete', code: 'recorded', stage: 'completion', label: 'Completion & handover certificate recorded (synthetic demo)', isTerminal: true, basis: 'Signed handover extract', derivedFromDocumentIds: ['doc-demo-solar-comp'], sourceHealth: 'healthy', isOfficialFinding: false },
  ],
  documents: [
    {
      id: 'doc-demo-pump-award',
      seriesId: 'demo-pump-award-series',
      version: 1,
      previousVersion: null,
      contractReference: 'DEMO-MUNI-PUMP-2025-01',
      contractTitle: 'Pumping Station Backup Chlorinator & Pump Supply (Synthetic Demo)',
      stage: 'award',
      title: 'Work Order & Contract Award Notice',
      referenceNumber: 'WO/DEMO/2025/104',
      authorityId: 'auth-demo-municipal',
      locationId: 'loc-demo-pune-ward12',
      effectivePeriodId: 'per-demo-pump-2026',
      statusId: 'stat-demo-award-recorded',
      eventDate: '2025-11-10',
      amountInr: 1850000,
      linkedDocumentId: null,
      linkedReferenceNumber: null,
      parentDocumentId: null,
      recordOrigin: 'synthetic_demonstration',
      source: {
        title: 'Illustrative Contract Award Abstract',
        authority: 'Illustrative Municipal Engineering Division (Demo)',
        url: 'https://eprocure.gov.in/eprocure/app?page=ResultOfTenders&service=page',
        publishedDate: '2025-11-10',
        retrievedAt: '2026-12-20T09:00:00.000Z',
        lastVerifiedDate: '2026-12-20',
        checksum: 'sha256:1111111111111111111111111111111111111111111111111111111111111111',
      },
    },
    {
      id: 'doc-demo-pump-ms-v1',
      seriesId: 'demo-pump-ms-series',
      version: 1,
      previousVersion: null,
      contractReference: 'DEMO-MUNI-PUMP-2025-01',
      contractTitle: 'Pumping Station Backup Chlorinator & Pump Supply (Synthetic Demo)',
      stage: 'milestone',
      title: 'Stage 1 Delivery Milestone Schedule (Original)',
      referenceNumber: 'MS/DEMO/2026/01',
      authorityId: 'auth-demo-municipal',
      locationId: 'loc-demo-pune-ward12',
      effectivePeriodId: 'per-demo-pump-2026',
      statusId: 'stat-demo-ms-superseded',
      eventDate: '2026-02-15',
      amountInr: null,
      linkedDocumentId: 'doc-demo-pump-award',
      linkedReferenceNumber: 'WO/DEMO/2025/104',
      parentDocumentId: null,
      recordOrigin: 'synthetic_demonstration',
      source: {
        title: 'Illustrative Milestone Dispatch Log v1',
        authority: 'Illustrative Municipal Engineering Division (Demo)',
        url: 'https://eprocure.gov.in/eprocure/app',
        publishedDate: '2026-02-15',
        retrievedAt: '2026-12-20T09:00:00.000Z',
        lastVerifiedDate: '2026-12-20',
        checksum: null,
      },
    },
    {
      id: 'doc-demo-pump-ms-v2',
      seriesId: 'demo-pump-ms-series',
      version: 2,
      previousVersion: 1,
      contractReference: 'DEMO-MUNI-PUMP-2025-01',
      contractTitle: 'Pumping Station Backup Chlorinator & Pump Supply (Synthetic Demo)',
      stage: 'milestone',
      title: 'Stage 1 Delivery Milestone Receipt (Revised Schedule)',
      referenceNumber: 'MS/DEMO/2026/01-R1',
      authorityId: 'auth-demo-municipal',
      locationId: 'loc-demo-pune-ward12',
      effectivePeriodId: 'per-demo-pump-2026',
      statusId: 'stat-demo-ms-recorded',
      eventDate: '2026-03-28',
      amountInr: 925000,
      linkedDocumentId: 'doc-demo-pump-award',
      linkedReferenceNumber: 'WO/DEMO/2025/104',
      parentDocumentId: 'doc-demo-pump-ms-v1',
      recordOrigin: 'synthetic_demonstration',
      source: {
        title: 'Illustrative Revised Consignment Note v2',
        authority: 'Illustrative Municipal Engineering Division (Demo)',
        url: 'https://eprocure.gov.in/eprocure/app',
        publishedDate: '2026-03-28',
        retrievedAt: '2026-12-20T09:00:00.000Z',
        lastVerifiedDate: '2026-12-20',
        checksum: 'sha256:2222222222222222222222222222222222222222222222222222222222222222',
      },
    },
    {
      id: 'doc-demo-pump-insp',
      seriesId: 'demo-pump-insp-series',
      version: 1,
      previousVersion: null,
      contractReference: 'DEMO-MUNI-PUMP-2025-01',
      contractTitle: 'Pumping Station Backup Chlorinator & Pump Supply (Synthetic Demo)',
      stage: 'inspection',
      title: 'Site Inspection Entry (Calibration Sheet Missing)',
      referenceNumber: 'INSP/DEMO/2026/19',
      authorityId: 'auth-demo-municipal',
      locationId: 'loc-demo-pune-ward12',
      effectivePeriodId: 'per-demo-pump-2026',
      statusId: 'stat-demo-insp-partial',
      eventDate: '2026-04-12',
      amountInr: null,
      linkedDocumentId: 'doc-demo-pump-ms-v2',
      linkedReferenceNumber: 'MS/DEMO/2026/01-R1',
      parentDocumentId: null,
      recordOrigin: 'synthetic_demonstration',
      source: {
        title: 'Illustrative Field Inspection Register Extract',
        authority: 'Illustrative Municipal Engineering Division (Demo)',
        url: 'https://doe.gov.in/',
        publishedDate: '2026-04-12',
        retrievedAt: '2026-06-15T11:30:00.000Z',
        lastVerifiedDate: '2026-06-15',
        checksum: null,
      },
    },
    {
      id: 'doc-demo-pump-pay',
      seriesId: 'demo-pump-pay-series',
      version: 1,
      previousVersion: null,
      contractReference: 'DEMO-MUNI-PUMP-2025-01',
      contractTitle: 'Pumping Station Backup Chlorinator & Pump Supply (Synthetic Demo)',
      stage: 'payment',
      title: 'Interim Running Account Payment Advice (No Explicit Inspection Ref)',
      referenceNumber: 'PAY/DEMO/2026/07',
      authorityId: 'auth-demo-municipal',
      locationId: 'loc-demo-pune-ward12',
      effectivePeriodId: 'per-demo-pump-2026',
      statusId: 'stat-demo-pay-inferred',
      eventDate: '2026-05-04',
      amountInr: 740000,
      linkedDocumentId: null,
      linkedReferenceNumber: null,
      parentDocumentId: null,
      recordOrigin: 'synthetic_demonstration',
      source: {
        title: 'Illustrative Treasury Voucher Summary',
        authority: 'Illustrative Municipal Engineering Division (Demo)',
        url: 'https://pfms.nic.in/',
        publishedDate: '2026-05-04',
        retrievedAt: '2026-12-20T09:00:00.000Z',
        lastVerifiedDate: '2026-12-20',
        checksum: 'sha256:3333333333333333333333333333333333333333333333333333333333333333',
      },
    },
    {
      id: 'doc-demo-solar-award',
      seriesId: 'demo-solar-award-series',
      version: 1,
      previousVersion: null,
      contractReference: 'DEMO-GEM-SOLAR-2026-09',
      contractTitle: 'Block Health Solar Cold-Chain Battery Bank (Synthetic Demo)',
      stage: 'award',
      title: 'GeM Contract Order Award',
      referenceNumber: 'GEMC-DEMO-5116877001',
      authorityId: 'auth-demo-health-supply',
      locationId: 'loc-demo-mysuru-chc',
      effectivePeriodId: 'per-demo-solar-2026',
      statusId: 'stat-demo-award-recorded',
      eventDate: '2026-05-12',
      amountInr: 1240000,
      linkedDocumentId: null,
      linkedReferenceNumber: null,
      parentDocumentId: null,
      recordOrigin: 'synthetic_demonstration',
      source: {
        title: 'Illustrative GeM Order Extract',
        authority: 'Illustrative State Medical Supplies Cell (Demo)',
        url: 'https://gem.gov.in/',
        publishedDate: '2026-05-12',
        retrievedAt: '2026-12-22T08:15:00.000Z',
        lastVerifiedDate: '2026-12-22',
        checksum: 'sha256:4444444444444444444444444444444444444444444444444444444444444444',
      },
    },
    {
      id: 'doc-demo-solar-ms',
      seriesId: 'demo-solar-ms-series',
      version: 1,
      previousVersion: null,
      contractReference: 'DEMO-GEM-SOLAR-2026-09',
      contractTitle: 'Block Health Solar Cold-Chain Battery Bank (Synthetic Demo)',
      stage: 'milestone',
      title: 'Provisional Receipt Certificate (PRC) on Site Delivery',
      referenceNumber: 'PRC-DEMO-2026-44',
      authorityId: 'auth-demo-health-supply',
      locationId: 'loc-demo-mysuru-chc',
      effectivePeriodId: 'per-demo-solar-2026',
      statusId: 'stat-demo-ms-recorded',
      eventDate: '2026-07-02',
      amountInr: null,
      linkedDocumentId: 'doc-demo-solar-award',
      linkedReferenceNumber: 'GEMC-DEMO-5116877001',
      parentDocumentId: null,
      recordOrigin: 'synthetic_demonstration',
      source: {
        title: 'Illustrative PRC Delivery Extract',
        authority: 'Illustrative State Medical Supplies Cell (Demo)',
        url: 'https://gem.gov.in/',
        publishedDate: '2026-07-02',
        retrievedAt: '2026-12-22T08:15:00.000Z',
        lastVerifiedDate: '2026-12-22',
        checksum: null,
      },
    },
    {
      id: 'doc-demo-solar-insp',
      seriesId: 'demo-solar-insp-series',
      version: 1,
      previousVersion: null,
      contractReference: 'DEMO-GEM-SOLAR-2026-09',
      contractTitle: 'Block Health Solar Cold-Chain Battery Bank (Synthetic Demo)',
      stage: 'inspection',
      title: 'Consignee Receipt and Acceptance Certificate (CRAC)',
      referenceNumber: 'CRAC-DEMO-2026-88',
      authorityId: 'auth-demo-health-supply',
      locationId: 'loc-demo-mysuru-chc',
      effectivePeriodId: 'per-demo-solar-2026',
      statusId: 'stat-demo-ms-recorded',
      eventDate: '2026-07-10',
      amountInr: 1240000,
      linkedDocumentId: 'doc-demo-solar-ms',
      linkedReferenceNumber: 'PRC-DEMO-2026-44',
      parentDocumentId: null,
      recordOrigin: 'synthetic_demonstration',
      source: {
        title: 'Illustrative CRAC Acceptance Record',
        authority: 'Illustrative State Medical Supplies Cell (Demo)',
        url: 'https://gem.gov.in/',
        publishedDate: '2026-07-10',
        retrievedAt: '2026-12-22T08:15:00.000Z',
        lastVerifiedDate: '2026-12-22',
        checksum: 'sha256:5555555555555555555555555555555555555555555555555555555555555555',
      },
    },
    {
      id: 'doc-demo-solar-pay',
      seriesId: 'demo-solar-pay-series',
      version: 1,
      previousVersion: null,
      contractReference: 'DEMO-GEM-SOLAR-2026-09',
      contractTitle: 'Block Health Solar Cold-Chain Battery Bank (Synthetic Demo)',
      stage: 'payment',
      title: 'Final Bill Payment Sanction Certificate',
      referenceNumber: 'PFMS-DEMO-2026-771',
      authorityId: 'auth-demo-health-supply',
      locationId: 'loc-demo-mysuru-chc',
      effectivePeriodId: 'per-demo-solar-2026',
      statusId: 'stat-demo-ms-recorded',
      eventDate: '2026-07-19',
      amountInr: 1240000,
      linkedDocumentId: 'doc-demo-solar-insp',
      linkedReferenceNumber: 'CRAC-DEMO-2026-88',
      parentDocumentId: null,
      recordOrigin: 'synthetic_demonstration',
      source: {
        title: 'Illustrative PFMS Payment Sanction Extract',
        authority: 'Illustrative State Medical Supplies Cell (Demo)',
        url: 'https://pfms.nic.in/',
        publishedDate: '2026-07-19',
        retrievedAt: '2026-12-22T08:15:00.000Z',
        lastVerifiedDate: '2026-12-22',
        checksum: 'sha256:6666666666666666666666666666666666666666666666666666666666666666',
      },
    },
    {
      id: 'doc-demo-solar-comp',
      seriesId: 'demo-solar-comp-series',
      version: 1,
      previousVersion: null,
      contractReference: 'DEMO-GEM-SOLAR-2026-09',
      contractTitle: 'Block Health Solar Cold-Chain Battery Bank (Synthetic Demo)',
      stage: 'completion',
      title: 'Installation & Handover Completion Notice',
      referenceNumber: 'COMP-DEMO-2026-12',
      authorityId: 'auth-demo-health-supply',
      locationId: 'loc-demo-mysuru-chc',
      effectivePeriodId: 'per-demo-solar-2026',
      statusId: 'stat-demo-solar-complete',
      eventDate: '2026-07-24',
      amountInr: null,
      linkedDocumentId: 'doc-demo-solar-pay',
      linkedReferenceNumber: 'PFMS-DEMO-2026-771',
      parentDocumentId: null,
      recordOrigin: 'synthetic_demonstration',
      source: {
        title: 'Illustrative Commissioning & Handover Notice',
        authority: 'Illustrative State Medical Supplies Cell (Demo)',
        url: 'https://gem.gov.in/',
        publishedDate: '2026-07-24',
        retrievedAt: '2026-12-22T08:15:00.000Z',
        lastVerifiedDate: '2026-12-22',
        checksum: 'sha256:7777777777777777777777777777777777777777777777777777777777777777',
      },
    },
  ],
});
