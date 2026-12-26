// Authoritative public-source catalog for the District Road Safety Audit
// Recommendation and Corrective Work Follow-up Explorer (#5460).
// Every URL below is an official HTTPS government portal already referenced in this
// repository. No contacts, fees, deadlines, eligibility rules, or outcomes are invented.

export const JURISDICTIONS = {
  'IN-NAT': 'National (Central Highways & Frameworks)',
  MH: 'Maharashtra',
  TN: 'Tamil Nadu',
};

export const AUTHORITIES = {
  morth: 'Ministry of Road Transport and Highways (MoRTH)',
  nhai: 'National Highways Authority of India (NHAI)',
  eprocure: 'Central Public Procurement Portal (eProcure)',
  indiacode: 'India Code (Legislative Repository)',
  rti_central: 'Central RTI Online Portal',
  cpgrams: 'CPGRAMS (Central Public Grievance Portal)',
  mh_transport: 'Maharashtra Motor Vehicles Department',
  tn_transport: 'Tamil Nadu State Transport Authority',
};

export const ALLOWED_HOSTS = {
  morth: ['morth.nic.in', 'parivahan.gov.in'],
  nhai: ['nhai.gov.in'],
  eprocure: ['eprocure.gov.in'],
  indiacode: ['indiacode.gov.in'],
  rti_central: ['rtionline.gov.in'],
  cpgrams: ['pgportal.gov.in'],
  mh_transport: ['transport.maharashtra.gov.in'],
  tn_transport: ['tnsta.gov.in'],
};

export const CATEGORIES = [
  'Audit Recommendation',
  'Corrective Work & Tender',
  'Legal & Oversight Framework',
  'Enquiry & RTI',
  'Grievance & Follow-up',
];

export const PROCESS_STAGES = {
  audit_published: 'Audit recommendation published',
  notice_issued: 'Notice or circular reviewed',
  work_tendered: 'Corrective work tender / award checked',
  work_in_progress: 'Corrective work follow-up',
  enquiry_followup: 'Resident enquiry or grievance follow-up',
  post_work_review: 'Post-work review confirmation',
};

export const PUBLISHED_STATUS_FILTERS = {
  checked: 'Source checked',
  stale: 'Stale · confirm with authority',
  disputed: 'Disputed / correction required',
  unverified: 'Review unavailable · unverified',
  retired: 'Retired',
};

export const REVIEW_REASONS = [
  'Broken link',
  'Conflicting information',
  'Wrong jurisdiction',
  'Outdated guidance',
];

export const REVIEW_ACTIONS = {
  approve: 'approved',
  reject: 'rejected',
  revise: 'revise',
  retire: 'retired',
};

export const OFFICIAL_CHECKED_DATE = '2026-12-25';

