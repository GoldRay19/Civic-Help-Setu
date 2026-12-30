/**
 * Authoritative official references, recognized national emergency fallback
 * channels, and clearly separated synthetic demo records (#8049).
 *
 * Data provenance rules:
 * - `dataKind: 'official_reference'` -> Official government URLs vetted in this
 *   repository and widely recognized public emergency short codes only. No
 *   invented state/district telephone numbers or staff details.
 * - `dataKind: 'illustrative_demo'` -> Synthetic, non-dialable placeholder
 *   entries (`allowDial: false`) used to demonstrate changed-number monitoring,
 *   superseded replacement chains, duplicate-office detection, stale notices,
 *   withdrawn obsolete contacts, and unavailable-source handling.
 */

export const REGISTRY_META = {
  referenceDate: '2026-12-30',
  contactAgingAfterDays: 30,
  contactStaleAfterDays: 90,
  disclaimer:
    'This registry tracks source-linked official emergency channels alongside clearly labeled illustrative demo records for change monitoring and duplicate detection. It cannot dispatch emergency services, confirm live phone uptime, or publish changes remotely.',
};

export const DATA_KIND_LABELS = {
  official_reference: 'Official reference',
  illustrative_demo: 'Illustrative demo (non-dialable)',
};

export const OFFICE_LEVEL_LABELS = {
  national: 'National',
  state: 'State / UT',
  district: 'District',
};

export const CONTACT_STATUS_META = {
  verified: {
    label: 'Verified & current',
    tone: 'success',
    description:
      'Linked to an available official source and checked within the freshness window.',
  },
  pending_review: {
    label: 'Pending review',
    tone: 'info',
    description:
      'A change or verification note is queued for institutional reviewer approval.',
  },
  stale: {
    label: 'Stale — re-verify source',
    tone: 'warning',
    description:
      'Last verified date exceeds the freshness threshold; confirm via the official portal.',
  },
  changed: {
    label: 'Number changed',
    tone: 'warning',
    description:
      'A channel value changed relative to the recorded prior verification. Confirm old listings are withdrawn.',
  },
  superseded: {
    label: 'Superseded',
    tone: 'muted',
    description:
      'Replaced by a newer record ID linked for auditability. Do not dial or redistribute.',
  },
  withdrawn: {
    label: 'Withdrawn (obsolete)',
    tone: 'danger',
    description:
      'Removed from active use due to obsolete or unconfirmable information. Use recognized official fallback channels.',
  },
  unavailable_source: {
    label: 'Source unavailable',
    tone: 'danger',
    description:
      'The linked official source could not be reached during the last check. Use fallback channels below.',
  },
  duplicate_flagged: {
    label: 'Duplicate office flagged',
    tone: 'danger',
    description:
      'Shares an office identity or active channel with another record and requires reviewer deduplication.',
  },
};

export const REVIEW_ACTION_LABELS = {
  confirm_unchanged: 'Confirm unchanged from official source',
  number_changed: 'Record changed phone / SMS / web channel',
  mark_superseded: 'Mark superseded by replacement record',
  withdraw_obsolete: 'Withdraw obsolete contact immediately',
  flag_duplicate: 'Flag potential duplicate office',
  source_unavailable: 'Report official source unavailable',
};

export const REVIEWER_ROLES = [
  'District Registry Steward (Role)',
  'State EOC Documentation Reviewer (Role)',
  'Civic Help Setu Content Reviewer (Role)',
  'Community Verifier (Public Source Only)',
];

/**
 * Prominently displayed fallback channels that remain visible in loading,
 * error, empty, and unavailable-source states.
 */
