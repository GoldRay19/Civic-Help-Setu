/**
 * Official public health portal references and privacy-safe illustrative
 * emergency department service disruption notices (#8054).
 *
 * Data provenance separation:
 * - `dataKind: 'official_reference'` -> Verified public government portal URLs
 *   and statutory frameworks (zero invented contacts, emails, or timelines).
 * - `dataKind: 'illustrative_demo'` -> Privacy-safe sample notices demonstrating
 *   service interruptions, stale temporary closures, conflicting referrals,
 *   broken official links, unavailable source feeds, incomplete disclosures,
 *   and superseded notices.
 *
 * Safety invariant:
 * - No notice may store or infer bed, doctor, medicine, or ambulance availability.
 */

export const DIRECTORY_META = {
  referenceDate: '2026-12-30',
  referenceTimestamp: '2026-12-30T15:30:00+05:30',
  noticeAgingAfterHours: 24,
  noticeStaleAfterHours: 48,
  sourceAgingAfterDays: 45,
  sourceStaleAfterDays: 90,
  neverInferredFields: ['beds', 'doctors', 'medicines', 'ambulances'],
  disclaimer:
    'This directory combines verified links to official government health portals with privacy-safe illustrative sample disruption notices. It does NOT report or infer bed, doctor, medicine, or ambulance availability, and does NOT confirm whether an emergency department is open right now.',
};

export const DATA_KIND_LABELS = {
  official_reference: 'Official government reference',
  illustrative_demo: 'Illustrative sample notice (not live hospital status)',
};

export const RECORD_STATUS_META = {
  current: {
    label: 'Published & current',
    symbol: '✓',
    tone: 'success',
    description: 'Published within the 48-hour emergency notice freshness window with a verified link.',
  },
  stale: {
    label: 'Stale closure/notice',
    symbol: '⏱',
    tone: 'warning',
    description: 'Last verified more than 48 hours ago. Do not assume closed or reopened — confirm locally.',
  },
  conflicting: {
    label: 'Conflicting referrals',
    symbol: '!',
    tone: 'danger',
    description: 'Two published notices disagree on the alternate facility or referral arrangement.',
  },
  broken_link: {
    label: 'Broken official link',
    symbol: '⊘',
    tone: 'danger',
    description: 'The attached official notice URL failed verification. Use the verified parent portal fallback.',
  },
  unavailable: {
    label: 'Source feed unavailable',
    symbol: '×',
    tone: 'danger',
    description: 'The upstream district notice feed could not be reached. Use state health portals or 112 / 108.',
  },
  incomplete: {
    label: 'Incomplete disclosure',
    symbol: '?',
    tone: 'neutral',
    description: 'Key fields such as reopening review time or referral contact scope are missing.',
  },
  superseded: {
    label: 'Superseded notice',
    symbol: '→',
    tone: 'muted',
    description: 'Replaced by a newer notice kept linked for audit transparency.',
  },
};

export const DISRUPTION_TYPE_LABELS = {
  service_interruption: 'Service interruption',
  temporary_closure: 'Temporary closure',
  referral_arrangement: 'Referral arrangement',
  alternate_facility: 'Designated alternate facility',
};

export const FACILITY_TYPE_LABELS = {
  district_hospital: 'District hospital',
  medical_college_hospital: 'Medical college hospital',
  sub_district_hospital: 'Sub-district / taluk hospital',
  community_health_centre: 'Community health centre (CHC)',
  general_hospital: 'Public general hospital',
};