export const records = [
  {
    id: 'in-nat-audit-framework',
    jurisdiction: 'IN-NAT',
    authorityId: 'morth',
    category: 'Audit Recommendation',
    processStage: 'audit_published',
    noticeType: 'Public Portal & Circulars',
    title: 'MoRTH Road Safety Audit Guidelines & Blackspot Circulars',
    url: 'https://morth.nic.in/',
    publishedDate: null,
    effectiveDate: null,
    checked: OFFICIAL_CHECKED_DATE,
    staleAfterDays: 60,
    version: 1,
    fact: 'MoRTH publishes national road-safety audit frameworks, blackspot identification criteria, and engineering rectification circulars on its official portal.',
    tip: 'Use this portal to confirm whether a published circular or audit guideline applies to the road category in your district before citing it in an enquiry.',
    dependencies: [
      'Published audit or circular title (if available)',
      'Road category and public junction landmark',
      'Responsible road-owning agency name',
    ],
    nextStepId: 'in-nat-nhai-rectification',
    aliases: 'morth circular audit guideline blackspot district safety committee drsc',
  },
  {
    id: 'in-nat-edar-reporting',
    jurisdiction: 'IN-NAT',
    authorityId: 'morth',
    category: 'Audit Recommendation',
    processStage: 'audit_published',
    noticeType: 'Aggregate Reporting Portal',
    title: 'Parivahan Sewa / Aggregate Road-Safety Reporting Framework',
    url: 'https://parivahan.gov.in/',
    publishedDate: null,
    effectiveDate: null,
    checked: OFFICIAL_CHECKED_DATE,
    staleAfterDays: 60,
    version: 1,
    fact: 'Parivahan Sewa provides the national road-transport portal supporting aggregate road-safety reporting frameworks.',
    tip: 'Keep notes focused on aggregate road engineering conditions. Never record crash-victim names, medical details, FIR numbers, or vehicle plates.',
    dependencies: [
      'Public corridor or stretch name',
      'Aggregate audit period label (if published)',
    ],
    nextStepId: 'in-nat-audit-framework',
    aliases: 'parivahan edar irad aggregate report crash corridor safety data',
  },
  {
    id: 'in-nat-nhai-rectification',
    jurisdiction: 'IN-NAT',
    authorityId: 'nhai',
    category: 'Corrective Work & Tender',
    processStage: 'work_in_progress',
    noticeType: 'Agency Status Portal',
    title: 'NHAI Highway Safety & Blackspot Rectification Portal',
    url: 'https://nhai.gov.in/',
    publishedDate: null,
    effectiveDate: null,
    checked: OFFICIAL_CHECKED_DATE,
    staleAfterDays: 45,
    version: 1,
    fact: 'NHAI publishes information on National Highway safety corridor works and rectification status managed by its Project Implementation Units.',
    tip: 'Confirm whether the stretch is a National Highway managed by NHAI before asking NHAI. State highways, MDRs, and municipal roads are handled by other agencies.',
    dependencies: [
      'Highway number and public chainage / landmark',
      'Published sanction or project notice title (if available)',
      'Previous acknowledgement label (if any)',
    ],
    nextStepId: 'in-nat-tender-portal',
    aliases: 'nhai piu national highway rectification corrective work remedial',
  },
  {
    id: 'in-nat-tender-portal',
    jurisdiction: 'IN-NAT',
    authorityId: 'eprocure',
    category: 'Corrective Work & Tender',
    processStage: 'work_tendered',
    noticeType: 'Tender & Award Register',
    title: 'Central Public Procurement Portal (eProcure)',
    url: 'https://eprocure.gov.in/',
    publishedDate: null,
    effectiveDate: null,
    checked: OFFICIAL_CHECKED_DATE,
    staleAfterDays: 30,
    version: 1,
    fact: 'eProcure publishes government tender notices, corrigenda, and contract award records uploaded by participating departments.',
    tip: 'Check the tender title, publishing office, and corrigendum dates directly on the portal. A floated tender does not confirm work started or finished on site.',
    dependencies: [
      'Tender ID or published notice title (if available)',
      'Publishing authority and district/division name',
    ],
    nextStepId: 'in-nat-cpgrams',
    aliases: 'tender eprocure work order loa award corrigendum contract remedial',
  },
  {
    id: 'in-nat-mv-act-framework',
    jurisdiction: 'IN-NAT',
    authorityId: 'indiacode',
    category: 'Legal & Oversight Framework',
    processStage: 'notice_issued',
    noticeType: 'Statutory Repository',
    title: 'India Code — Motor Vehicles Act, 1988 & RTI Act, 2005',
    url: 'https://indiacode.gov.in/',
    publishedDate: null,
    effectiveDate: null,
    checked: OFFICIAL_CHECKED_DATE,
    staleAfterDays: 90,
    version: 1,
    fact: 'India Code hosts central statutory texts, including the Motor Vehicles Act, 1988 and the Right to Information Act, 2005.',
    tip: 'Read the latest consolidated text and state-specific amendments before relying on any statutory provision. This explorer is not legal advice.',
    dependencies: [
      'Exact Act title and section reference from official text',
    ],
    nextStepId: 'in-nat-rti-online',
    aliases: 'india code motor vehicles act 198a rti act 2005 statute law',
  },
  {
    id: 'in-nat-morth-accident-report',
    jurisdiction: 'IN-NAT',
    authorityId: 'morth',
    category: 'Legal & Oversight Framework',
    processStage: 'post_work_review',
    noticeType: 'Annual Statistical Publication',
    title: 'MoRTH Road Accidents in India Publications',
    url: 'https://morth.nic.in/road-accident-in-india',
    publishedDate: null,
    effectiveDate: null,
    checked: OFFICIAL_CHECKED_DATE,
    staleAfterDays: 90,
    version: 1,
    fact: 'MoRTH publishes aggregate annual road-safety statistical reports for public reference.',
    tip: 'Annual national statistics do not verify completion or effectiveness of a specific local corrective work. Check the responsible authority for site-level audit reviews.',
    dependencies: [
      'Publication year and table reference',
    ],
    nextStepId: 'in-nat-audit-framework',
    aliases: 'annual report statistics road accidents india morth review',
  },
  {
    id: 'in-nat-rti-online',
    jurisdiction: 'IN-NAT',
    authorityId: 'rti_central',
    category: 'Enquiry & RTI',
    processStage: 'enquiry_followup',
    noticeType: 'Central Enquiry Channel',
    title: 'Central RTI Online Portal',
    url: 'https://rtionline.gov.in/',
    publishedDate: null,
    effectiveDate: null,
    checked: OFFICIAL_CHECKED_DATE,
    staleAfterDays: 45,
    version: 1,
    fact: 'RTI Online accepts Right to Information applications and first appeals addressed to listed central public authorities.',
    tip: 'Confirm directly on the portal which public authority holds the audit record, along with applicable fees and timelines. State departments use their own RTI channels.',
    dependencies: [
      'Exact central public authority holding the audit record',
      'Specific record description (audit reference, work status, or post-work review)',
      'Previous acknowledgement label (for follow-up or appeal)',
    ],
    nextStepId: 'in-nat-cpgrams',
    aliases: 'rti right to information public authority copy audit report appeal',
  },
  {
    id: 'in-nat-cpgrams',
    jurisdiction: 'IN-NAT',
    authorityId: 'cpgrams',
    category: 'Grievance & Follow-up',
    processStage: 'enquiry_followup',
    noticeType: 'Grievance Tracking Portal',
    title: 'CPGRAMS Public Grievance Redressal & Status Portal',
    url: 'https://pgportal.gov.in/',
    publishedDate: null,
    effectiveDate: null,
    checked: OFFICIAL_CHECKED_DATE,
    staleAfterDays: 30,
    version: 1,
    fact: 'CPGRAMS provides a central portal to submit and track public grievances routed to participating central ministries and agencies.',
    tip: 'Use CPGRAMS only for central authorities listed there. Keep official registration numbers private and confirm status directly on the portal.',
    dependencies: [
      'Responsible central authority selected on the portal',
      'Neutral summary of the published audit gap or follow-up question',
      'Existing acknowledgement label (if checking status)',
    ],
    aliases: 'cpgrams grievance complaint status tracking follow-up response',
  },
  {
    id: 'mh-transport-portal',
    jurisdiction: 'MH',
    authorityId: 'mh_transport',
    category: 'Audit Recommendation',
    processStage: 'audit_published',
    noticeType: 'State Authority Portal',
    title: 'Maharashtra Motor Vehicles Department Portal',
    url: 'https://transport.maharashtra.gov.in/',
    publishedDate: null,
    effectiveDate: null,
    checked: OFFICIAL_CHECKED_DATE,
    staleAfterDays: 45,
    version: 1,
    fact: 'Maharashtra Motor Vehicles Department publishes state transport notices and road-safety links for Maharashtra.',
    tip: 'Confirm district road-owning responsibility (State PWD, NHAI, or Municipal body) directly with the district office before preparing a corrective-work enquiry.',
    dependencies: [
      'District name and public road / junction landmark',
      'Published notice title or date (if available)',
    ],
    nextStepId: 'in-nat-tender-portal',
    aliases: 'maharashtra state transport rto pwd district road safety committee',
  },
  {
    id: 'tn-transport-portal',
    jurisdiction: 'TN',
    authorityId: 'tn_transport',
    category: 'Audit Recommendation',
    processStage: 'audit_published',
    noticeType: 'State Authority Portal',
    title: 'Tamil Nadu State Transport Authority Portal',
    url: 'https://tnsta.gov.in/',
    publishedDate: null,
    effectiveDate: null,
    checked: OFFICIAL_CHECKED_DATE,
    staleAfterDays: 45,
    version: 1,
    fact: 'Tamil Nadu State Transport Authority hosts state transport department notices and public information links for Tamil Nadu.',
    tip: 'Check whether the road belongs to Highways Department, NHAI, or a local body before submitting an enquiry. Keep any official reference number private.',
    dependencies: [
      'District name and public road / junction landmark',
      'Published notice title or date (if available)',
    ],
    nextStepId: 'in-nat-tender-portal',
    aliases: 'tamil nadu tnsta highways district road safety committee drsc',
  },
];