export const FALLBACK_CHANNELS = [
  {
    id: 'fallback-112',
    number: '112',
    label: 'National Emergency Response (ERSS)',
    detail: 'Integrated police, fire, and medical emergency number across India.',
    url: 'https://ndma.gov.in/',
    allowDial: true,
    note: 'Never test-call. Confirm SMS/app availability in your state.',
  },
  {
    id: 'fallback-1070',
    number: '1070',
    label: 'State Emergency Operations Centre (SEOC)',
    detail: 'Standard state disaster control-room short code.',
    url: 'https://ndmindia.mha.gov.in/',
    allowDial: true,
    note: 'Routing varies by state; verify on your state SDMA portal.',
  },
  {
    id: 'fallback-1077',
    number: '1077',
    label: 'District Emergency Operations Centre (DEOC)',
    detail: 'Standard district disaster control-room short code.',
    url: 'https://ndmindia.mha.gov.in/',
    allowDial: true,
    note: 'Confirm active district notice on your district NIC portal.',
  },
  {
    id: 'fallback-108',
    number: '108',
    label: 'Emergency Ambulance (where active)',
    detail: 'Emergency medical response helpline in participating states/UTs.',
    url: 'https://ndma.gov.in/',
    allowDial: true,
    note: 'Check state health portal for local ambulance coverage.',
  },
  {
    id: 'fallback-101',
    number: '101',
    label: 'Fire Service',
    detail: 'Public fire emergency short code (or dial 112).',
    url: 'https://ndmindia.mha.gov.in/',
    allowDial: true,
    note: 'In immediate danger, call 112 or 101 directly.',
  },
];

export const OFFICIAL_SOURCES = [
  {
    id: 'ndma-main',
    title: 'National Disaster Management Authority (NDMA)',
    url: 'https://ndma.gov.in/',
    jurisdiction: 'National (India)',
    stateId: 'all',
    ownerRole: 'NDMA Public Information Division (Institutional)',
    lastVerifiedAt: '2026-12-27',
    refreshCadenceDays: 90,
    sourceStatus: 'available',
    dataKind: 'official_reference',
    summary:
      'National statutory authority issuing disaster preparedness advisories and official public emergency guidance.',
  },
  {
    id: 'ndmindia-mha',
    title: 'MHA Disaster Management Division (NDM India)',
    url: 'https://ndmindia.mha.gov.in/',
    jurisdiction: 'National (India)',
    stateId: 'all',
    ownerRole: 'Ministry of Home Affairs — DM Division (Institutional)',
    lastVerifiedAt: '2026-12-27',
    refreshCadenceDays: 90,
    sourceStatus: 'available',
    dataKind: 'official_reference',
    summary:
      'Central portal covering national emergency coordination, disaster management advisories, and official state linkages.',
  },
  {
    id: 'sachet-ndma',
    title: 'SACHET — Common Alerting Protocol (CAP) Portal',
    url: 'https://sachet.ndma.gov.in/',
    jurisdiction: 'National (India)',
    stateId: 'all',
    ownerRole: 'NDMA SACHET Alert Platform (Institutional)',
    lastVerifiedAt: '2026-12-27',
    refreshCadenceDays: 30,
    sourceStatus: 'available',
    dataKind: 'official_reference',
    summary:
      'Official geo-targeted disaster alert web portal aggregating warnings from NDMA, IMD, and state authorities.',
  },
  {
    id: 'ndrf-main',
    title: 'National Disaster Response Force (NDRF)',
    url: 'https://ndrf.gov.in/',
    jurisdiction: 'National (India)',
    stateId: 'all',
    ownerRole: 'NDRF Headquarters (Institutional)',
    lastVerifiedAt: '2026-12-27',
    refreshCadenceDays: 90,
    sourceStatus: 'available',
    dataKind: 'official_reference',
    summary:
      'Official emergency response force portal publishing public preparedness guidance and institutional notices.',
  },
  {
    id: 'depwd-accessibility',
    title: 'DEPwD — Barrier-Free Environment & Accessibility Guidance',
    url: 'https://depwd.gov.in/en/creation-of-barrier-free-environment/',
    jurisdiction: 'National (India)',
    stateId: 'all',
    ownerRole: 'Department of Empowerment of Persons with Disabilities',
    lastVerifiedAt: '2026-12-27',
    refreshCadenceDays: 180,
    sourceStatus: 'available',
    dataKind: 'official_reference',
    summary:
      'Reference guidance for accessible public services and inclusive emergency communication standards.',
  },
  {
    id: 'osdma-contacts',
    title: 'Odisha SDMA (OSDMA) — Emergency Contacts',
    url: 'https://www.osdma.org/emergency-contacts/',
    jurisdiction: 'State — Odisha',
    stateId: 'odisha',
    ownerRole: 'Odisha State Disaster Management Authority (Institutional)',
    lastVerifiedAt: '2026-12-27',
    refreshCadenceDays: 30,
    sourceStatus: 'available',
    dataKind: 'official_reference',
    summary:
      'Official state directory for Odisha State and District Emergency Operations Centre (SEOC/DEOC) contacts.',
  },
  {
    id: 'demo-portal-unavailable',
    title: 'Illustrative District Notice Feed (Simulated Outage)',
    url: 'https://example.org/demo-unavailable-source',
    jurisdiction: 'District — Demo Sample District',
    stateId: 'demo-state',
    ownerRole: 'Synthetic Test Fixture (Not an Official Agency)',
    lastVerifiedAt: '2026-08-15',
    refreshCadenceDays: 30,
    sourceStatus: 'unavailable',
    dataKind: 'illustrative_demo',
    summary:
      'Synthetic unavailable-source fixture demonstrating how the registry surfaces source outages and directs users to official fallback channels.',
  },
];