export const ESCALATION_CHANNELS = [
  {
    id: 'erss-112',
    number: '112',
    title: 'National Emergency Response Support System (ERSS)',
    jurisdiction: 'National (India)',
    scope: 'Immediate life-threatening medical, trauma, fire, or rescue emergencies.',
    note: 'Primary emergency escalation number. Do not delay calling while checking online notices.',
  },
  {
    id: 'ambulance-108',
    number: '108',
    title: 'Emergency Medical / Ambulance Dispatch',
    jurisdiction: 'State / UT (availability varies by state)',
    scope: 'Emergency medical transport and dispatch coordination where 108 operates.',
    note: 'Civic Help Setu cannot confirm ambulance wait time or vehicle availability.',
  },
  {
    id: 'mch-102',
    number: '102',
    title: 'Maternal & Child Referral Transport',
    jurisdiction: 'State / UT (availability varies by state)',
    scope: 'Pregnancy, newborn, and scheduled public-facility referral transport where active.',
    note: 'Check your state health portal if 102 operates under a local referral programme.',
  },
  {
    id: 'health-104',
    number: '104',
    title: 'State Health Advice Helpline (non-emergency)',
    jurisdiction: 'State / UT (not active in all states)',
    scope: 'General public-health directory guidance where the state operates 104.',
    note: 'Do not use for life-threatening emergencies; call 112 or 108 instead.',
  },
];

