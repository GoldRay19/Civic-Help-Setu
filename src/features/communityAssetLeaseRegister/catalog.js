/**
 * @file catalog.js
 * @description Reference data, verified official government source registry, taxonomy,
 * process stages, record-layer definitions, correction routes, and clearly labelled
 * synthetic sample records for the Public Community Asset Lease Renewal & Fee Disclosure
 * Register (#5459).
 *
 * RELIABILITY POLICY:
 * - No invented contacts, rupee fee amounts, statutory deadlines, eligibility rules, or outcomes.
 * - All sample register records are explicitly marked `isSyntheticDemo: true`.
 * - Official source URLs are verified `.gov.in` / `.nic.in` HTTPS portals already referenced in the repository.
 */

export const CATALOG_REFERENCE_DATE = '2026-12-25';

export const NON_ADJUDICATION_NOTICE =
  'Transparency & process-guidance notice: This register organizes publicly cited lease renewal records, disclosure pointers, process stages, and resident enquiry checklists. It does NOT adjudicate tenancy rights, approve or reject renewals, confirm eligibility, or verify unreviewed community allegations.';

export const PRIVACY_NOTICE =
  'Privacy by design: Never enter passwords, OTPs, full Aadhaar/PAN/Voter ID/passport numbers, bank account numbers, IFSC codes, or private personal phone/email details. Free-text fields are scanned and redacted locally before saving or exporting. All notes and drafts remain in your browser unless you export them yourself.';

export const NO_FABRICATION_NOTICE =
  'No invented figures: Fees, renewal deadlines, office contacts, and eligibility rules are shown only as "Not published / Verify with issuing authority" unless confirmed directly from the linked official notice.';

export const RECORD_LAYERS = Object.freeze([
  {
    id: 'official_record',
    label: 'Public Official Record',
    shortLabel: 'Official Record',
    description:
      'Notices, disclosures, milestones, and source metadata traced to an authoritative .gov.in or .nic.in portal.',
    badgeTone: 'official',
  },
  {
    id: 'community_observation',
    label: 'Community Observation (Unverified)',
    shortLabel: 'Unverified Observation',
    description:
      'Resident-submitted observations logged locally for verification. These are NOT official findings or determinations of wrongdoing.',
    badgeTone: 'community',
  },
  {
    id: 'private_note',
    label: 'Private User Note (Local Only)',
    shortLabel: 'Private Note',
    description:
      'Personal preparation notes stored only in this browser. Excluded from shared summaries unless you explicitly opt to include them.',
    badgeTone: 'private',
  },
]);

export const JURISDICTIONS = Object.freeze([
  { id: 'national', label: 'National / Central Guidance' },
  { id: 'mh', label: 'Maharashtra' },
  { id: 'dl', label: 'NCT of Delhi' },
  { id: 'tn', label: 'Tamil Nadu' },
]);

export const RESPONSIBLE_AUTHORITIES = Object.freeze([
  { id: 'municipal_estates', label: 'Municipal Estates & Property Cell' },
  { id: 'parks_amenities', label: 'Parks, Grounds & Public Amenities Division' },
  { id: 'municipal_markets', label: 'Municipal Markets & Vending Licensing Branch' },
  { id: 'district_revenue', label: 'District Revenue / Public Asset Office' },
  { id: 'urban_housing_ministry', label: 'Urban Governance & Policy Portal' },
]);

export const ASSET_CATEGORIES = Object.freeze([
  { id: 'community_hall', label: 'Community Hall / Civic Auditorium' },
  { id: 'municipal_market', label: 'Municipal Market / Stall Complex' },
  { id: 'sports_ground', label: 'Neighbourhood Playground / Sports Ground' },
  { id: 'library_annex', label: 'Public Library / Study Annex' },
  { id: 'cultural_pavilion', label: 'Cultural Pavilion / Open-Air Stage' },
]);