export const INITIAL_CONTACTS = [
  {
    id: 'nat-erss-112',
    officeKey: 'india:national:erss-112',
    officeName: 'National Emergency Response Support System (ERSS)',
    officeLevel: 'national',
    stateId: 'all',
    stateName: 'All States & UTs',
    districtId: 'all',
    districtName: 'All Districts',
    jurisdiction: 'National (India)',
    status: 'verified',
    dataKind: 'official_reference',
    lastVerifiedAt: '2026-12-27',
    verifiedByRole: 'Civic Help Setu Content Reviewer (Role)',
    channels: {
      phone: {
        status: 'published',
        value: '112',
        notes: 'Single pan-India emergency number. Do not test-call.',
        allowDial: true,
      },
      sms: {
        status: 'conditional',
        value: 'Check state ERSS SMS activation',
        notes: 'SMS/app panic support varies by state and telecom circle.',
        allowDial: false,
      },
      web: {
        status: 'published',
        value: 'NDMA & MHA official portals',
        url: 'https://ndma.gov.in/',
        notes: 'Check official notices; web portals are not live chat dispatch.',
        allowDial: false,
      },
      accessible: {
        status: 'conditional',
        value: '112 India app / text options vary by state',
        url: 'https://depwd.gov.in/en/creation-of-barrier-free-environment/',
        notes:
          'Verify locally whether your state publishes TTY, video relay, or SMS accessibility support.',
        allowDial: false,
      },
    },
    sourceIds: ['ndma-main', 'ndmindia-mha', 'depwd-accessibility'],
    supersededById: null,
    withdrawnAt: null,
    changeLog: [],
    uncertaintyNote:
      'Live call routing, wait times, and accessible relay support vary by state/UT and telecom availability.',
  },
  {
    id: 'nat-sachet-cap',
    officeKey: 'india:national:ndma-sachet',
    officeName: 'NDMA SACHET Public Alert Portal',
    officeLevel: 'national',
    stateId: 'all',
    stateName: 'All States & UTs',
    districtId: 'all',
    districtName: 'All Districts',
    jurisdiction: 'National (India)',
    status: 'verified',
    dataKind: 'official_reference',
    lastVerifiedAt: '2026-12-27',
    verifiedByRole: 'Civic Help Setu Content Reviewer (Role)',
    channels: {
      phone: {
        status: 'not_published',
        value: 'Web alert portal — dial 112 for emergencies',
        notes: 'Alert portal does not accept emergency voice dispatch calls.',
        allowDial: false,
      },
      sms: {
        status: 'conditional',
        value: 'Geo-targeted CAP SMS alerts (receive-only)',
        notes: 'Alerts are broadcast by authorities; residents cannot reply to request rescue.',
        allowDial: false,
      },
      web: {
        status: 'published',
        value: 'https://sachet.ndma.gov.in/',
        url: 'https://sachet.ndma.gov.in/',
        notes: 'Public low-bandwidth web advisory feed.',
        allowDial: false,
      },
      accessible: {
        status: 'published',
        value: 'Browser-readable text alerts (multilingual CAP)',
        url: 'https://sachet.ndma.gov.in/',
        notes: 'Screen-reader compatibility depends on downstream browser and device settings.',
        allowDial: false,
      },
    },
    sourceIds: ['sachet-ndma', 'ndma-main'],
    supersededById: null,
    withdrawnAt: null,
    changeLog: [],
    uncertaintyNote:
      'Broadcast portal only; always verify local shelter/evacuation orders on district portals.',
  },
  {
    id: 'st-odisha-seoc',
    officeKey: 'odisha:state:seoc',
    officeName: 'Odisha State Emergency Operations Centre (SEOC) — Reference',
    officeLevel: 'state',
    stateId: 'odisha',
    stateName: 'Odisha',
    districtId: 'all',
    districtName: 'All Districts (State-level)',
    jurisdiction: 'State — Odisha',
    status: 'verified',
    dataKind: 'official_reference',
    lastVerifiedAt: '2026-12-27',
    verifiedByRole: 'State EOC Documentation Reviewer (Role)',
    channels: {
      phone: {
        status: 'published',
        value: '1070',
        notes: 'Standard state disaster control-room short code; confirm direct lines on OSDMA.',
        allowDial: true,
      },
      sms: {
        status: 'not_published',
        value: 'Not confirmed in this static registry',
        notes: 'Check the linked OSDMA official contacts page for any published SMS channel.',
        allowDial: false,
      },
      web: {
        status: 'published',
        value: 'OSDMA Emergency Contacts Directory',
        url: 'https://www.osdma.org/emergency-contacts/',
        notes: 'Authoritative state portal for SEOC and district control-room lists.',
        allowDial: false,
      },
      accessible: {
        status: 'not_published',
        value: 'Confirm accessible relay on OSDMA portal',
        url: 'https://www.osdma.org/emergency-contacts/',
        notes: 'Do not assume sign-language/TTY channels are active unless explicitly published.',
        allowDial: false,
      },
    },
    sourceIds: ['osdma-contacts', 'ndmindia-mha'],
    supersededById: null,
    withdrawnAt: null,
    changeLog: [],
    uncertaintyNote:
      'State landline numbers and officer rosters change frequently and are intentionally omitted here; open the official OSDMA page for live rosters.',
  },
  {
    id: 'demo-dist-a-deoc-current',
    officeKey: 'demo-state:demo-alpha:deoc',
    officeName: 'Demo District Alpha Emergency Control Room (DEOC)',
    officeLevel: 'district',
    stateId: 'demo-state',
    stateName: 'Demo State (Synthetic)',
    districtId: 'demo-alpha',
    districtName: 'Demo District Alpha',
    jurisdiction: 'District — Demo Alpha (Illustrative)',
    status: 'changed',
    dataKind: 'illustrative_demo',
    lastVerifiedAt: '2026-12-28',
    verifiedByRole: 'District Registry Steward (Role)',
    channels: {
      phone: {
        status: 'published',
        value: 'DEMO-1077-NEW',
        notes: 'Synthetic placeholder illustrating a recently changed control-room number.',
        allowDial: false,
      },
      sms: {
        status: 'published',
        value: 'DEMO-SMS-1077',
        notes: 'Synthetic SMS placeholder (not a real destination).',
        allowDial: false,
      },
      web: {
        status: 'published',
        value: 'Illustrative replacement notice',
        url: 'https://ndmindia.mha.gov.in/',
        notes: 'Links to national framework for demo safety.',
        allowDial: false,
      },
      accessible: {
        status: 'conditional',
        value: 'Synthetic accessible text desk note',
        notes: 'Demonstrates recording accessible alternatives where published.',
        allowDial: false,
      },
    },
    sourceIds: ['ndmindia-mha'],
    supersededById: null,
    withdrawnAt: null,
    changeLog: [
      {
        changeId: 'chg-alpha-01',
        date: '2026-12-28',
        field: 'phone',
        previousValue: 'DEMO-1077-OLD',
        newValue: 'DEMO-1077-NEW',
        summary: 'Illustrative notice replaced prior synthetic control-room line.',
        sourceId: 'ndmindia-mha',
        recordedByRole: 'District Registry Steward (Role)',
        status: 'pending_review',
      },
    ],
    uncertaintyNote:
      'Synthetic demo entry only. Used to verify changed-number detection and review workflows without exposing real staff or unverified lines.',
  },
  {
    id: 'demo-dist-a-deoc-old',
    officeKey: 'demo-state:demo-alpha:deoc',
    officeName: 'Demo District Alpha Emergency Control Room (Legacy Line)',
    officeLevel: 'district',
    stateId: 'demo-state',
    stateName: 'Demo State (Synthetic)',
    districtId: 'demo-alpha',
    districtName: 'Demo District Alpha',
    jurisdiction: 'District — Demo Alpha (Illustrative)',
    status: 'superseded',
    dataKind: 'illustrative_demo',
    lastVerifiedAt: '2026-07-10',
    verifiedByRole: 'District Registry Steward (Role)',
    channels: {
      phone: {
        status: 'unavailable',
        value: 'DEMO-1077-OLD',
        notes: 'Superseded synthetic placeholder — must not be dialed or copied.',
        allowDial: false,
      },
      sms: {
        status: 'not_published',
        value: 'Withdrawn',
        notes: 'Replaced by demo-dist-a-deoc-current.',
        allowDial: false,
      },
      web: {
        status: 'not_published',
        value: 'Archived',
        notes: 'Retained solely for change-history auditability.',
        allowDial: false,
      },
      accessible: {
        status: 'not_published',
        value: 'See replacement record',
        notes: 'Follow linked replacement record ID.',
        allowDial: false,
      },
    },
    sourceIds: ['ndmindia-mha'],
    supersededById: 'demo-dist-a-deoc-current',
    supersededReason: 'Replaced after synthetic office migration notice.',
    withdrawnAt: '2026-12-28',
    changeLog: [
      {
        changeId: 'chg-alpha-sup',
        date: '2026-12-28',
        field: 'status',
        previousValue: 'verified',
        newValue: 'superseded',
        summary: 'Marked superseded and linked to demo-dist-a-deoc-current.',
        sourceId: 'ndmindia-mha',
        recordedByRole: 'District Registry Steward (Role)',
        status: 'approved',
      },
    ],
    uncertaintyNote:
      'Synthetic superseded record kept linked for audit history and withdrawal verification.',
  },
  {
    id: 'demo-dist-b-deoc-dup-1',
    officeKey: 'demo-state:demo-beta:deoc',
    officeName: 'Demo District Beta Disaster Control Room',
    officeLevel: 'district',
    stateId: 'demo-state',
    stateName: 'Demo State (Synthetic)',
    districtId: 'demo-beta',
    districtName: 'Demo District Beta',
    jurisdiction: 'District — Demo Beta (Illustrative)',
    status: 'duplicate_flagged',
    dataKind: 'illustrative_demo',
    lastVerifiedAt: '2026-12-20',
    verifiedByRole: 'Civic Help Setu Content Reviewer (Role)',
    channels: {
      phone: {
        status: 'published',
        value: 'DEMO-BETA-201',
        notes: 'Synthetic active entry 1 of duplicate pair.',
        allowDial: false,
      },
      sms: {
        status: 'not_published',
        value: 'Not published',
        notes: 'No SMS line listed in synthetic fixture.',
        allowDial: false,
      },
      web: {
        status: 'not_published',
        value: 'Not published',
        notes: 'Check official state portal in real incidents.',
        allowDial: false,
      },
      accessible: {
        status: 'not_published',
        value: 'Not published',
        notes: 'Accessibility alternative pending verification.',
        allowDial: false,
      },
    },
    sourceIds: ['ndma-main'],
    supersededById: null,
    withdrawnAt: null,
    changeLog: [],
    uncertaintyNote:
      'Synthetic demo record intentionally sharing an office identity with another active record to test duplicate-office detection.',
  },
  {
    id: 'demo-dist-b-deoc-dup-2',
    officeKey: 'demo-state:demo-beta:deoc',
    officeName: 'Demo District Beta Control Room Cell',
    officeLevel: 'district',
    stateId: 'demo-state',
    stateName: 'Demo State (Synthetic)',
    districtId: 'demo-beta',
    districtName: 'Demo District Beta',
    jurisdiction: 'District — Demo Beta (Illustrative)',
    status: 'pending_review',
    dataKind: 'illustrative_demo',
    lastVerifiedAt: '2026-12-21',
    verifiedByRole: 'Community Verifier (Public Source Only)',
    channels: {
      phone: {
        status: 'published',
        value: 'DEMO-BETA-202',
        notes: 'Synthetic active entry 2 of duplicate pair.',
        allowDial: false,
      },
      sms: {
        status: 'published',
        value: 'DEMO-BETA-SMS',
        notes: 'Synthetic SMS placeholder.',
        allowDial: false,
      },
      web: {
        status: 'not_published',
        value: 'Not published',
        notes: 'No portal confirmed in synthetic fixture.',
        allowDial: false,
      },
      accessible: {
        status: 'not_published',
        value: 'Not published',
        notes: 'Pending verification.',
        allowDial: false,
      },
    },
    sourceIds: ['ndma-main'],
    supersededById: null,
    withdrawnAt: null,
    changeLog: [],
    uncertaintyNote:
      'Synthetic duplicate-office entry awaiting reviewer merge or withdrawal decision.',
  },
  {
    id: 'demo-dist-c-stale',
    officeKey: 'demo-state:demo-gamma:deoc',
    officeName: 'Demo District Gamma Relief Control Room',
    officeLevel: 'district',
    stateId: 'demo-state',
    stateName: 'Demo State (Synthetic)',
    districtId: 'demo-gamma',
    districtName: 'Demo District Gamma',
    jurisdiction: 'District — Demo Gamma (Illustrative)',
    status: 'stale',
    dataKind: 'illustrative_demo',
    lastVerifiedAt: '2026-07-01',
    verifiedByRole: 'District Registry Steward (Role)',
    channels: {
      phone: {
        status: 'published',
        value: 'DEMO-GAMMA-301',
        notes: 'Last checked >90 days ago; treat as unconfirmed.',
        allowDial: false,
      },
      sms: {
        status: 'not_published',
        value: 'Not published',
        notes: 'No SMS channel listed.',
        allowDial: false,
      },
      web: {
        status: 'not_published',
        value: 'Not published',
        notes: 'No portal confirmed.',
        allowDial: false,
      },
      accessible: {
        status: 'not_published',
        value: 'Not published',
        notes: 'Not published in synthetic fixture.',
        allowDial: false,
      },
    },
    sourceIds: ['ndmindia-mha'],
    supersededById: null,
    withdrawnAt: null,
    changeLog: [],
    uncertaintyNote:
      'Exceeds the 90-day verification SLA. Synthetic fixture for stale-data alerts.',
  },
  {
    id: 'demo-dist-d-unavailable',
    officeKey: 'demo-state:demo-delta:deoc',
    officeName: 'Demo District Delta Control Room (Feed Offline)',
    officeLevel: 'district',
    stateId: 'demo-state',
    stateName: 'Demo State (Synthetic)',
    districtId: 'demo-delta',
    districtName: 'Demo District Delta',
    jurisdiction: 'District — Demo Delta (Illustrative)',
    status: 'unavailable_source',
    dataKind: 'illustrative_demo',
    lastVerifiedAt: '2026-08-15',
    verifiedByRole: 'State EOC Documentation Reviewer (Role)',
    channels: {
      phone: {
        status: 'unavailable',
        value: 'Source unavailable — use 1077 / 112',
        notes: 'Linked source feed failed refresh.',
        allowDial: false,
      },
      sms: {
        status: 'unavailable',
        value: 'Source unavailable',
        notes: 'Cannot confirm SMS status while upstream feed is offline.',
        allowDial: false,
      },
      web: {
        status: 'unavailable',
        value: 'Source offline',
        notes: 'Fallback to recognised national/state official portals.',
        allowDial: false,
      },
      accessible: {
        status: 'unavailable',
        value: 'Source unavailable',
        notes: 'Verify directly through official SDMA/NDMA channels.',
        allowDial: false,
      },
    },
    sourceIds: ['demo-portal-unavailable'],
    supersededById: null,
    withdrawnAt: null,
    changeLog: [],
    uncertaintyNote:
      'Demonstrates the unavailable-source state when an official portal cannot be reached.',
  },
  {
    id: 'demo-dist-e-withdrawn',
    officeKey: 'demo-state:demo-epsilon:deoc',
    officeName: 'Demo District Epsilon Temporary Monsoon Desk (Closed)',
    officeLevel: 'district',
    stateId: 'demo-state',
    stateName: 'Demo State (Synthetic)',
    districtId: 'demo-epsilon',
    districtName: 'Demo District Epsilon',
    jurisdiction: 'District — Demo Epsilon (Illustrative)',
    status: 'withdrawn',
    dataKind: 'illustrative_demo',
    lastVerifiedAt: '2026-09-10',
    verifiedByRole: 'State EOC Documentation Reviewer (Role)',
    channels: {
      phone: {
        status: 'unavailable',
        value: 'Withdrawn — do not use',
        notes: 'Seasonal desk closed; contact reverted to standard district 1077 / 112.',
        allowDial: false,
      },
      sms: {
        status: 'unavailable',
        value: 'Withdrawn',
        notes: 'Channel closed.',
        allowDial: false,
      },
      web: {
        status: 'not_published',
        value: 'Archived',
        notes: 'No active desk portal.',
        allowDial: false,
      },
      accessible: {
        status: 'not_published',
        value: 'Use 112 / 1077 fallback',
        notes: 'Verify active accessible channel on official state portal.',
        allowDial: false,
      },
    },
    sourceIds: ['ndmindia-mha'],
    supersededById: null,
    supersededReason: 'Temporary seasonal desk closed with no direct replacement ID.',
    withdrawnAt: '2026-11-30',
    changeLog: [
      {
        changeId: 'chg-eps-wd',
        date: '2026-11-30',
        field: 'status',
        previousValue: 'verified',
        newValue: 'withdrawn',
        summary: 'Obsolete temporary desk withdrawn; users routed to fallback channels.',
        sourceId: 'ndmindia-mha',
        recordedByRole: 'State EOC Documentation Reviewer (Role)',
        status: 'approved',
      },
    ],
    uncertaintyNote:
      'Synthetic withdrawn entry demonstrating fast withdrawal when no replacement ID exists.',
  },
];

