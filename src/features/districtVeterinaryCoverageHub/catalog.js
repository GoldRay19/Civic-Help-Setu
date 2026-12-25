/**
 * @file catalog.js
 * @description Authoritative public veterinary service coverage records, mobile camp & notice
 * entries, source provenance metadata, document dependency definitions, process milestones,
 * and checklist templates (#5457). Every official URL is drawn strictly from verified
 * public sources already documented in this repository; unknown operational details are
 * explicitly marked unverified rather than invented.
 */

export const HUB_REFERENCE_DATE = '2026-12-25';
export const UNKNOWN_FIELD_TEXT =
  'Not published here — confirm directly with the responsible authority.';

export const NON_DETERMINATION_BANNER =
  'Guidance & transparency notice: This hub helps residents review published public veterinary information, prepare enquiries, and track acknowledgements locally. It does NOT diagnose animals, confirm active outbreaks, guarantee mobile camp schedules, submit applications, or determine service eligibility, fees, or outcomes.';

export const PRIVACY_BANNER =
  'Privacy safeguard: Never enter passwords, OTPs, full identity numbers (Aadhaar, PAN, Voter ID), bank/UPI details, or unnecessary sensitive documents. Local entries stay in your browser only and are masked/redacted before storage or export.';

export const EMERGENCY_GUIDANCE = {
  title: 'Immediate animal emergency or suspected cruelty in progress?',
  body: 'Do not wait for website updates or community review. Contact the nearest emergency government veterinary hospital directly. For suspected animal cruelty in progress, contact local police (reference the Animal Welfare Board of India police handbook below).',
  sourceTitle: 'Animal Welfare Board of India · Police Handbook',
  officialUrl: 'https://awbi.gov.in/uploads/regulations/174073569382IO_HandBook_compressed.pdf#page=9',
  jurisdiction: 'National (India)',
  lastVerifiedDate: '2026-12-24',
};

export const SOURCE_LAYER_DEFINITIONS = [
  {
    id: 'official_public',
    label: 'Official Public Record',
    shortLabel: 'Official record',
    description:
      'Published by a central, state, or district government department or statutory authority. Always check effective dates, corrigenda, and link status before acting.',
  },
  {
    id: 'broadcaster_report',
    label: 'Public Broadcaster Report',
    shortLabel: 'Broadcaster report',
    description:
      'Reported by a public broadcaster (e.g., Akashvani). Useful for awareness, but NOT a substitute for a signed district order or departmental circular.',
  },
  {
    id: 'archived_official',
    label: 'Archived Official Record',
    shortLabel: 'Archived',
    description:
      'Historical government confirmation retained for context only. Archived records do NOT establish current service availability or active advisories.',
  },
  {
    id: 'community_observation',
    label: 'Community Observation (Unverified)',
    shortLabel: 'Community (unverified)',
    description:
      'Resident-submitted draft observation stored separately for moderation review. Never presented as an official finding, disease alert, or rescue dispatch.',
  },
  {
    id: 'private_note',
    label: 'Private User Note',
    shortLabel: 'Private note',
    description:
      'Your personal enquiry drafts, masked acknowledgement references, and checklist progress. Saved locally in your browser only and never shared.',
  },
];

export const CATEGORY_OPTIONS = [
  { id: 'hospital_dispensary', label: 'Hospital / Dispensary' },
  { id: 'mobile_camp', label: 'Mobile Unit & Camp Notice' },
  { id: 'disease_advisory', label: 'Disease Advisory / Zone Notice' },
  { id: 'helpline_coordination', label: 'Helpline & Call-Centre Coordination' },
  { id: 'documentation_process', label: 'Certificates & National Portals' },
];

export const PUBLISHED_STATUS_OPTIONS = [
  { id: 'published_current', label: 'Published (check local updates)' },
  { id: 'unconfirmed_listing', label: 'Older roster / unverified operation' },
  { id: 'broadcaster_report', label: 'Broadcaster report (order unverified)' },
  { id: 'archived', label: 'Archived (historical only)' },
  { id: 'link_unavailable', label: 'Source link unavailable at last check' },
];