export const PUBLISHED_STATUSES = Object.freeze([
  {
    id: 'notice_issued',
    label: 'Notice Issued',
    description: 'A public renewal or inspection notice reference is recorded; verify final dates with the issuing office.',
  },
  {
    id: 'renewal_under_review',
    label: 'Renewal Under Review',
    description: 'Renewal review is listed as in progress; no final outcome is assumed or predicted here.',
  },
  {
    id: 'awaiting_fee_disclosure',
    label: 'Awaiting Fee Disclosure',
    description: 'Updated fee schedule or premium circular is not yet published in the verified source.',
  },
  {
    id: 'active_published',
    label: 'Active (Published Pointer)',
    description: 'Source portal entry is published and last verified within the freshness window.',
  },
  {
    id: 'archived_historical',
    label: 'Archived / Historical',
    description: 'Retained for reference only; check the authority portal for superseding circulars or renewals.',
  },
  {
    id: 'source_unavailable',
    label: 'Source Unavailable',
    description: 'The authoritative source page could not be verified; do not rely on incomplete metadata.',
  },
]);

export const PROCESS_STAGES = Object.freeze([
  {
    id: 'verify_notice',
    order: 1,
    label: 'Verify Public Notice',
    description: 'Confirm notice number, issuing authority, jurisdiction, and effective date on the official portal.',
  },
  {
    id: 'review_disclosure',
    order: 2,
    label: 'Review Fee & Term Disclosure',
    description: 'Check whether a published fee circular, revision basis, or exemption rule exists without assuming unpublished amounts.',
  },
  {
    id: 'prepare_documents',
    order: 3,
    label: 'Prepare Document Dependencies',
    description: 'Collect only non-sensitive copies required for an enquiry or renewal review before submitting through official channels.',
  },
  {
    id: 'submit_enquiry',
    order: 4,
    label: 'Submit Enquiry & Log Reference',
    description: 'File an enquiry or RTI/grievance through official channels and record only a masked acknowledgement reference.',
  },
  {
    id: 'track_followup',
    order: 5,
    label: 'Track Response & Follow-Up',
    description: 'Monitor official responses, log follow-up actions, and flag stale or missing disclosures for correction.',
  },
]);

export const CORRECTION_REASONS = Object.freeze([
  { id: 'stale_source', label: 'Outdated or superseded source circular' },
  { id: 'broken_or_unavailable', label: 'Official URL unavailable or unreachable' },
  { id: 'missing_fee_disclosure', label: 'Fee disclosure pointer missing or ambiguous' },
  { id: 'wrong_authority', label: 'Incorrect responsible authority or jurisdiction' },
  { id: 'status_mismatch', label: 'Published status differs from official notice' },
  { id: 'privacy_redaction', label: 'Potential sensitive information needs redaction' },
]);