export const PLAIN_LANGUAGE_GLOSSARY = [
  {
    term: 'SEOC / DEOC',
    meaning:
      'State Emergency Operations Centre (SEOC) and District Emergency Operations Centre (DEOC) are the official government control rooms that coordinate disaster warnings and response.',
  },
  {
    term: 'Superseded vs Withdrawn',
    meaning:
      'Superseded means an old entry has been replaced by a newer linked record ID. Withdrawn means the contact was removed from active use (for example, a closed temporary desk) with no single replacement record — use 112, 1070, or 1077 instead.',
  },
  {
    term: 'Why we never test-call emergency numbers',
    meaning:
      'Calling 112, 1070, 1077, 108, or 101 just to check if they work ties up live emergency dispatch lines needed by people in danger. Verification must rely only on official government portals, gazettes, or written agency notices.',
  },
  {
    term: 'Accessible alternatives',
    meaning:
      'Non-voice contact options such as SMS, web portals, text-relay, TTY, or mobile emergency apps where officially published. If not explicitly published by the authority, this registry marks it "Not published" rather than guessing.',
  },
  {
    term: 'Illustrative demo records',
    meaning:
      'Synthetic placeholder records labeled DEMO-* with dialing disabled. They exist only to demonstrate changed-number tracking, duplicate detection, stale-data warnings, withdrawals, and reviewer workflows without inventing real phone numbers or exposing personal data.',
  },
];