export const OFFICIAL_SOURCES = [
  {
    id: 'mohfw-main',
    title: 'Ministry of Health & Family Welfare (MoHFW)',
    url: 'https://mohfw.gov.in/',
    jurisdiction: 'National',
    stateId: 'all',
    category: 'National Health Advisories & Policy',
    owner: 'Government of India — MoHFW',
    lastVerifiedAt: '2026-12-30',
    dataKind: 'official_reference',
    freshnessSlaDays: 90,
    linkStatus: 'ok',
    summary:
      'Central ministry portal publishing national public-health advisories, hospital guidance, and official policy circulars.',
  },
  {
    id: 'nhm-main',
    title: 'National Health Mission (NHM)',
    url: 'https://nhm.gov.in/',
    jurisdiction: 'National',
    stateId: 'all',
    category: 'Public Health Referral & Facility Standards',
    owner: 'MoHFW — National Health Mission',
    lastVerifiedAt: '2026-12-30',
    dataKind: 'official_reference',
    freshnessSlaDays: 90,
    linkStatus: 'ok',
    summary:
      'Framework for public hospital emergency care, referral transport networks, and state-level programme implementation.',
  },
  {
    id: 'clinical-establishments',
    title: 'Clinical Establishments Act Portal',
    url: 'https://www.clinicalestablishments.gov.in/',
    jurisdiction: 'National',
    stateId: 'all',
    category: 'Facility Registration & Minimum Standards',
    owner: 'MoHFW — National Council for Clinical Establishments',
    lastVerifiedAt: '2026-12-28',
    dataKind: 'official_reference',
    freshnessSlaDays: 90,
    linkStatus: 'ok',
    summary:
      'Statutory registration portal and minimum standards information for clinical establishments in participating states and UTs.',
  },
  {
    id: 'maharashtra-health',
    title: 'Maharashtra Public Health Department (Arogya)',
    url: 'https://arogya.maharashtra.gov.in/',
    jurisdiction: 'State — Maharashtra',
    stateId: 'maharashtra',
    category: 'State Public Hospital Notices',
    owner: 'Public Health Department, Government of Maharashtra',
    lastVerifiedAt: '2026-12-30',
    dataKind: 'official_reference',
    freshnessSlaDays: 30,
    linkStatus: 'ok',
    summary:
      'Official state health portal for public hospital circulars, emergency diversion notices, and district health office updates.',
  },
  {
    id: 'kerala-dhs',
    title: 'Kerala Directorate of Health Services (DHS)',
    url: 'https://dhs.kerala.gov.in/',
    jurisdiction: 'State — Kerala',
    stateId: 'kerala',
    category: 'State Public Hospital Notices',
    owner: 'Directorate of Health Services, Government of Kerala',
    lastVerifiedAt: '2026-12-30',
    dataKind: 'official_reference',
    freshnessSlaDays: 30,
    linkStatus: 'ok',
    summary:
      'Official state health directorate portal publishing public hospital orders, service notices, and district medical office links.',
  },
  {
    id: 'odisha-health',
    title: 'Odisha Health & Family Welfare Department',
    url: 'https://health.odisha.gov.in/',
    jurisdiction: 'State — Odisha',
    stateId: 'odisha',
    category: 'State Public Hospital Notices',
    owner: 'Health & Family Welfare Department, Government of Odisha',
    lastVerifiedAt: '2026-12-30',
    dataKind: 'official_reference',
    freshnessSlaDays: 30,
    linkStatus: 'ok',
    summary:
      'Official state department portal for district hospital notifications, referral directives, and emergency health advisories.',
  },
  {
    id: 'delhi-health',
    title: 'NCT of Delhi — Health & Family Welfare Department',
    url: 'https://health.delhi.gov.in/',
    jurisdiction: 'Union Territory — Delhi',
    stateId: 'delhi',
    category: 'State/UT Public Hospital Notices',
    owner: 'Department of Health & Family Welfare, GNCTD',
    lastVerifiedAt: '2026-12-30',
    dataKind: 'official_reference',
    freshnessSlaDays: 30,
    linkStatus: 'ok',
    summary:
      'Official Delhi health department portal covering government hospital orders, emergency notices, and official grievance routes.',
  },
  {
    id: 'sachet-ndma',
    title: 'SACHET — NDMA Common Alerting Protocol Portal',
    url: 'https://sachet.ndma.gov.in/',
    jurisdiction: 'National',
    stateId: 'all',
    category: 'Disaster & Mass-Disruption Alerts',
    owner: 'National Disaster Management Authority (NDMA)',
    lastVerifiedAt: '2026-12-29',
    dataKind: 'official_reference',
    freshnessSlaDays: 30,
    linkStatus: 'ok',
    summary:
      'Geo-targeted official disaster alert portal useful when floods, cyclones, or earthquakes disrupt local hospital access.',
  },
  {
    id: 'cpgrams-main',
    title: 'CPGRAMS Public Grievance Portal',
    url: 'https://pgportal.gov.in/',
    jurisdiction: 'National',
    stateId: 'all',
    category: 'Official Grievance & Notice Escalation',
    owner: 'DARPG, Government of India',
    lastVerifiedAt: '2026-12-28',
    dataKind: 'official_reference',
    freshnessSlaDays: 90,
    linkStatus: 'ok',
    summary:
      'Central public grievance portal for non-emergency reporting of missing, outdated, or conflicting public hospital notices.',
  },
  {
    id: 'nhrc-main',
    title: 'National Human Rights Commission (NHRC)',
    url: 'https://nhrc.nic.in/',
    jurisdiction: 'National',
    stateId: 'all',
    category: 'Rights & Accountability Reference',
    owner: 'National Human Rights Commission, India',
    lastVerifiedAt: '2026-12-27',
    dataKind: 'official_reference',
    freshnessSlaDays: 90,
    linkStatus: 'ok',
    summary:
      'Statutory rights body publishing public advisories on access to emergency healthcare and accountability mechanisms.',
  },
  {
    id: 'archived-mohfw-ref',
    title: 'Archived Emergency Referral Circular Index (Stale Reference Demo)',
    url: 'https://mohfw.gov.in/',
    jurisdiction: 'National',
    stateId: 'all',
    category: 'Historical Reference (Needs Re-verification)',
    owner: 'Government of India — MoHFW (archived snapshot)',
    lastVerifiedAt: '2026-03-10',
    dataKind: 'official_reference',
    freshnessSlaDays: 90,
    linkStatus: 'stale',
    summary:
      'Older reference snapshot retained to illustrate how stale statutory/circular sources trigger re-verification warnings.',
  },
];