export const today = () => new Date().toISOString().slice(0, 10);

export function validDate(d) {
  return (
    typeof d === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(d) &&
    Number.isFinite(Date.parse(d)) &&
    new Date(d).toISOString().slice(0, 10) === d
  );
}

export function daysSince(fromDate, toDate = today()) {
  if (!validDate(fromDate) || !validDate(toDate)) return null;
  return Math.floor((Date.parse(toDate) - Date.parse(fromDate)) / 86400000);
}

export function isStaleSource(row, referenceDate = today()) {
  if (!row || !validDate(row.checked) || !validDate(referenceDate)) return false;
  if (row.checked > referenceDate) return false;
  const age = daysSince(row.checked, referenceDate);
  return age !== null && age >= row.staleAfterDays;
}

export function indexRecords(rows) {
  const map = new Map();
  for (const row of rows) {
    if (
      !row ||
      row.version !== 1 ||
      ![row.id, row.title, row.fact, row.tip, row.url, row.noticeType].every(
        (v) => typeof v === 'string' && v.trim(),
      ) ||
      !/^[a-z0-9-]+$/.test(row.id) ||
      !Object.hasOwn(JURISDICTIONS, row.jurisdiction) ||
      !Object.hasOwn(AUTHORITIES, row.authorityId) ||
      !CATEGORIES.includes(row.category) ||
      !Object.hasOwn(PROCESS_STAGES, row.processStage) ||
      !Array.isArray(row.dependencies) ||
      row.dependencies.some((d) => typeof d !== 'string' || !d.trim()) ||
      !Number.isInteger(row.staleAfterDays) ||
      row.staleAfterDays < 1 ||
      !validDate(row.checked) ||
      (row.publishedDate !== null &&
        (!validDate(row.publishedDate) || row.publishedDate > row.checked)) ||
      (row.effectiveDate !== null &&
        (!validDate(row.effectiveDate) || row.effectiveDate > row.checked)) ||
      (row.publishedDate !== null &&
        row.effectiveDate !== null &&
        row.effectiveDate < row.publishedDate)
    ) {
      throw new Error('Incomplete or invalid source record');
    }

    let parsed;
    try {
      parsed = new URL(row.url);
    } catch {
      throw new Error('Invalid source URL');
    }

    const allowedHosts = ALLOWED_HOSTS[row.authorityId] || [];
    if (
      parsed.protocol !== 'https:' ||
      parsed.username ||
      parsed.password ||
      !allowedHosts.includes(parsed.hostname)
    ) {
      throw new Error('Invalid or untrusted source destination');
    }

    const prior = map.get(row.id);
    if (prior && JSON.stringify(prior) !== JSON.stringify(row)) {
      throw new Error('Conflicting source record');
    }
    map.set(row.id, row);
  }

  for (const row of map.values()) {
    if (row.nextStepId !== undefined) {
      if (row.nextStepId === row.id || !map.has(row.nextStepId)) {
        throw new Error('Invalid next-step dependency link');
      }
    }
  }

  return [...map.values()].sort((a, b) => a.id.localeCompare(b.id, 'en'));
}