export const PROCESS_MILESTONES = [
  {
    id: 'identify_jurisdiction',
    order: 1,
    title: 'Identify jurisdiction & responsible authority',
    summary:
      'Confirm village/ward, block, and district, and locate whether the Animal Husbandry Department, municipal body, or district administration owns the service.',
    dependsOnDocs: [],
  },
  {
    id: 'verify_notice',
    order: 2,
    title: 'Verify published notice & freshness',
    summary:
      'Check issuer name, publication date, effective period, species coverage, camp venue, and whether any corrigendum or cancellation superseded the notice.',
    dependsOnDocs: ['camp_notice_copy'],
  },
  {
    id: 'prepare_documents',
    order: 3,
    title: 'Prepare supporting documents (as requested)',
    summary:
      'Ask the veterinary officer which existing records are useful. Do not assume every document is mandatory; keep copies private.',
    dependsOnDocs: ['animal_health_card', 'vaccination_history', 'certificate_form_a'],
  },
  {
    id: 'submit_enquiry',
    order: 4,
    title: 'Confirm availability & submit enquiry via official channel',
    summary:
      'Use only published official channels (hospital desk, official website, or verified call centre). Verify fees, timing, and transport rules directly.',
    dependsOnDocs: [],
  },
  {
    id: 'record_acknowledgement',
    order: 5,
    title: 'Retain acknowledgement reference',
    summary:
      'Record a masked enquiry/camp registration reference, submission date, office name, and next official response checkpoint in your private notes.',
    dependsOnDocs: ['acknowledgement_slip'],
  },
  {
    id: 'follow_up_or_correct',
    order: 6,
    title: 'Follow up, reschedule, or flag source correction',
    summary:
      'If a camp is cancelled, a record is outdated, or a notice link fails, request the next official service point and prepare a source-correction note.',
    dependsOnDocs: ['acknowledgement_slip'],
  },
];

export const DOCUMENT_DEPENDENCIES = [
  {
    id: 'camp_notice_copy',
    title: 'Copy or photo of the published camp / advisory notice',
    status: 'Recommended reference',
    milestoneId: 'verify_notice',
    note: 'Check issuer seal/name, publication date, effective dates, and listed species before travelling.',
  },
  {
    id: 'animal_health_card',
    title: 'Existing animal health card or prior clinic slip',
    status: 'Confirm if required',
    milestoneId: 'prepare_documents',
    note: 'Ask the local veterinary officer whether prior clinical records are helpful. Not assumed mandatory for every service.',
  },
  {
    id: 'vaccination_history',
    title: 'Previous vaccination entry or batch note (if available)',
    status: 'Confirm if required',
    milestoneId: 'prepare_documents',
    note: 'Helpful to avoid duplicate dosing and check disease validity dates. Confirm vaccine type and follow-up schedule with the vet.',
  },
  {
    id: 'certificate_form_a',
    title: 'Vaccination / health certificate details (e.g., Form A format where applicable)',
    status: 'Jurisdiction-specific',
    milestoneId: 'prepare_documents',
    note: 'Formats differ by state/UT. Reference the Chandigarh Citizen Charter Form A example only for field awareness.',
  },
  {
    id: 'acknowledgement_slip',
    title: 'Official enquiry / camp registration acknowledgement reference',
    status: 'Retain for follow-up',
    milestoneId: 'record_acknowledgement',
    note: 'Store only a masked reference label inside this browser workspace; keep original slips privately.',
  },
];