export const STATE_PROFILES = [
  {
    id: 'maharashtra',
    name: 'Maharashtra',
    parentSourceId: 'maharashtra-health',
    districts: [
      { id: 'pune', name: 'Pune' },
      { id: 'nagpur', name: 'Nagpur' },
    ],
  },
  {
    id: 'kerala',
    name: 'Kerala',
    parentSourceId: 'kerala-dhs',
    districts: [
      { id: 'wayanad', name: 'Wayanad' },
      { id: 'kozhikode', name: 'Kozhikode' },
    ],
  },
  {
    id: 'odisha',
    name: 'Odisha',
    parentSourceId: 'odisha-health',
    districts: [
      { id: 'balasore', name: 'Balasore' },
      { id: 'cuttack', name: 'Cuttack' },
    ],
  },
  {
    id: 'delhi',
    name: 'NCT of Delhi',
    parentSourceId: 'delhi-health',
    districts: [
      { id: 'central-delhi', name: 'Central Delhi' },
      { id: 'north-delhi', name: 'North Delhi' },
    ],
  },
];

export const DISRUPTION_NOTICES = [
  {
    id: 'ed-maha-pune-01',
    title: 'Emergency imaging bay interruption & partial diversion',
    facilityName: 'Pune District General Hospital (Illustrative Sample)',
    facilityType: 'district_hospital',
    stateId: 'maharashtra',
    districtId: 'pune',
    jurisdiction: 'Maharashtra / Pune District',
    issuingAuthority: 'Office of the Civil Surgeon, Pune District (illustrative)',
    noticeCode: 'SAMPLE-ED-MH-01',
    disruptionType: 'service_interruption',
    status: 'current',
    dataKind: 'illustrative_demo',
    publishedAt: '2026-12-30T08:00:00+05:30',
    lastVerifiedAt: '2026-12-30T11:30:00+05:30',
    affectedService: 'Emergency CT imaging and high-acuity diagnostic intake',
    stillOpenServices: 'Walk-in basic emergency triage and stabilisation remain listed on the notice; confirm on arrival or via 108/112.',
    expectedReviewWindow: 'Not guaranteed — notice states review after electrical safety clearance.',
    summary:
      'Scheduled electrical safety inspection temporarily interrupts emergency imaging intake. Critical emergency referrals are directed to the officially designated alternate facility below.',
    referralArrangement:
      'Inter-facility transfer only after stabilisation and receiving-desk confirmation through official district control channels.',
    alternateFacilities: [
      {
        name: 'Designated Tertiary Medical College Hospital — Pune Zone (Illustrative Sample)',
        facilityType: 'medical_college_hospital',
        scope: 'Listed alternate for emergency imaging and trauma referral during notice window.',
        accessibilityNote: 'Step-free emergency entrance reported in sample notice; confirm current bay routing on arrival.',
        contactScope: 'No personal or unverified facility phone stored. Use 112 / 108 or Maharashtra Arogya portal.',
      },
    ],
    officialNoticeUrl: 'https://arogya.maharashtra.gov.in/',
    linkStatus: 'ok',
    fallbackSourceId: 'maharashtra-health',
    sourceIds: ['maharashtra-health', 'nhm-main'],
    uncertaintyNote:
      'This notice does not publish live bed, doctor, medicine, or ambulance availability. Always confirm receiving status via 112 / 108.',
  },
  {
    id: 'ed-kerala-wayanad-02',
    title: 'Temporary closure of night emergency triage annex',
    facilityName: 'Wayanad Sub-District Hospital (Illustrative Sample)',
    facilityType: 'sub_district_hospital',
    stateId: 'kerala',
    districtId: 'wayanad',
    jurisdiction: 'Kerala / Wayanad District',
    issuingAuthority: 'District Medical Officer (Health), Wayanad (illustrative)',
    noticeCode: 'SAMPLE-ED-KL-02',
    disruptionType: 'temporary_closure',
    status: 'stale',
    dataKind: 'illustrative_demo',
    publishedAt: '2026-12-20T18:00:00+05:30',
    lastVerifiedAt: '2026-12-21T09:00:00+05:30',
    affectedService: 'Night-shift emergency triage annex (22:00–06:00)',
    stillOpenServices: 'Unconfirmed because this closure notice is stale.',
    expectedReviewWindow: 'Original review date passed without a newer verified notice.',
    summary:
      'Older temporary closure notice issued during monsoon slope clearance. No reopening or extension notice has been verified within the 48-hour emergency SLA.',
    referralArrangement:
      'Original notice directed night cases to the district hospital annex, but referral status is unconfirmed until re-verified.',
    alternateFacilities: [
      {
        name: 'District Hospital Emergency Wing — Wayanad (Illustrative Sample)',
        facilityType: 'district_hospital',
        scope: 'Named in the older notice as fallback; verify current acceptance before travel.',
        accessibilityNote: 'Accessibility details not refreshed since 2026-12-21.',
        contactScope: 'Use 112 / 108 or Kerala DHS portal to verify current opening status.',
      },
    ],
    officialNoticeUrl: 'https://dhs.kerala.gov.in/',
    linkStatus: 'ok',
    fallbackSourceId: 'kerala-dhs',
    sourceIds: ['kerala-dhs', 'sachet-ndma'],
    uncertaintyNote:
      'STALE CLOSURE NOTICE: Last verified more than 48 hours ago. Do NOT assume this annex is still closed or has reopened.',
  },
  {
    id: 'ed-odisha-balasore-03',
    title: 'Conflicting alternate emergency referral directives',
    facilityName: 'Balasore Community Health Centre — North Block (Illustrative Sample)',
    facilityType: 'community_health_centre',
    stateId: 'odisha',
    districtId: 'balasore',
    jurisdiction: 'Odisha / Balasore District',
    issuingAuthority: 'Multiple sources — District Health Office & CHC Notice Board (illustrative)',
    noticeCode: 'SAMPLE-ED-OD-03',
    disruptionType: 'referral_arrangement',
    status: 'conflicting',
    dataKind: 'illustrative_demo',
    publishedAt: '2026-12-29T14:00:00+05:30',
    lastVerifiedAt: '2026-12-30T07:00:00+05:30',
    affectedService: 'After-hours emergency diversion and referral destination',
    stillOpenServices: 'Conflict affects where redirected emergency patients are instructed to go.',
    expectedReviewWindow: 'Awaiting single reconciled directive from issuing district authority.',
    summary:
      'Two published notices disagree on the designated alternate emergency facility after 20:00. Both claims are shown side by side until the issuing authority publishes a single reconciled order.',
    referralArrangement:
      'Do NOT guess between conflicting alternate destinations. Call 112 / 108 or verify with the Odisha Health Department before travelling.',
    referralConflicts: [
      {
        authority: 'District Health Bulletin (illustrative)',
        timestamp: '2026-12-29T14:00:00+05:30',
        designatedAlternate: 'Sub-District Hospital — East Zone (Illustrative Sample)',
        claim: 'Routes all after-hours emergency cases to East Zone Sub-District Hospital.',
      },
      {
        authority: 'Facility Entry Gate Circular (illustrative)',
        timestamp: '2026-12-29T19:30:00+05:30',
        designatedAlternate: 'District Headquarters Hospital — Central Zone (Illustrative Sample)',
        claim: 'Routes all after-hours emergency cases directly to Central Zone District Headquarters Hospital.',
      },
    ],
    alternateFacilities: [],
    officialNoticeUrl: 'https://health.odisha.gov.in/',
    linkStatus: 'ok',
    fallbackSourceId: 'odisha-health',
    sourceIds: ['odisha-health', 'mohfw-main'],
    uncertaintyNote:
      'CONFLICTING REFERRALS: Confirm the active alternate destination directly through 112 / 108 or official district authority channels.',
  },
  {
    id: 'ed-delhi-central-04',
    title: 'Emergency casualty bay diversion (official notice link broken)',
    facilityName: 'Central Delhi Public General Hospital (Illustrative Sample)',
    facilityType: 'general_hospital',
    stateId: 'delhi',
    districtId: 'central-delhi',
    jurisdiction: 'NCT of Delhi / Central Delhi',
    issuingAuthority: 'Office of Medical Superintendent — GNCTD Hospital (illustrative)',
    noticeCode: 'SAMPLE-ED-DL-04',
    disruptionType: 'alternate_facility',
    status: 'broken_link',
    dataKind: 'illustrative_demo',
    publishedAt: '2026-12-29T21:00:00+05:30',
    lastVerifiedAt: '2026-12-30T09:00:00+05:30',
    affectedService: 'Overflow emergency casualty entrance reallocation',
    stillOpenServices: 'Notice indicates emergency services continue via alternate gate / designated partner wing; unverified due to broken link.',
    expectedReviewWindow: 'Pending updated working official circular URL.',
    summary:
      'A casualty entrance diversion circular was logged, but the attached official notice document link failed verification (HTTP 404 / unreachable). The broken URL is intentionally suppressed; use the verified parent department portal below.',
    referralArrangement:
      'Verify active referral designation directly on the Delhi Health & Family Welfare portal or via 112 / 108.',
    alternateFacilities: [
      {
        name: 'Designated Partner Public Hospital — Central Cluster (Illustrative Sample)',
        facilityType: 'general_hospital',
        scope: 'Named in cached notice summary; cannot confirm until working official notice URL is restored.',
        accessibilityNote: 'Accessibility details unavailable while official PDF link is broken.',
        contactScope: 'Use 112 / 108 or Delhi Health portal.',
      },
    ],
    officialNoticeUrl: 'https://health.delhi.gov.in/unavailable-sample-notice-404',
    linkStatus: 'broken',
    linkErrorReason: 'Attached official circular URL failed verification (404 / unreachable notice). Fallback points to verified parent portal.',
    fallbackSourceId: 'delhi-health',
    sourceIds: ['delhi-health', 'mohfw-main'],
    uncertaintyNote:
      'BROKEN OFFICIAL LINK: Cached summary is not authoritative until confirmed on the parent GNCTD Health portal.',
  },
  {
    id: 'ed-maha-nagpur-05',
    title: 'Paediatric emergency night referral arrangement',
    facilityName: 'Nagpur Sub-District Hospital — West Zone (Illustrative Sample)',
    facilityType: 'sub_district_hospital',
    stateId: 'maharashtra',
    districtId: 'nagpur',
    jurisdiction: 'Maharashtra / Nagpur District',
    issuingAuthority: 'District Health Officer, Nagpur (illustrative)',
    noticeCode: 'SAMPLE-ED-MH-05',
    disruptionType: 'referral_arrangement',
    status: 'current',
    dataKind: 'illustrative_demo',
    publishedAt: '2026-12-30T06:30:00+05:30',
    lastVerifiedAt: '2026-12-30T13:00:00+05:30',
    affectedService: 'Specialist paediatric emergency stabilisation pathway (overnight)',
    stillOpenServices: 'General adult emergency intake remains listed on notice; verify live acceptance before travel.',
    expectedReviewWindow: 'Standing directive reviewed weekly; does not guarantee duty staffing.',
    summary:
      'Published referral arrangement outlining the officially designated alternate facility when specialist paediatric emergency review is unavailable overnight at the sub-district site.',
    referralArrangement:
      'Use 108 / 112 dispatch coordination or written referral slip after initial stabilisation. Receiving capacity is never inferred here.',
    alternateFacilities: [
      {
        name: 'Government Medical College Hospital — Nagpur (Illustrative Sample)',
        facilityType: 'medical_college_hospital',
        scope: 'Designated alternate for paediatric emergency referrals under the standing district pathway.',
        accessibilityNote: 'Wheelchair access reported in standing notice; confirm current bay access on arrival.',
        contactScope: 'Use 112 / 108 / 102 (where active) or Maharashtra Arogya portal.',
      },
    ],
    officialNoticeUrl: 'https://arogya.maharashtra.gov.in/',
    linkStatus: 'ok',
    fallbackSourceId: 'maharashtra-health',
    sourceIds: ['maharashtra-health', 'clinical-establishments'],
    uncertaintyNote:
      'Published pathway only — does NOT confirm bed, doctor, medicine, or ambulance availability at the receiving hospital.',
  },
  {
    id: 'ed-odisha-cuttack-06',
    title: 'District emergency bulletin feed currently unavailable',
    facilityName: 'Cuttack District Public Hospital (Illustrative Sample)',
    facilityType: 'district_hospital',
    stateId: 'odisha',
    districtId: 'cuttack',
    jurisdiction: 'Odisha / Cuttack District',
    issuingAuthority: 'Chief District Medical & Public Health Officer (illustrative)',
    noticeCode: 'SAMPLE-ED-OD-06',
    disruptionType: 'service_interruption',
    status: 'unavailable',
    dataKind: 'illustrative_demo',
    publishedAt: '',
    lastVerifiedAt: '',
    affectedService: 'Automated notice feed unavailable',
    stillOpenServices: 'Unknown — do not assume full operation or closure.',
    expectedReviewWindow: 'Unknown until upstream official bulletin is reachable again.',
    summary:
      'The district notice bulletin could not be retrieved during the latest check. Rather than inventing or guessing emergency status, this record directs citizens to official state channels and emergency escalation numbers.',
    referralArrangement:
      'No verified alternate facility data available while upstream source is unreachable.',
    alternateFacilities: [],
    officialNoticeUrl: '',
    linkStatus: 'unavailable',
    linkErrorReason: 'Upstream source feed could not be reached. Directing to verified Odisha Health & Family Welfare portal.',
    fallbackSourceId: 'odisha-health',
    sourceIds: ['odisha-health', 'cpgrams-main'],
    uncertaintyNote:
      'UNAVAILABLE SOURCE: Treat emergency status as unknown. Call 112 / 108 for urgent care.',
  },
  {
    id: 'ed-kerala-kozhikode-07',
    title: 'Emergency ward renovation disruption (incomplete disclosure)',
    facilityName: 'Kozhikode Public General Hospital — Annex B (Illustrative Sample)',
    facilityType: 'general_hospital',
    stateId: 'kerala',
    districtId: 'kozhikode',
    jurisdiction: 'Kerala / Kozhikode District',
    issuingAuthority: 'Hospital Superintendent Office (illustrative)',
    noticeCode: 'SAMPLE-ED-KL-07',
    disruptionType: 'service_interruption',
    status: 'incomplete',
    dataKind: 'illustrative_demo',
    publishedAt: '2026-12-29T16:00:00+05:30',
    lastVerifiedAt: '2026-12-30T10:00:00+05:30',
    affectedService: 'Minor trauma emergency room undergoing structural waterproofing',
    stillOpenServices: 'Notice references temporary relocation inside campus without publishing step-free access details.',
    expectedReviewWindow: 'Not published in notice.',
    summary:
      'Disruption notice confirms partial relocation of minor trauma intake, but omits reopening review time, barrier-free access details, and designated off-site alternate facility.',
    referralArrangement: 'Not published — confirm locally before travelling.',
    alternateFacilities: [],
    officialNoticeUrl: 'https://dhs.kerala.gov.in/',
    linkStatus: 'ok',
    fallbackSourceId: 'kerala-dhs',
    sourceIds: ['kerala-dhs', 'archived-mohfw-ref'],
    uncertaintyNote:
      'Incomplete disclosure and linked historical reference is stale. Confirm directly via official DHS portal or 112 / 108.',
  },
  {
    id: 'ed-delhi-north-08',
    title: 'Superseded emergency entrance closure notice',
    facilityName: 'Central Delhi Public General Hospital (Illustrative Sample)',
    facilityType: 'general_hospital',
    stateId: 'delhi',
    districtId: 'north-delhi',
    jurisdiction: 'NCT of Delhi / North Delhi',
    issuingAuthority: 'Office of Medical Superintendent — GNCTD Hospital (illustrative)',
    noticeCode: 'SAMPLE-ED-DL-08',
    disruptionType: 'temporary_closure',
    status: 'superseded',
    supersededById: 'ed-delhi-central-04',
    dataKind: 'illustrative_demo',
    publishedAt: '2026-12-26T10:00:00+05:30',
    lastVerifiedAt: '2026-12-26T15:00:00+05:30',
    affectedService: 'Prior emergency gate closure notice',
    stillOpenServices: 'Replaced by newer notice entry.',
    expectedReviewWindow: 'Superseded.',
    summary:
      'Retained for transparency so citizens referencing an older forwarded screenshot can see it has been replaced by a newer record.',
    referralArrangement: 'Follow the newer linked notice or verify on the official GNCTD Health portal.',
    alternateFacilities: [],
    officialNoticeUrl: 'https://health.delhi.gov.in/',
    linkStatus: 'ok',
    fallbackSourceId: 'delhi-health',
    sourceIds: ['delhi-health'],
    uncertaintyNote:
      'SUPERSEDED: Do not act on this archived notice. Follow the linked newer entry or official portal.',
  },
];