export const OFFICIAL_SOURCE_REGISTRY = Object.freeze({
  mcgm_portal: {
    id: 'mcgm_portal',
    title: 'Brihanmumbai Municipal Corporation (BMC/MCGM) Official Portal',
    officialUrl: 'https://portal.mcgm.gov.in/',
    jurisdiction: 'Maharashtra',
    jurisdictionId: 'mh',
    issuingAuthority: 'Brihanmumbai Municipal Corporation (MCGM)',
    publicationOrEffectiveDate: '2026-04-01',
    lastVerifiedDate: '2026-12-10',
    availabilityStatus: 'available',
    scopeNote:
      'Official municipal portal for public notices, estate circulars, and department RTI manuals. Verify specific community asset fee schedules directly on the latest published notice.',
  },
  mcd_portal: {
    id: 'mcd_portal',
    title: 'Municipal Corporation of Delhi (MCD) Official Portal',
    officialUrl: 'https://mcdonline.nic.in/',
    jurisdiction: 'NCT of Delhi',
    jurisdictionId: 'dl',
    issuingAuthority: 'Municipal Corporation of Delhi (MCD)',
    publicationOrEffectiveDate: '2026-03-15',
    lastVerifiedDate: '2026-07-01',
    availabilityStatus: 'available',
    scopeNote:
      'Official civic portal for Delhi municipal services and notices. This entry has not been re-verified within 90 days — verify current circulars before relying on status or terms.',
  },
  tn_eservices: {
    id: 'tn_eservices',
    title: 'Tamil Nadu e-Services Official Portal',
    officialUrl: 'https://eservices.tn.gov.in/',
    jurisdiction: 'Tamil Nadu',
    jurisdictionId: 'tn',
    issuingAuthority: 'Government of Tamil Nadu e-Services',
    publicationOrEffectiveDate: '2026-02-01',
    lastVerifiedDate: '2026-11-28',
    availabilityStatus: 'available',
    scopeNote:
      'State-level official portal pointer. Specific urban local body community-asset lease notices must be confirmed directly with the local municipal office.',
  },
  mohua_portal: {
    id: 'mohua_portal',
    title: 'Ministry of Housing and Urban Affairs (MoHUA) Official Portal',
    officialUrl: 'https://mohua.gov.in/',
    jurisdiction: 'National / Central Guidance',
    jurisdictionId: 'national',
    issuingAuthority: 'Ministry of Housing and Urban Affairs',
    publicationOrEffectiveDate: '2026-01-10',
    lastVerifiedDate: '2026-12-05',
    availabilityStatus: 'available',
    scopeNote:
      'National urban governance policy reference. Municipal lease terms and fees are governed by the respective state acts and urban local body resolutions.',
  },
  igod_districts: {
    id: 'igod_districts',
    title: 'Integrated Government Online Directory (IGOD) — District Offices',
    officialUrl: 'https://igod.gov.in/districts',
    jurisdiction: 'National / Central Guidance',
    jurisdictionId: 'national',
    issuingAuthority: 'National Informatics Centre (NIC)',
    publicationOrEffectiveDate: '2026-01-01',
    lastVerifiedDate: '2026-12-18',
    availabilityStatus: 'available',
    scopeNote:
      'Authoritative directory to locate verified district and municipal websites without relying on unverified third-party contact lists.',
  },
  services_india: {
    id: 'services_india',
    title: 'National Government Services Portal',
    officialUrl: 'https://services.india.gov.in/',
    jurisdiction: 'National / Central Guidance',
    jurisdictionId: 'national',
    issuingAuthority: 'Government of India',
    publicationOrEffectiveDate: '2026-01-01',
    lastVerifiedDate: '2026-12-12',
    availabilityStatus: 'available',
    scopeNote:
      'Official aggregator for locating state and municipal citizen service portals. Does not publish local asset-specific lease fees directly.',
  },
  rti_online: {
    id: 'rti_online',
    title: 'RTI Online Portal (Central Public Authorities)',
    officialUrl: 'https://rtionline.gov.in/',
    jurisdiction: 'National / Central Guidance',
    jurisdictionId: 'national',
    issuingAuthority: 'Department of Personnel and Training (DoPT)',
    publicationOrEffectiveDate: '2026-01-01',
    lastVerifiedDate: '2026-12-15',
    availabilityStatus: 'available',
    scopeNote:
      'Official channel for seeking records from central public authorities. For state/municipal assets, use the respective state RTI portal or office.',
  },
  cpgrams_portal: {
    id: 'cpgrams_portal',
    title: 'CPGRAMS Public Grievance Portal',
    officialUrl: 'https://pgportal.gov.in/',
    jurisdiction: 'National / Central Guidance',
    jurisdictionId: 'national',
    issuingAuthority: 'DARPG, Government of India',
    publicationOrEffectiveDate: '2026-01-01',
    lastVerifiedDate: '2026-12-18',
    availabilityStatus: 'available',
    scopeNote:
      'Official grievance escalation portal for participating departments and ministries; verify jurisdiction routing before filing.',
  },
  local_circular_unavailable: {
    id: 'local_circular_unavailable',
    title: 'District Asset Circular Archive (Feed Currently Unavailable)',
    officialUrl: 'https://www.india.gov.in/',
    jurisdiction: 'Maharashtra',
    jurisdictionId: 'mh',
    issuingAuthority: 'District Revenue / Public Asset Office',
    publicationOrEffectiveDate: '2025-11-15',
    lastVerifiedDate: null,
    availabilityStatus: 'unavailable',
    scopeNote:
      'Illustrative unavailable-source record demonstrating graceful handling when an authoritative circular page cannot be fetched or verified.',
  },
});

export const REPORTING_CHANNELS = Object.freeze([
  {
    id: 'rti_online',
    label: 'RTI Online (Central Public Authorities)',
    url: 'https://rtionline.gov.in/',
    note: 'Use for formal public-record requests to covered central authorities. Check state RTI rules for municipal bodies.',
  },
  {
    id: 'cpgrams',
    label: 'CPGRAMS Grievance Portal',
    url: 'https://pgportal.gov.in/',
    note: 'File formal service or disclosure grievances only with verified jurisdiction details and no sensitive identity numbers.',
  },
  {
    id: 'igod_directory',
    label: 'Find Official District/ULB Website (IGOD)',
    url: 'https://igod.gov.in/districts',
    note: 'Locate the authoritative municipal or district office portal before sending any enquiry or fee correction request.',
  },
]);