export const PREPARATION_CHECKLIST_ITEMS = [
  {
    id: 'chk_species_area',
    stageId: 'identify_jurisdiction',
    label: 'Identified animal species, village/ward, block, and district',
    hint: 'Species and locality determine which government unit or camp applies.',
  },
  {
    id: 'chk_authority',
    stageId: 'identify_jurisdiction',
    label: 'Confirmed responsible government authority from an official domain',
    hint: 'Verify whether district Animal Husbandry, municipal body, or national portal governs.',
  },
  {
    id: 'chk_notice_date',
    stageId: 'verify_notice',
    label: 'Verified notice issuer, publication date, effective period, and stale-source status',
    hint: 'Do not rely on archived notices or unverified forwards.',
  },
  {
    id: 'chk_live_schedule',
    stageId: 'submit_enquiry',
    label: 'Confirmed current camp/clinic timing, fees, and eligibility directly with the office',
    hint: 'This hub does not hold live opening hours or dispatch availability.',
  },
  {
    id: 'chk_docs_checked',
    stageId: 'prepare_documents',
    label: 'Checked which existing animal health or vaccination records to carry',
    hint: 'Carry only minimum necessary personal details; avoid unnecessary ID copies.',
  },
  {
    id: 'chk_cert_fields',
    stageId: 'prepare_documents',
    label: 'Prepared to verify vaccination date, disease, vaccine batch/expiry, and vet certification',
    hint: 'Ask the veterinarian which records and follow-up dates apply.',
  },
  {
    id: 'chk_ack_kept',
    stageId: 'record_acknowledgement',
    label: 'Recorded masked acknowledgement reference and official office contact date',
    hint: 'Keep unredacted original receipts securely offline.',
  },
  {
    id: 'chk_fallback_route',
    stageId: 'follow_up_or_correct',
    label: 'Noted alternate official facility or correction route if cancelled or outdated',
    hint: 'Prepare a source-correction note if a published link or schedule is stale.',
  },
];

export const OBSERVATION_CATEGORIES = [
  { id: 'access_gap', label: 'Service or mobile camp access issue' },
  { id: 'listing_stale', label: 'Published listing or schedule needs verification' },
  { id: 'notice_discrepancy', label: 'Camp notice discrepancy observed locally' },
  { id: 'welfare_concern', label: 'General animal welfare concern (non-emergency note)' },
  { id: 'unusual_illness', label: 'Unusual illness observed (not an official alert)' },
];

export const CORRECTION_ISSUE_TYPES = [
  { id: 'broken_url', label: 'Official link unavailable / broken / redirected' },
  { id: 'outdated_schedule', label: 'Outdated camp date, hours, or cancelled notice' },
  { id: 'wrong_jurisdiction', label: 'Incorrect district, ward, or authority attribution' },
  { id: 'missing_corrigendum', label: 'Missing corrigendum or follow-up order' },
  { id: 'facility_change', label: 'Facility relocated, renamed, or service scope changed' },
];

/**
 * Authoritative coverage and notice records seeded from verified sources in the repository.
 * No synthetic fees, phone numbers, deadlines, or guaranteed camp dates are invented.
 */