export const VERIFICATION_STEPS = [
  {
    step: 1,
    title: 'Prioritise life-saving care immediately',
    detail:
      'If someone is experiencing a medical emergency, call 112 or 108 immediately. Never delay emergency transport while reading web notices or checking links.',
  },
  {
    step: 2,
    title: 'Check the issuing authority and last-verified timestamp',
    detail:
      'Confirm who issued the notice (Civil Surgeon, DMO, Medical Superintendent, or State Health Department) and whether it was verified within the past 48 hours.',
  },
  {
    step: 3,
    title: 'Watch for stale closures, conflicts, or broken links',
    detail:
      'Older closure notices may already be lifted or extended. If two notices conflict or an official PDF link is broken, rely on the verified parent state health portal or 112 / 108.',
  },
  {
    step: 4,
    title: 'Never assume live beds, doctors, medicines, or ambulances',
    detail:
      'A disruption notice only documents published closures and referral pathways. It cannot tell you whether a bed, specialist, medicine, or ambulance is available right now.',
  },
  {
    step: 5,
    title: 'Report outdated notices without sharing patient data',
    detail:
      'Use official portals (CPGRAMS or state health portals) to request notice corrections. Never post patient names, Aadhaar, medical records, or personal phone numbers in public reports.',
  },
];