export const NOT_PUBLISHED_LABEL = 'Not published — verify directly with issuing authority';

/**
 * Clearly marked synthetic demo records demonstrating all workflow capabilities
 * without fabricating official fees, deadlines, phone numbers, emails, or findings.
 */
export const SAMPLE_REGISTER_RECORDS = Object.freeze([
  {
    id: 'reg-mh-hall-01',
    isSyntheticDemo: true,
    assetTitle: 'Ward Civic Community Hall (Illustrative Entry)',
    leaseReferenceRaw: 'EST/HALL/2026/0418',
    jurisdictionId: 'mh',
    authorityId: 'municipal_estates',
    categoryId: 'community_hall',
    recordDate: '2026-11-18',
    publishedStatusId: 'renewal_under_review',
    sourceId: 'mcgm_portal',
    contactGuidance: NOT_PUBLISHED_LABEL,
    deadlineGuidance: NOT_PUBLISHED_LABEL,
    eligibilityGuidance: NOT_PUBLISHED_LABEL,
    feeDisclosure: {
      status: 'refer_official_notice',
      amountDisplay: NOT_PUBLISHED_LABEL,
      effectiveDate: '2026-04-01',
      basisNote:
        'Fee revision terms must be read from the signed municipal estate resolution. No rupee estimate is displayed here.',
    },
    notices: [
      {
        id: 'not-mh-01',
        title: 'Renewal Inspection & Public Disclosure Pointer (Synthetic Sample)',
        referenceRaw: 'MCGM/EST/2026/118',
        noticeType: 'Renewal Review Notice',
        issuedDate: '2026-11-18',
        summary:
          'Indicates that the lease renewal file is under departmental review. Does not confirm final rent, concession, or renewal approval.',
      },
    ],
    documentDependencies: [
      {
        id: 'doc-mh-1',
        stageId: 'verify_notice',
        label: 'Copy or screenshot of published renewal notice header',
        required: true,
        dependsOn: [],
        description: 'Capture notice number, issuing office name, and date without including unrelated personal data.',
      },
      {
        id: 'doc-mh-2',
        stageId: 'review_disclosure',
        label: 'Published fee schedule or estate resolution reference',
        required: true,
        dependsOn: ['doc-mh-1'],
        description: 'Identify the latest municipal circular cited by the notice for fee or deposit revision.',
      },
      {
        id: 'doc-mh-3',
        stageId: 'prepare_documents',
        label: 'Prior published lease term summary (non-sensitive excerpt)',
        required: true,
        dependsOn: ['doc-mh-2'],
        description: 'Exclude bank statements, ID copies, or personal signatures unless specifically requested via an official counter.',
      },
      {
        id: 'doc-mh-4',
        stageId: 'submit_enquiry',
        label: 'Redacted written enquiry draft referencing official source URL',
        required: true,
        dependsOn: ['doc-mh-2', 'doc-mh-3'],
        description: 'State the exact record/circular sought and request confirmation of publication date.',
      },
      {
        id: 'doc-mh-5',
        stageId: 'track_followup',
        label: 'Masked acknowledgement reference from official desk or portal',
        required: false,
        dependsOn: ['doc-mh-4'],
        description: 'Log only the masked reference number and submission date — never passwords or OTPs.',
      },
    ],
    milestones: [
      {
        id: 'ms-mh-1',
        stageId: 'verify_notice',
        label: 'Official portal pointer verified',
        date: '2026-12-10',
        status: 'completed',
        note: 'Verified portal domain resolves over HTTPS on .gov.in.',
      },
      {
        id: 'ms-mh-2',
        stageId: 'review_disclosure',
        label: 'Fee circular publication check',
        date: '2026-12-18',
        status: 'pending',
        note: 'Updated fee circular not yet linked on this sample entry.',
      },
      {
        id: 'ms-mh-3',
        stageId: 'submit_enquiry',
        label: 'Optional resident enquiry / RTI preparation',
        date: null,
        status: 'not_started',
        note: 'No statutory deadline is assumed here.',
      },
    ],
    acknowledgementRefs: [
      {
        id: 'ack-mh-1',
        refRaw: 'ESTACK-2026-9042',
        submittedDate: '2026-12-12',
        channel: 'Municipal portal / desk (sample)',
        summary: 'Illustrative acknowledgement entry for tracking follow-up status.',
      },
    ],
    followUpActions: [
      {
        id: 'fu-mh-1',
        label: 'Confirm whether a signed fee circular supersedes the previous schedule',
        ownerRole: 'Resident / Enquiry Preparer',
        targetDateLabel: 'Not published — set your own reminder',
        status: 'open',
        note: 'Do not assume rates remain unchanged during review.',
      },
    ],
    statusHistory: [
      {
        id: 'sh-mh-1',
        timestamp: '2026-11-18',
        statusId: 'notice_issued',
        layer: 'official_record',
        summary: 'Sample renewal notice pointer added to register.',
      },
      {
        id: 'sh-mh-2',
        timestamp: '2026-12-10',
        statusId: 'renewal_under_review',
        layer: 'official_record',
        summary: 'Portal verification refreshed; status listed as renewal under review.',
      },
    ],
    communityObservations: [
      {
        id: 'obs-mh-1',
        createdAt: '2026-12-14',
        authorAlias: 'Ward Resident (alias)',
        verificationStatus: 'unverified',
        summary:
          'Synthetic sample note: notice board near the main gate appeared to display an older circular date. Needs official confirmation before drawing any conclusion.',
      },
    ],
    privateNotes: [],
  },
  {
    id: 'reg-dl-market-02',
    isSyntheticDemo: true,
    assetTitle: 'Neighbourhood Municipal Market Block (Illustrative Entry)',
    leaseReferenceRaw: 'MCD/MKT/2026/0275',
    jurisdictionId: 'dl',
    authorityId: 'municipal_markets',
    categoryId: 'municipal_market',
    recordDate: '2026-06-20',
    publishedStatusId: 'awaiting_fee_disclosure',
    sourceId: 'mcd_portal',
    contactGuidance: NOT_PUBLISHED_LABEL,
    deadlineGuidance: NOT_PUBLISHED_LABEL,
    eligibilityGuidance: NOT_PUBLISHED_LABEL,
    feeDisclosure: {
      status: 'not_published',
      amountDisplay: NOT_PUBLISHED_LABEL,
      effectiveDate: null,
      basisNote:
        'Source entry is older than 90 days. Verify directly on the official municipal portal whether an updated fee disclosure circular has been published.',
    },
    notices: [
      {
        id: 'not-dl-01',
        title: 'Market Lease Renewal Disclosure Pointer (Stale Source Sample)',
        referenceRaw: 'MCD/MKT/2026/0275',
        noticeType: 'Fee Disclosure Pointer',
        issuedDate: '2026-06-20',
        summary:
          'Demonstrates stale-source warning behaviour when last verification exceeds 90 days.',
      },
    ],
    documentDependencies: [
      {
        id: 'doc-dl-1',
        stageId: 'verify_notice',
        label: 'Re-check official MCD portal for superseding circular',
        required: true,
        dependsOn: [],
        description: 'Because this pointer is stale, verify publication date first.',
      },
      {
        id: 'doc-dl-2',
        stageId: 'review_disclosure',
        label: 'Category-wise published license/lease fee notice',
        required: true,
        dependsOn: ['doc-dl-1'],
        description: 'Do not substitute informal fee sheets for signed municipal orders.',
      },
      {
        id: 'doc-dl-3',
        stageId: 'submit_enquiry',
        label: 'Correction flag or public-record enquiry',
        required: false,
        dependsOn: ['doc-dl-1'],
        description: 'Use the correction tab to flag outdated verification metadata.',
      },
    ],
    milestones: [
      {
        id: 'ms-dl-1',
        stageId: 'verify_notice',
        label: 'Initial portal check recorded',
        date: '2026-07-01',
        status: 'completed',
        note: 'Now exceeds the 90-day verification window; marked stale.',
      },
      {
        id: 'ms-dl-2',
        stageId: 'review_disclosure',
        label: 'Updated fee circular pending verification',
        date: null,
        status: 'pending',
        note: 'Check official notice board or portal before citing fees.',
      },
    ],
    acknowledgementRefs: [],
    followUpActions: [
      {
        id: 'fu-dl-1',
        label: 'Submit a stale-source correction flag after checking the live portal',
        ownerRole: 'Community Reviewer',
        targetDateLabel: 'Not published — set your own reminder',
        status: 'open',
        note: 'Flags remain marked awaiting_verification until officially confirmed.',
      },
    ],
    statusHistory: [
      {
        id: 'sh-dl-1',
        timestamp: '2026-06-20',
        statusId: 'notice_issued',
        layer: 'official_record',
        summary: 'Illustrative market notice entry added.',
      },
      {
        id: 'sh-dl-2',
        timestamp: '2026-07-01',
        statusId: 'awaiting_fee_disclosure',
        layer: 'official_record',
        summary: 'No updated fee circular located during last check.',
      },
    ],
    communityObservations: [],
    privateNotes: [],
  },
  {
    id: 'reg-tn-ground-03',
    isSyntheticDemo: true,
    assetTitle: 'Municipal Sports Ground & Pavilion (Illustrative Entry)',
    leaseReferenceRaw: 'TN/ULB/2026/0832',
    jurisdictionId: 'tn',
    authorityId: 'parks_amenities',
    categoryId: 'sports_ground',
    recordDate: '2026-10-05',
    publishedStatusId: 'active_published',
    sourceId: 'tn_eservices',
    contactGuidance: NOT_PUBLISHED_LABEL,
    deadlineGuidance: NOT_PUBLISHED_LABEL,
    eligibilityGuidance: NOT_PUBLISHED_LABEL,
    feeDisclosure: {
      status: 'refer_official_notice',
      amountDisplay: NOT_PUBLISHED_LABEL,
      effectiveDate: '2026-02-01',
      basisNote:
        'Check the local urban local body office order for any published usage or lease fee categories.',
    },
    notices: [
      {
        id: 'not-tn-01',
        title: 'Public Amenity Allocation Transparency Pointer (Sample)',
        referenceRaw: 'TN/PRK/2026/0832',
        noticeType: 'Published Pointer',
        issuedDate: '2026-10-05',
        summary:
          'Provides a verified state portal pointer for residents checking public-access terms and published maintenance circulars.',
      },
    ],
    documentDependencies: [
      {
        id: 'doc-tn-1',
        stageId: 'verify_notice',
        label: 'Local urban body resolution or notice reference',
        required: true,
        dependsOn: [],
        description: 'Confirm the issuing municipal office and ward jurisdiction.',
      },
      {
        id: 'doc-tn-2',
        stageId: 'prepare_documents',
        label: 'Published public-access schedule excerpt',
        required: false,
        dependsOn: ['doc-tn-1'],
        description: 'Useful when preparing a clarification enquiry on open community hours.',
      },
    ],
    milestones: [
      {
        id: 'ms-tn-1',
        stageId: 'verify_notice',
        label: 'State portal pointer verified',
        date: '2026-11-28',
        status: 'completed',
        note: 'Within the 90-day freshness window.',
      },
    ],
    acknowledgementRefs: [],
    followUpActions: [],
    statusHistory: [
      {
        id: 'sh-tn-1',
        timestamp: '2026-10-05',
        statusId: 'active_published',
        layer: 'official_record',
        summary: 'Illustrative active pointer logged.',
      },
    ],
    communityObservations: [],
    privateNotes: [],
  },
  {
    id: 'reg-nat-library-04',
    isSyntheticDemo: true,
    assetTitle: 'Civic Library Annex & Study Room Policy Reference (Illustrative Entry)',
    leaseReferenceRaw: 'NAT/LIB/2026/0109',
    jurisdictionId: 'national',
    authorityId: 'urban_housing_ministry',
    categoryId: 'library_annex',
    recordDate: '2026-09-12',
    publishedStatusId: 'notice_issued',
    sourceId: 'mohua_portal',
    contactGuidance: NOT_PUBLISHED_LABEL,
    deadlineGuidance: NOT_PUBLISHED_LABEL,
    eligibilityGuidance: NOT_PUBLISHED_LABEL,
    feeDisclosure: {
      status: 'refer_official_notice',
      amountDisplay: NOT_PUBLISHED_LABEL,
      effectiveDate: '2026-01-10',
      basisNote:
        'Central guidance does not set local asset lease amounts. Confirm applicable rules with your state urban department or municipal body.',
    },
    notices: [
      {
        id: 'not-nat-01',
        title: 'National Urban Civic Asset Governance Pointer (Sample)',
        referenceRaw: 'MOHUA/REF/2026/0109',
        noticeType: 'Policy Pointer',
        issuedDate: '2026-09-12',
        summary:
          'Helps residents distinguish central policy guidance from municipal-level lease renewal circulars.',
      },
    ],
    documentDependencies: [
      {
        id: 'doc-nat-1',
        stageId: 'verify_notice',
        label: 'Identify state/municipal governing authority via IGOD',
        required: true,
        dependsOn: [],
        description: 'Ensure enquiries are routed to the correct local public authority.',
      },
      {
        id: 'doc-nat-2',
        stageId: 'submit_enquiry',
        label: 'State RTI or municipal grievance routing check',
        required: true,
        dependsOn: ['doc-nat-1'],
        description: 'Central RTI Online covers central public authorities only.',
      },
    ],
    milestones: [
      {
        id: 'ms-nat-1',
        stageId: 'verify_notice',
        label: 'Official MoHUA portal verified',
        date: '2026-12-05',
        status: 'completed',
        note: 'HTTPS .gov.in domain confirmed.',
      },
    ],
    acknowledgementRefs: [],
    followUpActions: [],
    statusHistory: [
      {
        id: 'sh-nat-1',
        timestamp: '2026-09-12',
        statusId: 'notice_issued',
        layer: 'official_record',
        summary: 'Illustrative guidance pointer published.',
      },
    ],
    communityObservations: [],
    privateNotes: [],
  },
  {
    id: 'reg-mh-pavilion-05',
    isSyntheticDemo: true,
    assetTitle: 'Cultural Pavilion Archive Record (Unavailable Source Sample)',
    leaseReferenceRaw: 'REV/PAV/2025/0512',
    jurisdictionId: 'mh',
    authorityId: 'district_revenue',
    categoryId: 'cultural_pavilion',
    recordDate: '2025-11-15',
    publishedStatusId: 'source_unavailable',
    sourceId: 'local_circular_unavailable',
    contactGuidance: NOT_PUBLISHED_LABEL,
    deadlineGuidance: NOT_PUBLISHED_LABEL,
    eligibilityGuidance: NOT_PUBLISHED_LABEL,
    feeDisclosure: {
      status: 'not_published',
      amountDisplay: NOT_PUBLISHED_LABEL,
      effectiveDate: null,
      basisNote:
        'Authoritative source feed is currently unavailable. Do not rely on memory or informal summaries for fees or renewal status.',
    },
    notices: [],
    documentDependencies: [
      {
        id: 'doc-pav-1',
        stageId: 'verify_notice',
        label: 'Obtain certified notice directly from issuing district office',
        required: true,
        dependsOn: [],
        description: 'Use IGOD to confirm the official district website before visiting or sending a request.',
      },
    ],
    milestones: [
      {
        id: 'ms-pav-1',
        stageId: 'verify_notice',
        label: 'Official source check returned unavailable',
        date: '2026-12-20',
        status: 'blocked',
        note: 'Fallback state active — report or re-verify directly.',
      },
    ],
    acknowledgementRefs: [],
    followUpActions: [
      {
        id: 'fu-pav-1',
        label: 'Submit unavailable-source correction flag if an updated URL is published',
        ownerRole: 'Resident / Reviewer',
        targetDateLabel: 'Not published — set your own reminder',
        status: 'open',
        note: 'Submit only verified https://*.gov.in or .nic.in links.',
      },
    ],
    statusHistory: [
      {
        id: 'sh-pav-1',
        timestamp: '2025-11-15',
        statusId: 'archived_historical',
        layer: 'official_record',
        summary: 'Historical archive entry referenced.',
      },
      {
        id: 'sh-pav-2',
        timestamp: '2026-12-20',
        statusId: 'source_unavailable',
        layer: 'official_record',
        summary: 'Official circular feed unavailable during verification check.',
      },
    ],
    communityObservations: [],
    privateNotes: [],
  },
]);