export const OFFICIAL_COVERAGE_RECORDS = [
  {
    id: 'rec-surguja-sakalo-notice',
    noticeCode: 'SURGUJA-AHD-2026-12-03',
    title: 'Sakalo, Ambikapur — Avian Influenza 1 km Zone Notice',
    jurisdiction: 'Chhattisgarh · Surguja',
    state: 'Chhattisgarh',
    district: 'Surguja',
    responsibleAuthority: 'Surguja District Administration',
    category: 'disease_advisory',
    layer: 'official_public',
    publishedStatus: 'published_current',
    summary:
      'Official district notice declaring a 1-kilometre radius zone around the government poultry farm in Sakalo, Ambikapur following a positive investigation report. Confirm any subsequent restrictions or lifting orders directly with the district administration.',
    serviceScope: 'Notice coverage only in this directory; facility hours not listed here.',
    hoursNote: UNKNOWN_FIELD_TEXT,
    feesAndEligibilityNote: UNKNOWN_FIELD_TEXT,
    referralNote: 'Verify current zone instructions and movement advisories with Surguja District Administration.',
    sourceTitle: 'Surguja District Administration — Sakalo Zone Declaration',
    officialUrl:
      'https://surguja.gov.in/en/document/following-an-investigation-into-avian-influenza-a-positive-report-has-been-received-consequently-the-area-within-a-1-kilometer-radius-of-the-government-poultry-farm-in-sakalo-ambikapur-is-declare/',
    publicationDate: '2026-12-03',
    effectiveDate: '2026-12-03',
    lastVerifiedDate: '2026-12-24',
    reviewCadenceDays: 7,
    accessStatus: 'reachable',
    documentDependencies: ['camp_notice_copy', 'acknowledgement_slip'],
    statusHistory: [
      {
        date: '2026-12-03',
        status: 'published_current',
        note: 'District administration published Sakalo zone notice.',
      },
      {
        date: '2026-12-24',
        status: 'published_current',
        note: 'Directory reference checked locally; subsequent corrigenda must be confirmed on the district portal.',
      },
    ],
  },
  {
    id: 'rec-delhi-tis-hazari-hosp',
    noticeCode: 'DEL-VET-TIS-HAZARI',
    title: 'Government Veterinary Hospital, Zorawar Singh Marg (Tis Hazari)',
    jurisdiction: 'Delhi · Tis Hazari',
    state: 'Delhi',
    district: 'Tis Hazari',
    responsibleAuthority: 'Delhi Development Department',
    category: 'hospital_dispensary',
    layer: 'official_public',
    publishedStatus: 'published_current',
    summary:
      'Government veterinary hospital listing published as providing 24-hour emergency veterinary care for animals and birds. Confirm current treatment availability, staffing, and referral arrangements before travelling.',
    serviceScope: 'Emergency veterinary care for animals and birds (per published page).',
    hoursNote: 'Published as 24 hours, every day — confirm directly before travel.',
    feesAndEligibilityNote: UNKNOWN_FIELD_TEXT,
    referralNote: UNKNOWN_FIELD_TEXT,
    sourceTitle: 'Delhi Development Department — 24x7 Emergency Veterinary Hospital, Tis Hazari',
    officialUrl:
      'https://development.delhi.gov.in/development/24-x-7-emergency-services-veterinary-hospital-tis-hazari',
    publicationDate: '2026-12-24',
    effectiveDate: '2026-12-24',
    lastVerifiedDate: '2026-12-24',
    reviewCadenceDays: 90,
    accessStatus: 'reachable',
    documentDependencies: ['animal_health_card', 'vaccination_history', 'acknowledgement_slip'],
    statusHistory: [
      {
        date: '2026-12-24',
        status: 'published_current',
        note: 'Source page checked locally; operational staffing and referral terms remain unverified here.',
      },
    ],
  },
  {
    id: 'rec-delhi-ghitorni-disp',
    noticeCode: 'DEL-VET-GHITORNI',
    title: 'Veterinary Dispensary, Ghitorni',
    jurisdiction: 'Delhi · Ghitorni',
    state: 'Delhi',
    district: 'Ghitorni',
    responsibleAuthority: 'Delhi Development Department',
    category: 'hospital_dispensary',
    layer: 'official_public',
    publishedStatus: 'unconfirmed_listing',
    summary:
      'Official department directory PDF listing for Veterinary Dispensary, Ghitorni. Confirm current operating hours, accepted species, and available medicines/vaccines before visiting.',
    serviceScope: 'Directory listing only; treatments and species accepted must be confirmed.',
    hoursNote: UNKNOWN_FIELD_TEXT,
    feesAndEligibilityNote: UNKNOWN_FIELD_TEXT,
    referralNote: UNKNOWN_FIELD_TEXT,
    sourceTitle: 'Delhi Development Department — Directory of Officers & Employees (p. 4)',
    officialUrl:
      'https://development.delhi.gov.in/sites/default/files/inline-files/directory_of_officers_and_employees.pdf#page=4',
    publicationDate: '2026-12-24',
    effectiveDate: '2026-12-24',
    lastVerifiedDate: '2026-12-24',
    reviewCadenceDays: 90,
    accessStatus: 'reachable',
    documentDependencies: ['animal_health_card', 'vaccination_history'],
    statusHistory: [
      {
        date: '2026-12-24',
        status: 'unconfirmed_listing',
        note: 'Directory PDF checked; live service availability and timings not published on that reference.',
      },
    ],
  },
  {
    id: 'rec-kerala-mobile-units',
    noticeCode: 'KER-AHD-MVU-1962',
    title: 'Kerala Mobile Veterinary Units & 1962 Livestock Call Centre',
    jurisdiction: 'Kerala · State-wide',
    state: 'Kerala',
    district: 'State-wide',
    responsibleAuthority: 'Kerala Animal Husbandry Department',
    category: 'mobile_camp',
    layer: 'official_public',
    publishedStatus: 'link_unavailable',
    summary:
      'State mobile veterinary unit field-care listing coordinated through the published 1962 toll-free livestock call centre. Dispatch windows, response times, service charges, and species coverage are not guaranteed or verified here.',
    serviceScope: 'Mobile field care for livestock farmers; confirm coverage and charges.',
    hoursNote: 'Call centre noted as 24x7 in prior check; mobile unit dispatch times unverified.',
    feesAndEligibilityNote: UNKNOWN_FIELD_TEXT,
    referralNote: 'Call 1962 (published Kerala livestock call centre) to ask about local unit availability.',
    sourceTitle: 'Kerala Animal Husbandry Department — Mobile Veterinary Unit',
    officialUrl: 'https://ahd.kerala.gov.in/en/mobile-veterinary-unit/',
    publicationDate: '2026-12-24',
    effectiveDate: '2026-12-24',
    lastVerifiedDate: '2026-12-24',
    reviewCadenceDays: 30,
    accessStatus: 'unavailable',
    documentDependencies: ['animal_health_card', 'vaccination_history', 'acknowledgement_slip'],
    statusHistory: [
      {
        date: '2026-12-24',
        status: 'link_unavailable',
        note: 'Source link was unavailable during last direct check; confirm service details directly before relying on it.',
      },
    ],
  },
  {
    id: 'rec-kerala-kottayam-dvc',
    noticeCode: 'KER-AHD-KOTTAYAM-DVC',
    title: 'District Veterinary Centre, Kottayam',
    jurisdiction: 'Kerala · Kottayam',
    state: 'Kerala',
    district: 'Kottayam',
    responsibleAuthority: 'Kerala Animal Husbandry Department',
    category: 'hospital_dispensary',
    layer: 'official_public',
    publishedStatus: 'link_unavailable',
    summary:
      'District veterinary care centre listing. Direct portal verification failed at last check; confirm hours, lab/referral facilities, and camp schedules with the district office.',
    serviceScope: 'District veterinary care; facilities and species covered unverified.',
    hoursNote: UNKNOWN_FIELD_TEXT,
    feesAndEligibilityNote: UNKNOWN_FIELD_TEXT,
    referralNote: UNKNOWN_FIELD_TEXT,
    sourceTitle: 'Kerala Animal Husbandry Department — Kottayam District Page',
    officialUrl: 'https://ahd.kerala.gov.in/en/kottayam/',
    publicationDate: '2026-12-24',
    effectiveDate: '2026-12-24',
    lastVerifiedDate: '2026-12-24',
    reviewCadenceDays: 60,
    accessStatus: 'unavailable',
    documentDependencies: ['animal_health_card', 'vaccination_history', 'acknowledgement_slip'],
    statusHistory: [
      {
        date: '2026-12-24',
        status: 'link_unavailable',
        note: 'Link unavailable during last direct check. Re-verify on the Kerala AHD portal before travel.',
      },
    ],
  },
  {
    id: 'rec-kerala-kollam-roster',
    noticeCode: 'KER-AHD-KOLLAM-2020',
    title: 'Kollam Facilities Roster (Anchalummoodu Hospital & Kannettil Dispensary)',
    jurisdiction: 'Kerala · Kollam',
    state: 'Kerala',
    district: 'Kollam',
    responsibleAuthority: 'Kerala Animal Husbandry Department',
    category: 'hospital_dispensary',
    layer: 'official_public',
    publishedStatus: 'unconfirmed_listing',
    summary:
      'Listed in an older 2020 government profile PDF (page 72). Current operation, treatments, staffing, and mobile camp dispatch status are NOT verified here and require direct confirmation.',
    serviceScope: 'Older roster entries: Veterinary Hospital Anchalummoodu & Veterinary Dispensary Kannettil.',
    hoursNote: UNKNOWN_FIELD_TEXT,
    feesAndEligibilityNote: UNKNOWN_FIELD_TEXT,
    referralNote: UNKNOWN_FIELD_TEXT,
    sourceTitle: 'Kerala Animal Husbandry Department — Profile 2020 PDF (p. 72)',
    officialUrl: 'https://ahd.kerala.gov.in/images/pdf/profile_2020.pdf#page=72',
    publicationDate: '2020-01-01',
    effectiveDate: '2020-01-01',
    lastVerifiedDate: '2026-08-01',
    reviewCadenceDays: 90,
    accessStatus: 'unavailable',
    documentDependencies: ['animal_health_card', 'vaccination_history'],
    statusHistory: [
      {
        date: '2020-01-01',
        status: 'unconfirmed_listing',
        note: 'Published in 2020 profile PDF roster.',
      },
      {
        date: '2026-08-01',
        status: 'link_unavailable',
        note: 'Last local review flagged stale roster age and unconfirmed direct link access.',
      },
    ],
  },
  {
    id: 'rec-kollam-akashvani-report',
    noticeCode: 'AIR-KOLLAM-2026-12-22',
    title: 'Kollam · Chadayamangalam — Public Broadcaster Avian Influenza Report',
    jurisdiction: 'Kerala · Kollam',
    state: 'Kerala',
    district: 'Kollam',
    responsibleAuthority: 'Akashvani News (Public Broadcaster)',
    category: 'disease_advisory',
    layer: 'broadcaster_report',
    publishedStatus: 'broadcaster_report',
    summary:
      'Akashvani reported laboratory confirmation of avian influenza in Chadayamangalam, Kollam. An official signed district administration order has NOT been verified in this hub — do not treat a media report as an official legal restriction.',
    serviceScope: 'Public broadcaster awareness item only; not an official district order.',
    hoursNote: UNKNOWN_FIELD_TEXT,
    feesAndEligibilityNote: UNKNOWN_FIELD_TEXT,
    referralNote: 'Check Kerala AHD or Kollam District Administration for any official order.',
    sourceTitle: 'Akashvani News — Avian Influenza Report, Kollam',
    officialUrl: 'https://newsonair.gov.in/bird-flu-confirmed-in-kollam-district-of-keralam/',
    publicationDate: '2026-12-22',
    effectiveDate: '2026-12-22',
    lastVerifiedDate: '2026-12-24',
    reviewCadenceDays: 7,
    accessStatus: 'reachable',
    documentDependencies: ['camp_notice_copy'],
    statusHistory: [
      {
        date: '2026-12-22',
        status: 'broadcaster_report',
        note: 'Broadcast report published by Akashvani News.',
      },
      {
        date: '2026-12-24',
        status: 'broadcaster_report',
        note: 'Logged separately from official district orders; official order not yet verified here.',
      },
    ],
  },
  {
    id: 'rec-kerala-pib-archive-2021',
    noticeCode: 'PIB-MOHFW-2021-01-06',
    title: 'Alappuzha & Kottayam — Archived 2021 Avian Influenza Confirmation',
    jurisdiction: 'Kerala · Alappuzha / Kottayam',
    state: 'Kerala',
    district: 'Alappuzha',
    responsibleAuthority: 'Ministry of Health and Family Welfare (via PIB)',
    category: 'disease_advisory',
    layer: 'archived_official',
    publishedStatus: 'archived',
    summary:
      'Archived January 2021 government press release reporting avian influenza in ducks in Alappuzha and Kottayam. Retained strictly for historical context — cannot establish current conditions.',
    serviceScope: 'Historical government archive only.',
    hoursNote: UNKNOWN_FIELD_TEXT,
    feesAndEligibilityNote: UNKNOWN_FIELD_TEXT,
    referralNote: 'Refer to current state/district notices for present conditions.',
    sourceTitle: 'Press Information Bureau — MoHFW Release (PRID 1686569)',
    officialUrl: 'https://www.pib.gov.in/PressReleaseIframePage.aspx?PRID=1686569&lang=2&reg=48',
    publicationDate: '2021-01-06',
    effectiveDate: '2021-01-06',
    lastVerifiedDate: '2026-12-24',
    reviewCadenceDays: 7,
    accessStatus: 'reachable',
    documentDependencies: ['camp_notice_copy'],
    statusHistory: [
      {
        date: '2021-01-06',
        status: 'archived',
        note: 'Historical government confirmation published via PIB.',
      },
      {
        date: '2026-12-24',
        status: 'archived',
        note: 'Retained explicitly as archive; stale warning active because it does not reflect current status.',
      },
    ],
  },
  {
    id: 'rec-national-dahd-portal',
    noticeCode: 'GOI-DAHD-PORTAL',
    title: 'Department of Animal Husbandry and Dairying — National Programmes',
    jurisdiction: 'National (India)',
    state: 'National',
    district: 'All Districts',
    responsibleAuthority: 'Department of Animal Husbandry and Dairying (GoI)',
    category: 'documentation_process',
    layer: 'official_public',
    publishedStatus: 'published_current',
    summary:
      'National entry point for public animal husbandry and livestock programme information. Local vaccination camp dates, mobile veterinary schedules, species coverage, and fees are published by state departments and district veterinary officers.',
    serviceScope: 'National programme reference portal; local notices govern service delivery.',
    hoursNote: UNKNOWN_FIELD_TEXT,
    feesAndEligibilityNote: UNKNOWN_FIELD_TEXT,
    referralNote: 'Use the National Portal of India directory below to locate your state department.',
    sourceTitle: 'Department of Animal Husbandry and Dairying (GoI)',
    officialUrl: 'https://dahd.gov.in/',
    publicationDate: '2026-12-24',
    effectiveDate: '2026-12-24',
    lastVerifiedDate: '2026-12-24',
    reviewCadenceDays: 90,
    accessStatus: 'reachable',
    documentDependencies: ['camp_notice_copy', 'certificate_form_a'],
    statusHistory: [
      {
        date: '2026-12-24',
        status: 'published_current',
        note: 'Verified national programme portal reference.',
      },
    ],
  },
  {
    id: 'rec-national-india-gov-states',
    noticeCode: 'GOI-STATES-DIR',
    title: 'State & UT Official Websites Directory (Locate Your State AHD)',
    jurisdiction: 'National (India)',
    state: 'National',
    district: 'All Districts',
    responsibleAuthority: 'National Portal of India',
    category: 'documentation_process',
    layer: 'official_public',
    publishedStatus: 'published_current',
    summary:
      'Official directory to find your State or Union Territory portal and navigate to its Animal Husbandry / Veterinary Services department for local hospital lists and mobile camp notices.',
    serviceScope: 'Directory entry point to state/UT government websites.',
    hoursNote: UNKNOWN_FIELD_TEXT,
    feesAndEligibilityNote: UNKNOWN_FIELD_TEXT,
    referralNote: 'Navigate directly from the state directory to avoid unofficial intermediaries.',
    sourceTitle: 'National Portal of India — State and UT Websites',
    officialUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    publicationDate: '2026-12-24',
    effectiveDate: '2026-12-24',
    lastVerifiedDate: '2026-12-24',
    reviewCadenceDays: 90,
    accessStatus: 'reachable',
    documentDependencies: ['camp_notice_copy'],
    statusHistory: [
      {
        date: '2026-12-24',
        status: 'published_current',
        note: 'National directory link reviewed.',
      },
    ],
  },
  {
    id: 'rec-chandigarh-form-a',
    noticeCode: 'CHD-AHD-FORM-A',
    title: 'Chandigarh Animal Husbandry Citizen Charter — Form A Certificate Reference',
    jurisdiction: 'Chandigarh · UT',
    state: 'Chandigarh',
    district: 'Chandigarh',
    responsibleAuthority: 'Chandigarh Animal Husbandry Department',
    category: 'documentation_process',
    layer: 'official_public',
    publishedStatus: 'published_current',
    summary:
      'Published Citizen Charter PDF illustrating Form A vaccination/health certificate fields (animal description, disease, vaccine batch, expiry, vet certification). Rules and forms outside Chandigarh may differ.',
    serviceScope: 'Documentation field reference only; confirm your own state/UT form.',
    hoursNote: UNKNOWN_FIELD_TEXT,
    feesAndEligibilityNote: UNKNOWN_FIELD_TEXT,
    referralNote: 'Ask your local veterinary officer which certificate format applies.',
    sourceTitle: 'Chandigarh Animal Husbandry Department — Citizen Charter (Form A, p. 27)',
    officialUrl:
      'https://chandigarh.gov.in/sites/default/files/documents/citizen_charter_ahus.pdf#page=27',
    publicationDate: '2026-12-24',
    effectiveDate: '2026-12-24',
    lastVerifiedDate: '2026-12-24',
    reviewCadenceDays: 90,
    accessStatus: 'reachable',
    documentDependencies: ['certificate_form_a', 'vaccination_history'],
    statusHistory: [
      {
        date: '2026-12-24',
        status: 'published_current',
        note: 'Charter PDF reference retained for vaccination certificate checklist fields.',
      },
    ],
  },
];

export const SAMPLE_OBSERVATION_SEEDS = [];