export const PLAIN_LANGUAGE_GLOSSARY = [
  {
    term: 'Emergency service interruption',
    meaning:
      'A temporary reduction or pause in one specific emergency service (such as imaging, trauma bay, or night triage) while other care may still continue.',
  },
  {
    term: 'Temporary closure',
    meaning:
      'A published pause of emergency intake at a facility or wing. Always check the timestamp: stale closure notices must not be assumed still active or lifted.',
  },
  {
    term: 'Referral arrangement',
    meaning:
      'An official instruction explaining which hospital handles diverted patients and how safe transfer is coordinated.',
  },
  {
    term: 'Alternate facility',
    meaning:
      'A public hospital officially named to receive diverted emergency patients during a disruption. Listing does not guarantee live capacity.',
  },
  {
    term: 'Stale closure notice',
    meaning:
      'A notice whose last-verified date is older than 48 hours without confirmation of renewal or reopening.',
  },
  {
    term: 'Conflicting referrals',
    meaning:
      'Two published notices that disagree on which alternate facility should receive emergency patients. Always verify with 112 / 108 or the issuing authority.',
  },
  {
    term: 'Broken official link',
    meaning:
      'A notice attachment URL that returns an error or cannot be validated safely. Broken links are suppressed and routed to verified parent portals.',
  },
  {
    term: 'Availability disclaimer',
    meaning:
      'This directory strictly refuses to infer bed counts, on-duty doctors, medicine stock, or ambulance dispatch availability.',
  },
];