export function sourceStatus(row, decision, referenceDate = today()) {
  if (decision === 'retired') return 'Retired';
  if (!validDate(row.checked) || !validDate(referenceDate) || row.checked > referenceDate) {
    return 'Unverified date';
  }
  const stale = isStaleSource(row, referenceDate);
  if (stale) {
    return ['pending', 'revise'].includes(decision)
      ? 'Stale · disputed · confirm with authority'
      : 'Stale · confirm with authority';
  }
  return (
    {
      approved: 'Source checked',
      pending: 'Disputed · review pending',
      revise: 'Correction required',
      retired: 'Retired',
      rejected: 'Dispute rejected · check original',
    }[decision] || 'Review unavailable · unverified'
  );
}

export function statusBucket(row, decision, referenceDate = today()) {
  if (decision === 'retired') return 'retired';
  if (isStaleSource(row, referenceDate)) return 'stale';
  if (['pending', 'revise'].includes(decision)) return 'disputed';
  if (decision === 'approved') return 'checked';
  return 'unverified';
}

export function searchRecords(
  rows,
  {
    jurisdiction = '',
    authorityId = '',
    category = '',
    publishedStatus = '',
    dateFrom = '',
    dateTo = '',
    query = '',
  } = {},
  reviews = {},
  referenceDate = today(),
) {
  const words = query
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  return rows.filter((row) => {
    if (jurisdiction && row.jurisdiction !== jurisdiction) return false;
    if (authorityId && row.authorityId !== authorityId) return false;
    if (category && row.category !== category) return false;
    if (
      publishedStatus &&
      statusBucket(row, reviews[row.id]?.state, referenceDate) !== publishedStatus
    ) {
      return false;
    }

    const recordDate = row.effectiveDate || row.publishedDate || row.checked;
    if (dateFrom && validDate(dateFrom) && recordDate < dateFrom) return false;
    if (dateTo && validDate(dateTo) && recordDate > dateTo) return false;

    if (!words.length) return true;

    const haystack = [
      row.id,
      row.title,
      row.jurisdiction,
      JURISDICTIONS[row.jurisdiction],
      row.authorityId,
      AUTHORITIES[row.authorityId],
      row.category,
      PROCESS_STAGES[row.processStage],
      row.noticeType,
      row.fact,
      row.tip,
      row.url,
      row.aliases || '',
      ...row.dependencies,
    ]
      .join(' ')
      .toLowerCase();

    return words.every((w) => haystack.includes(w));
  });
}

export function buildCitation(row, statusLabel) {
  return [
    row.id,
    row.title,
    AUTHORITIES[row.authorityId] || row.authorityId,
    JURISDICTIONS[row.jurisdiction] || row.jurisdiction,
    row.url,
    'Published: ' + (row.publishedDate || 'unavailable'),
    'Effective: ' + (row.effectiveDate || 'unavailable'),
    'Last verified: ' + row.checked,
    statusLabel,
  ].join(' · ');
}
