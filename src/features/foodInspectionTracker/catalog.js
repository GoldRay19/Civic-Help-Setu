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

export const CORRECTION_REASONS = [
  'Broken official link',
  'Moved or outdated URL',
  'Jurisdiction mismatch',
  'Responsible authority mismatch',
  'Outdated published status',
  'Stale verification date',
  'Inaccurate process stage description',
];

export const REVIEW_ACTIONS = {
  approve: 'approved',
  revise: 'revise',
  reject: 'rejected',
  retire: 'retired',
};

export const OFFICIAL_HOSTS = Object.freeze([
  'www.fssai.gov.in',
  'foscos.fssai.gov.in',
  'hygiene.fssai.gov.in',
  'fda.maharashtra.gov.in',
  'complaints.mahafda.in',
  'foodsafety.tn.gov.in',
  'foodsafety.delhi.gov.in',
]);

const AUTHORITIES = {
  IN_FSSAI: 'Food Safety and Standards Authority of India (FSSAI)',
  MH_FDA: 'Food and Drug Administration, Maharashtra',
  TN_FSDA: 'Tamil Nadu Food Safety and Drug Administration Department',
  DL_DFS: 'Department of Food Safety, Government of NCT of Delhi',
};

const ALLOWLISTED_URLS = Object.freeze({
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

const DEFAULT_MILESTONES = [
  {
    id: 'verify-source',
    stage: 1,
    label: 'Confirm Official Jurisdiction & Source',
    description: 'Verify which authority covers the establishment location and confirm the current published portal URL.',
  },
  {
    id: 'gather-records',
    stage: 2,
    label: 'Gather Non-Sensitive Reference Records',
    description: 'Organize purchase receipts, label photos, visible licence numbers, and factual date/time observations.',
  },
  {
    id: 'submit-enquiry',
    stage: 3,
    label: 'Submit Enquiry or Observation on Official Portal',
    description: 'Use the responsible authority portal directly. This workspace does not file submissions automatically.',
  },
  {
    id: 'record-ack',
    stage: 4,
    label: 'Record Acknowledgement Reference',
    description: 'Save only the non-sensitive acknowledgement or reference ID issued by the official portal.',
  },
  {
    id: 'track-response',
    stage: 5,
    label: 'Monitor Official Status & Follow-Up',
    description: 'Re-check official published status and document factual updates without assuming an outcome or deadline.',
  },
];

export const RAW_RECORDS = [
  {
    id: 'in-foscos-compliance',
    version: 1,
    recordTier: RECORD_TIERS.OFFICIAL_PUBLIC,
    title: 'FoSCoS — Food Safety Compliance System',
    officialUrl: ALLOWLISTED_URLS['in-foscos-compliance'],
    jurisdiction: 'IN',
    responsibleAuthority: AUTHORITIES.IN_FSSAI,
    category: 'Inspection Notices & Licensing',
    publishedDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-25',
    maxAgeDays: 45,
    publishedStatus: 'Active Portal',
    summary:
      'Central FSSAI portal for food business licensing, registration checks, compliance resources, and inspection checklist references.',
    guidanceNote:
      'Publication and effective dates vary by individual notice or circular. Check the document date directly on FoSCoS before relying on it.',
    documentDependencies: [
      { id: 'fbo-name', label: 'Establishment or business name as displayed', required: true, note: 'Confirm spelling from signboard or bill.' },
      { id: 'licence-ref', label: 'Visible 14-digit FSSAI licence/registration number (if available)', required: false, note: 'Optional public business identifier only.' },
      { id: 'location-pin', label: 'Locality, district, and state', required: true, note: 'Needed to match central vs state jurisdiction.' },
    ],
    milestones: DEFAULT_MILESTONES,
    followUpActions: [
      { id: 'check-license', label: 'Confirm the business licence status on the official portal', channelNote: 'External official site: foscos.fssai.gov.in' },
      { id: 'check-notices', label: 'Check whether an updated circular or inspection notice is published', channelNote: 'Record the actual publication date shown on the document.' },
    ],
    statusHistory: [
      { date: '2026-12-25', status: 'Active Portal', note: 'Official portal URL verified in catalog review; no individual circular date asserted.', sourceType: RECORD_TIERS.OFFICIAL_PUBLIC },
    ],
  },
  {
    id: 'in-food-safety-connect',
    version: 1,
    recordTier: RECORD_TIERS.OFFICIAL_PUBLIC,
    title: 'Food Safety Connect — Consumer Grievance Portal',
    officialUrl: ALLOWLISTED_URLS['in-food-safety-connect'],
    jurisdiction: 'IN',
    responsibleAuthority: AUTHORITIES.IN_FSSAI,
    category: 'Grievance & Compliance Response',
    publishedDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-25',
    maxAgeDays: 30,
    publishedStatus: 'Active Portal',
    summary:
      'Official FSSAI consumer grievance route on FoSCoS for submitting food safety enquiries and checking status directly with the authority.',
    guidanceNote:
      'This tracker does not predict response timelines, penalties, or outcomes, and does not submit grievances on your behalf.',
    documentDependencies: [
      { id: 'incident-date', label: 'Date and approximate time of observation or purchase', required: true, note: 'Record factual timestamps only.' },
      { id: 'receipt-copy', label: 'Purchase receipt or invoice (masked if containing personal details)', required: false, note: 'Redact payment card details and full phone numbers.' },
      { id: 'product-photo', label: 'Packaging label, batch code, and best-before details (if packaged)', required: false, note: 'Avoid including faces or identity documents.' },
      { id: 'ack-ref', label: 'Official grievance acknowledgement number (after filing)', required: false, note: 'Do not store passwords, OTPs, or login tokens.' },
    ],
    milestones: DEFAULT_MILESTONES,
    followUpActions: [
      { id: 'submit-official', label: 'Submit enquiry directly via Food Safety Connect', channelNote: 'External official site: foscos.fssai.gov.in/consumergrievance/' },
      { id: 'track-ack', label: 'Track acknowledgement reference on the same portal', channelNote: 'Keep your private follow-up log updated locally.' },
    ],
    statusHistory: [
      { date: '2026-12-25', status: 'Active Portal', note: 'Grievance URL verified in catalog review; check live portal availability before filing.', sourceType: RECORD_TIERS.OFFICIAL_PUBLIC },
    ],
  },
  {
    id: 'in-hygiene-rating',
    version: 1,
    recordTier: RECORD_TIERS.OFFICIAL_PUBLIC,
    title: 'FSSAI Hygiene Rating Scheme Portal',
    officialUrl: ALLOWLISTED_URLS['in-hygiene-rating'],
    jurisdiction: 'IN',
    responsibleAuthority: AUTHORITIES.IN_FSSAI,
    category: 'Hygiene Rating & Audits',
    publishedDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-25',
    maxAgeDays: 45,
    publishedStatus: 'Active Portal',
    summary:
      'Official FSSAI portal for the Hygiene Rating Scheme, audit framework, and publicly listed hygiene scores for participating food establishments.',
    guidanceNote:
      'Participation and rating availability vary by establishment. Absence of a listing does not by itself confirm non-compliance.',
    documentDependencies: [
      { id: 'establishment-location', label: 'Establishment name and city/state', required: true, note: 'Matches against publicly listed entries.' },
      { id: 'rating-cert-date', label: 'Displayed hygiene rating certificate date (if seen)', required: false, note: 'Check validity directly on the official portal.' },
    ],
    milestones: DEFAULT_MILESTONES,
    followUpActions: [
      { id: 'check-rating', label: 'Look up the establishment listing on the Hygiene Rating portal', channelNote: 'External official site: hygiene.fssai.gov.in' },
      { id: 'note-date', label: 'Note the audit/display date shown on the official entry', channelNote: 'Distinguish official ratings from resident observations.' },
    ],
    statusHistory: [
      { date: '2026-12-25', status: 'Active Portal', note: 'Hygiene Rating portal URL verified in catalog review.', sourceType: RECORD_TIERS.OFFICIAL_PUBLIC },
    ],
  },
  {
    id: 'in-food-recall',
    version: 1,
    recordTier: RECORD_TIERS.OFFICIAL_PUBLIC,
    title: 'FoSCoS — Food Recall Information Portal',
    officialUrl: ALLOWLISTED_URLS['in-food-recall'],
    jurisdiction: 'IN',
    responsibleAuthority: AUTHORITIES.IN_FSSAI,
    category: 'Food Recalls & Alerts',
    publishedDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-25',
    maxAgeDays: 30,
    publishedStatus: 'Active Portal',
    summary:
      'Official FoSCoS reference page for published food recall notices and authority-issued recall information.',
    guidanceNote:
      'Always verify batch numbers and notice dates on the official recall document before drawing conclusions about a product.',
    documentDependencies: [
      { id: 'product-brand', label: 'Product brand and variant name', required: true, note: 'Use exact label wording.' },
      { id: 'batch-lot', label: 'Batch or lot number and manufacturing date', required: false, note: 'Compare against published official notice.' },
    ],
    milestones: DEFAULT_MILESTONES,
    followUpActions: [
      { id: 'verify-batch', label: 'Cross-check product batch details against the official recall listing', channelNote: 'External official site: foscos.fssai.gov.in/food-recall' },
    ],
    statusHistory: [
      { date: '2026-12-25', status: 'Active Portal', note: 'FoSCoS food recall URL verified in catalog review.', sourceType: RECORD_TIERS.OFFICIAL_PUBLIC },
    ],
  },
  {
    id: 'in-fssai-regulatory',
    version: 1,
    recordTier: RECORD_TIERS.OFFICIAL_PUBLIC,
    title: 'FSSAI Main Regulatory Website & Orders',
    officialUrl: ALLOWLISTED_URLS['in-fssai-regulatory'],
    jurisdiction: 'IN',
    responsibleAuthority: AUTHORITIES.IN_FSSAI,
    category: 'Inspection Notices & Licensing',
    publishedDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-25',
    maxAgeDays: 60,
    publishedStatus: 'Guidance Only',
    summary:
      'Primary national regulatory site for Food Safety and Standards regulations, advisories, inspection guidelines, and official orders.',
    guidanceNote:
      'Verify whether a newer amendment or superseding order has been published before referencing older notices.',
    documentDependencies: [
      { id: 'notice-ref', label: 'Order, circular, or advisory number (if known)', required: false, note: 'Helps locate the exact official document.' },
      { id: 'effective-date-check', label: 'Verify effective date on the official PDF', required: true, note: 'Do not assume draft notices are in force.' },
    ],
    milestones: DEFAULT_MILESTONES,
    followUpActions: [
      { id: 'confirm-amendments', label: 'Check the official orders/advisories section for superseding updates', channelNote: 'External official site: www.fssai.gov.in' },
    ],
    statusHistory: [
      { date: '2026-12-25', status: 'Guidance Only', note: 'Main FSSAI site URL verified in catalog review.', sourceType: RECORD_TIERS.OFFICIAL_PUBLIC },
    ],
  },
  {
    id: 'mh-fda-portal',
    version: 1,
    recordTier: RECORD_TIERS.OFFICIAL_PUBLIC,
    title: 'Maharashtra FDA — Food Safety Department Portal',
    officialUrl: ALLOWLISTED_URLS['mh-fda-portal'],
    jurisdiction: 'MH',
    responsibleAuthority: AUTHORITIES.MH_FDA,
    category: 'State Food Authority',
    publishedDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-25',
    maxAgeDays: 60,
    publishedStatus: 'Active Portal',
    summary:
      'Official portal of the Food and Drug Administration, Maharashtra, publishing state-level food safety updates and department notices.',
    guidanceNote:
      'Applies to matters within Maharashtra jurisdiction. Confirm whether central or state licensing applies before choosing a filing route.',
    documentDependencies: [
      { id: 'mh-district', label: 'District or municipal area in Maharashtra', required: true, note: 'Identifies local state office jurisdiction.' },
      { id: 'mh-notice-copy', label: 'Notice reference or public circular title (if referencing one)', required: false, note: 'Keep only public references.' },
    ],
    milestones: DEFAULT_MILESTONES,
    followUpActions: [
      { id: 'check-mh-notices', label: 'Review published notices on the Maharashtra FDA portal', channelNote: 'External official site: fda.maharashtra.gov.in' },
    ],
    statusHistory: [
      { date: '2026-12-25', status: 'Active Portal', note: 'Maharashtra FDA official URL verified in catalog review.', sourceType: RECORD_TIERS.OFFICIAL_PUBLIC },
    ],
  },
  {
    id: 'mh-fda-complaints',
    version: 1,
    recordTier: RECORD_TIERS.OFFICIAL_PUBLIC,
    title: 'Maharashtra FDA — Complaint & Grievance Portal',
    officialUrl: ALLOWLISTED_URLS['mh-fda-complaints'],
    jurisdiction: 'MH',
    responsibleAuthority: AUTHORITIES.MH_FDA,
    category: 'Grievance & Compliance Response',
    publishedDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-25',
    maxAgeDays: 30,
    publishedStatus: 'Active Portal',
    summary:
      'Dedicated Maharashtra FDA online portal for submitting state-level food safety complaints and recording grievance acknowledgement details.',
    guidanceNote:
      'This tracker does not invent SLA timelines, fees, or outcomes. Check the live Maharashtra FDA portal for current instructions.',
    documentDependencies: [
      { id: 'mh-location', label: 'Establishment address and district in Maharashtra', required: true, note: 'Required for jurisdiction routing.' },
      { id: 'mh-evidence', label: 'Masked receipt or product packaging details', required: false, note: 'Never upload identity numbers or passwords.' },
    ],
    milestones: DEFAULT_MILESTONES,
    followUpActions: [
      { id: 'mh-file-direct', label: 'Verify instructions and submit directly on the Maharashtra FDA portal', channelNote: 'External official site: complaints.mahafda.in' },
      { id: 'mh-save-ref', label: 'Log only the non-sensitive reference ID locally', channelNote: 'Private notes remain in your browser only.' },
    ],
    statusHistory: [
      { date: '2026-12-25', status: 'Active Portal', note: 'Maharashtra FDA complaint URL verified in catalog review.', sourceType: RECORD_TIERS.OFFICIAL_PUBLIC },
    ],
  },
  {
    id: 'tn-fsda-portal',
    version: 1,
    recordTier: RECORD_TIERS.OFFICIAL_PUBLIC,
    title: 'Tamil Nadu Food Safety & Drug Administration Portal',
    officialUrl: ALLOWLISTED_URLS['tn-fsda-portal'],
    jurisdiction: 'TN',
    responsibleAuthority: AUTHORITIES.TN_FSDA,
    category: 'State Food Authority',
    publishedDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-25',
    maxAgeDays: 45,
    publishedStatus: 'Active Portal',
    summary:
      'Official portal for Tamil Nadu Food Safety and Drug Administration Department announcements, guidance, and state food safety information.',
    guidanceNote:
      'Use only for matters within Tamil Nadu. For national licensing and grievances, also consult FoSCoS.',
    documentDependencies: [
      { id: 'tn-district', label: 'District or urban local body in Tamil Nadu', required: true, note: 'Confirms state office coverage.' },
      { id: 'tn-doc-date', label: 'Date of purchase, notice, or observation', required: true, note: 'Factual date only.' },
    ],
    milestones: DEFAULT_MILESTONES,
    followUpActions: [
      { id: 'tn-review', label: 'Check official guidance on the Tamil Nadu FSDA portal', channelNote: 'External official site: foodsafety.tn.gov.in' },
    ],
    statusHistory: [
      { date: '2026-12-25', status: 'Active Portal', note: 'Tamil Nadu FSDA URL verified in catalog review.', sourceType: RECORD_TIERS.OFFICIAL_PUBLIC },
    ],
  },
  {
    id: 'dl-dfs-portal',
    version: 1,
    recordTier: RECORD_TIERS.OFFICIAL_PUBLIC,
    title: 'Delhi Department of Food Safety Official Portal',
    officialUrl: ALLOWLISTED_URLS['dl-dfs-portal'],
    jurisdiction: 'DL',
    responsibleAuthority: AUTHORITIES.DL_DFS,
    category: 'State Food Authority',
    publishedDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-25',
    maxAgeDays: 45,
    publishedStatus: 'Active Portal',
    summary:
      'Official Government of NCT of Delhi portal for food safety administration notices, orders, and departmental guidance.',
    guidanceNote:
      'Use only for establishments or notices within NCT of Delhi. Confirm live contact details directly on the official website.',
    documentDependencies: [
      { id: 'dl-zone', label: 'Zone or district within NCT of Delhi', required: true, note: 'Helps match local designated office.' },
      { id: 'dl-ref', label: 'Notice reference or business detail (if available)', required: false, note: 'Avoid including personal ID numbers.' },
    ],
    milestones: DEFAULT_MILESTONES,
    followUpActions: [
      { id: 'dl-review', label: 'Verify notices and current routes on the Delhi Food Safety portal', channelNote: 'External official site: foodsafety.delhi.gov.in' },
    ],
    statusHistory: [
      { date: '2026-12-25', status: 'Active Portal', note: 'Delhi Department of Food Safety URL verified in catalog review.', sourceType: RECORD_TIERS.OFFICIAL_PUBLIC },
    ],
  },
];

export const todayUtc = () => new Date().toISOString().slice(0, 10);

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
  if (!OFFICIAL_HOSTS.includes(parsed.hostname)) {
    return false;
  }
  if (expectedId && Object.hasOwn(ALLOWLISTED_URLS, expectedId)) {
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

export const records = indexRecords(RAW_RECORDS);

export function getFilterOptions(rows = records) {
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
