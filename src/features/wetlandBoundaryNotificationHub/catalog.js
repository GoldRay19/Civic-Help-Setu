/**
 * @file catalog.js
 * @description Source-linked catalog for the Public Wetland Boundary Notification
 * and Community Comment Reference Hub (#6208).
 *
 * IMPORTANT PROVENANCE SEPARATION:
 * - `WETLAND_RECORDS` contains structured reference entries.
 *   Real-world entries (`isIllustrativeDemo: false`) reuse ONLY verified public
 *   authority URLs checked in this repository (see docs/issue-3845-wetland-review.md)
 *   and leave unverified notice numbers, deadlines, and contacts explicitly null.
 *   Illustrative workflow entries (`isIllustrativeDemo: true`) exist solely to
 *   demonstrate version comparison, revised maps, changed consultation dates,
 *   overlapping names, map quality flags, and withdrawn notices without fabricating
 *   government rules, contacts, or legal determinations.
 * - `EDITORIAL_GUIDE` and `OBJECTION_CHECKLIST_TEMPLATE` are strictly separated
 *   editorial aids and are NEVER official government rules or legal advice.
 */

export const HUB_REFERENCE_DATE = '2026-12-27';

export const NOTIFICATION_STAGES = ['draft', 'final', 'amended', 'withdrawn'];

export const ALLOWED_AUTHORITY_HOSTS = Object.freeze({
  Kerala: ['swak.kerala.gov.in', 'indianwetlands.in', 'moef.gov.in', 'envt.kerala.gov.in'],
  'Tamil Nadu': ['tnswa.tn.gov.in', 'indianwetlands.in', 'moef.gov.in'],
  Maharashtra: ['indianwetlands.in', 'moef.gov.in'],
  Odisha: ['indianwetlands.in', 'moef.gov.in'],
});

export const MAP_FILE_STATUSES = [
  'available',
  'missing',
  'unreadable',
  'inconsistent',
];

export const RECORD_PROVENANCE_TYPES = Object.freeze({
  VERIFIED_PUBLIC_PROFILE: 'verified-public-profile',
  ILLUSTRATIVE_DEMO: 'illustrative-demo',
});

export const WETLAND_RECORDS = [
  // ---------------------------------------------------------------------------
  // 1. Verified public authority profile — Ashtamudi Wetland (Kerala, Kollam)
  // ---------------------------------------------------------------------------
  {
    id: 'kl-kollam-ashtamudi',
    name: 'Ashtamudi Wetland',
    officialCode: 'IN-KL-KOL-RAM-1284',
    jurisdiction: {
      state: 'Kerala',
      district: 'Kollam',
      authority: 'State Wetland Authority Kerala (SWAK)',
      authorityPortalUrl: 'https://www.swak.kerala.gov.in/',
    },
    provenanceType: RECORD_PROVENANCE_TYPES.VERIFIED_PUBLIC_PROFILE,
    isIllustrativeDemo: false,
    sourceAvailability: 'available',
    disclosureNote:
      'Only public inventory and state wetland portal references are listed. Exact sensitive ecological coordinates are excluded.',
    activeVersionId: 'kl-ashtamudi-v1-ref',
    versions: [
      {
        versionId: 'kl-ashtamudi-v1-ref',
        stage: 'final',
        label: 'Public inventory & state notification PDF reference',
        noticeNumber: null,
        gazetteReference: null,
        publicationDate: null,
        effectiveDate: null,
        lastVerifiedDate: '2026-12-23',
        supersedesVersionId: null,
        isWithdrawn: false,
        withdrawalReason: null,
        sourceUrl:
          'https://www.swak.kerala.gov.in/images/pdf/wetland-notifications/2.Ashtamudi.pdf#page=16',
        inventoryUrl: 'https://indianwetlands.in/view-wetland/?profile=MTI4NA%3D%3D',
        submissionChannel: {
          rawText:
            'Not recorded in this hub. Confirm the official submission channel directly with State Wetland Authority Kerala (SWAK).',
          isPublished: false,
          mode: 'verify-with-authority',
        },
        submissionDeadline: {
          rawText: 'No active consultation deadline recorded here.',
          deadlineDate: null,
          timezone: null,
          isExtended: false,
          previousDeadlineDate: null,
        },
        mapMetadata: {
          title: 'Ashtamudi Wetland notification document (page 16 map reference)',
          sheetId: 'Not recorded — check PDF page 16',
          scale: null,
          projection: null,
          format: 'PDF',
          publicationDate: null,
          areaHectares: null,
          zoneOfInfluence: null,
          fileStatus: 'available',
          fileStatusReason:
            'Direct PDF link verified in repository catalog (#3845) on 2026-12-23. Map scale and gazette dates require manual check in the source PDF.',
          inconsistencyDetails: null,
        },
        boundarySchedule: {
          summary:
            'Consult the official SWAK PDF document for the notified boundary schedule and survey references. This hub does not transcribe unverified coordinates.',
          surveyReferencesRaw: 'Verify survey references directly in official SWAK notification PDF.',
          cardinalBoundaries: {
            north: 'Not transcribed here — check official PDF',
            south: 'Not transcribed here — check official PDF',
            east: 'Not transcribed here — check official PDF',
            west: 'Not transcribed here — check official PDF',
          },
          redactedSensitiveFields: true,
        },
        correctionNote: null,
      },
    ],
    consultations: [],
  },

  // ---------------------------------------------------------------------------
  // 2. Verified public authority profile — Sasthamkotta Lake (Kerala, Kollam)
  // ---------------------------------------------------------------------------
  {
    id: 'kl-kollam-sasthamkotta',
    name: 'Sasthamkotta Lake',
    officialCode: 'IN-KL-KOL-RAM-1282',
    jurisdiction: {
      state: 'Kerala',
      district: 'Kollam',
      authority: 'State Wetland Authority Kerala (SWAK)',
      authorityPortalUrl: 'https://www.swak.kerala.gov.in/',
    },
    provenanceType: RECORD_PROVENANCE_TYPES.VERIFIED_PUBLIC_PROFILE,
    isIllustrativeDemo: false,
    sourceAvailability: 'available',
    disclosureNote:
      'Public Ramsar inventory and SWAK state brief links only. Sensitive habitat locations are omitted.',
    activeVersionId: 'kl-sasthamkotta-v1-ref',
    versions: [
      {
        versionId: 'kl-sasthamkotta-v1-ref',
        stage: 'final',
        label: 'Public inventory & state brief reference',
        noticeNumber: null,
        gazetteReference: null,
        publicationDate: null,
        effectiveDate: null,
        lastVerifiedDate: '2026-12-23',
        supersedesVersionId: null,
        isWithdrawn: false,
        withdrawalReason: null,
        sourceUrl:
          'https://www.swak.kerala.gov.in/images/pdf/wetland-notifications/17.Sasthamkotta-Lake.pdf',
        inventoryUrl: 'https://indianwetlands.in/view-wetland/?profile=MTI4Mg%3D%3D',
        submissionChannel: {
          rawText:
            'Not recorded in this hub. Confirm the official submission channel directly with State Wetland Authority Kerala (SWAK).',
          isPublished: false,
          mode: 'verify-with-authority',
        },
        submissionDeadline: {
          rawText: 'No active consultation deadline recorded here.',
          deadlineDate: null,
          timezone: null,
          isExtended: false,
          previousDeadlineDate: null,
        },
        mapMetadata: {
          title: 'Sasthamkotta Lake SWAK brief document',
          sheetId: 'Not recorded — check state brief PDF',
          scale: null,
          projection: null,
          format: 'PDF',
          publicationDate: null,
          areaHectares: null,
          zoneOfInfluence: null,
          fileStatus: 'available',
          fileStatusReason:
            'Public brief link verified in repository catalog (#3845) on 2026-12-23. Confirm latest notified sheet with SWAK.',
          inconsistencyDetails: null,
        },
        boundarySchedule: {
          summary:
            'Refer directly to the SWAK brief document and national inventory entry for authoritative boundaries.',
          surveyReferencesRaw: 'Verify survey references directly in official SWAK brief PDF.',
          cardinalBoundaries: {
            north: 'Not transcribed here — check official PDF',
            south: 'Not transcribed here — check official PDF',
            east: 'Not transcribed here — check official PDF',
            west: 'Not transcribed here — check official PDF',
          },
          redactedSensitiveFields: true,
        },
        correctionNote: null,
      },
    ],
    consultations: [],
  },

  // ---------------------------------------------------------------------------
  // 3. Verified public authority profile — Pallikaranai Marsh (Tamil Nadu, Chennai)
  // ---------------------------------------------------------------------------
  {
    id: 'tn-chennai-pallikaranai',
    name: 'Pallikaranai Marsh',
    officialCode: 'IN-TN-CHN-RAM-2052',
    jurisdiction: {
      state: 'Tamil Nadu',
      district: 'Chennai',
      authority: 'Tamil Nadu State Wetlands Authority (TNSWA)',
      authorityPortalUrl:
        'https://www.tnswa.tn.gov.in/ramsar-site-information.php?token=Pallikaranai-Marsh-Reserve-Forest',
    },
    provenanceType: RECORD_PROVENANCE_TYPES.VERIFIED_PUBLIC_PROFILE,
    isIllustrativeDemo: false,
    sourceAvailability: 'available',
    disclosureNote:
      'Only public inventory and RIS location document references are linked. No sensitive roosting or nesting coordinates are stored.',
    activeVersionId: 'tn-pallikaranai-v1-ref',
    versions: [
      {
        versionId: 'tn-pallikaranai-v1-ref',
        stage: 'final',
        label: 'Public inventory & RIS location record reference',
        noticeNumber: null,
        gazetteReference: null,
        publicationDate: null,
        effectiveDate: null,
        lastVerifiedDate: '2026-12-23',
        supersedesVersionId: null,
        isWithdrawn: false,
        withdrawalReason: null,
        sourceUrl:
          'https://tnswa.tn.gov.in/pdf/ris_document/Pallikaranai%20Marsh%20Reserve%20Forest.pdf#page=3',
        inventoryUrl: 'https://indianwetlands.in/view-wetland/?profile=MjA1Mg%3D%3D',
        submissionChannel: {
          rawText:
            'Not recorded in this hub. Confirm the official submission channel directly with Tamil Nadu State Wetlands Authority (TNSWA).',
          isPublished: false,
          mode: 'verify-with-authority',
        },
        submissionDeadline: {
          rawText: 'No active consultation deadline recorded here.',
          deadlineDate: null,
          timezone: null,
          isExtended: false,
          previousDeadlineDate: null,
        },
        mapMetadata: {
          title: 'Pallikaranai Marsh Reserve Forest RIS document (page 3 location record)',
          sheetId: 'Not recorded — check RIS PDF page 3',
          scale: null,
          projection: null,
          format: 'PDF',
          publicationDate: null,
          areaHectares: null,
          zoneOfInfluence: null,
          fileStatus: 'available',
          fileStatusReason:
            'RIS PDF link verified in repository catalog (#3845) on 2026-12-23. Confirm latest gazette sheet with TNSWA.',
          inconsistencyDetails: null,
        },
        boundarySchedule: {
          summary:
            'Check the TNSWA RIS document and state authority portal for authoritative boundary descriptions and latest status.',
          surveyReferencesRaw: 'Verify survey references directly in official TNSWA document.',
          cardinalBoundaries: {
            north: 'Not transcribed here — check official PDF',
            south: 'Not transcribed here — check official PDF',
            east: 'Not transcribed here — check official PDF',
            west: 'Not transcribed here — check official PDF',
          },
          redactedSensitiveFields: true,
        },
        correctionNote: null,
      },
    ],
    consultations: [],
  },

  // ---------------------------------------------------------------------------
  // 4. Illustrative demo — Full draft → final → amended lifecycle, revised maps,
  //    changed consultation dates, overlapping name test ("Vellar Wetland")
  // ---------------------------------------------------------------------------
  {
    id: 'demo-tn-cuddalore-vellar',
    name: 'Vellar Wetland',
    officialCode: 'DEMO-TN-CUD-001',
    jurisdiction: {
      state: 'Tamil Nadu',
      district: 'Cuddalore',
      authority: 'Tamil Nadu State Wetlands Authority (TNSWA)',
      authorityPortalUrl: 'https://www.tnswa.tn.gov.in/',
    },
    provenanceType: RECORD_PROVENANCE_TYPES.ILLUSTRATIVE_DEMO,
    isIllustrativeDemo: true,
    sourceAvailability: 'available',
    disclosureNote:
      'Illustrative schema demonstration only — not a real government notification. Sensitive ecological coordinates are intentionally omitted.',
    activeVersionId: 'demo-vellar-cud-v3-amended',
    versions: [
      {
        versionId: 'demo-vellar-cud-v1-draft',
        stage: 'draft',
        label: 'Draft Notification (Illustrative v1)',
        noticeNumber: 'DEMO-DRAFT-2026-014',
        gazetteReference: 'Illustrative Gazette Entry A-14 (demo only)',
        publicationDate: '2026-09-01',
        effectiveDate: null,
        lastVerifiedDate: '2026-12-20',
        supersedesVersionId: null,
        isWithdrawn: false,
        withdrawalReason: null,
        sourceUrl: 'https://www.tnswa.tn.gov.in/',
        inventoryUrl: 'https://indianwetlands.in/',
        submissionChannel: {
          rawText:
            'Illustrative placeholder only: "Submit written objections citing Notice No. DEMO-DRAFT-2026-014 to the Member Secretary via the official portal listed on tnswa.tn.gov.in." (Do not send real filings to this sample text.)',
          isPublished: true,
          mode: 'portal-and-post',
        },
        submissionDeadline: {
          rawText: '60 days from publication — 2026-10-31 (17:30 IST, illustrative)',
          deadlineDate: '2026-10-31',
          timezone: 'IST',
          isExtended: false,
          previousDeadlineDate: null,
        },
        mapMetadata: {
          title: 'Illustrative indicative draft boundary map',
          sheetId: 'DEMO-SHEET-01-IND',
          scale: '1:50,000',
          projection: 'WGS84 / UTM (illustrative)',
          format: 'PDF (indicative)',
          publicationDate: '2026-09-01',
          areaHectares: 142.5,
          zoneOfInfluence: '50 m indicative buffer',
          fileStatus: 'available',
          fileStatusReason: 'Sample draft map available at indicative 1:50,000 scale.',
          inconsistencyDetails: null,
        },
        boundarySchedule: {
          summary:
            'Indicative draft wetland boundary covering north bank marsh and adjoining seasonal channel (illustrative sample description).',
          surveyReferencesRaw: 'S.No. 101/1, S.No. 102, S.No. 103/2, S.No. 104',
          cardinalBoundaries: {
            north: 'Illustrative bund road adjacent to S.No. 101/1',
            south: 'Seasonal drainage channel meeting S.No. 104',
            east: 'Estuarine embankment edge (indicative line)',
            west: 'Village common track bordering S.No. 102',
          },
          redactedSensitiveFields: true,
        },
        correctionNote: null,
      },
      {
        versionId: 'demo-vellar-cud-v2-final',
        stage: 'final',
        label: 'Final Notification (Illustrative v2)',
        noticeNumber: 'DEMO-FINAL-2026-089',
        gazetteReference: 'Illustrative Gazette Entry B-89 (demo only)',
        publicationDate: '2026-11-20',
        effectiveDate: '2026-11-20',
        lastVerifiedDate: '2026-12-20',
        supersedesVersionId: 'demo-vellar-cud-v1-draft',
        isWithdrawn: false,
        withdrawalReason: null,
        sourceUrl: 'https://www.tnswa.tn.gov.in/',
        inventoryUrl: 'https://indianwetlands.in/',
        submissionChannel: {
          rawText:
            'Illustrative placeholder only: Final notice stage. Refer to the State Wetland Authority portal for post-notification representation channels.',
          isPublished: true,
          mode: 'authority-portal',
        },
        submissionDeadline: {
          rawText: 'Extended consultation window closed on 2026-11-15 (illustrative)',
          deadlineDate: '2026-11-15',
          timezone: 'IST',
          isExtended: true,
          previousDeadlineDate: '2026-10-31',
        },
        mapMetadata: {
          title: 'Illustrative cadastral final boundary map',
          sheetId: 'DEMO-SHEET-01-REV2',
          scale: '1:10,000',
          projection: 'WGS84 / UTM (illustrative)',
          format: 'PDF (cadastral overlay)',
          publicationDate: '2026-11-20',
          areaHectares: 158.0,
          zoneOfInfluence: '100 m notified zone of influence',
          fileStatus: 'available',
          fileStatusReason: 'Revised map published at 1:10,000 scale replacing indicative draft sheet.',
          inconsistencyDetails: null,
        },
        boundarySchedule: {
          summary:
            'Finalized boundary expanded northward after field verification to include contiguous reed bed parcels (illustrative sample).',
          surveyReferencesRaw: 'S.No. 101/1, S.No. 102, S.No. 104, S.No. 105/1, S.No. 106',
          cardinalBoundaries: {
            north: 'Northern feeder inlet beyond S.No. 105/1',
            south: 'Seasonal drainage channel meeting S.No. 104',
            east: 'Estuarine embankment edge (cadastral pillar line)',
            west: 'Village common track bordering S.No. 102 and S.No. 106',
          },
          redactedSensitiveFields: true,
        },
        correctionNote:
          'Revised area from 142.5 ha to 158.0 ha; removed S.No. 103/2 (road alignment) and added contiguous parcels S.No. 105/1 and S.No. 106.',
      },
      {
        versionId: 'demo-vellar-cud-v3-amended',
        stage: 'amended',
        label: 'Amended Corrigendum & Revised Map (Illustrative v3)',
        noticeNumber: 'DEMO-CORR-2026-102',
        gazetteReference: 'Illustrative Corrigendum C-102 (demo only)',
        publicationDate: '2026-12-12',
        effectiveDate: '2026-12-12',
        lastVerifiedDate: '2026-12-26',
        supersedesVersionId: 'demo-vellar-cud-v2-final',
        isWithdrawn: false,
        withdrawalReason: null,
        sourceUrl: 'https://www.tnswa.tn.gov.in/',
        inventoryUrl: 'https://indianwetlands.in/',
        submissionChannel: {
          rawText:
            'Illustrative placeholder only: "Comments on the amended boundary schedule may be submitted quoting DEMO-CORR-2026-102 via the authority office before the closing date."',
          isPublished: true,
          mode: 'portal-and-post',
        },
        submissionDeadline: {
          rawText: 'Amended comment window closes 2027-01-02 (17:30 IST, illustrative)',
          deadlineDate: '2027-01-02',
          timezone: 'IST',
          isExtended: true,
          previousDeadlineDate: '2026-12-28',
        },
        mapMetadata: {
          title: 'Illustrative revised high-scale boundary sheet',
          sheetId: 'DEMO-SHEET-01-REV3',
          scale: '1:4,000',
          projection: 'WGS84 / UTM (illustrative)',
          format: 'PDF (high-scale sheet)',
          publicationDate: '2026-12-12',
          areaHectares: 161.2,
          zoneOfInfluence: '100 m notified zone of influence',
          fileStatus: 'inconsistent',
          fileStatusReason:
            'Map schedule table lists 161.2 ha while the accompanying corrigendum summary line prints 158.0 ha.',
          inconsistencyDetails:
            'Area mismatch of 3.2 ha between revised map sheet DEMO-SHEET-01-REV3 (161.2 ha) and narrative paragraph 2 (158.0 ha). Request certified clarification before citing acreage.',
        },
        boundarySchedule: {
          summary:
            'Corrigendum updates eastern pillar labels and adds S.No. 107/3 inlet parcel; acreage typo flagged pending authority clarification (illustrative).',
          surveyReferencesRaw: 'S.No. 101/1, S.No. 102, S.No. 104, S.No. 105/1, S.No. 106, S.No. 107/3',
          cardinalBoundaries: {
            north: 'Northern feeder inlet beyond S.No. 105/1',
            south: 'Seasonal drainage channel meeting S.No. 104',
            east: 'Estuarine embankment edge (re-indexed pillars E1–E6) and S.No. 107/3',
            west: 'Village common track bordering S.No. 102 and S.No. 106',
          },
          redactedSensitiveFields: true,
        },
        correctionNote:
          'Added S.No. 107/3 inlet parcel and upgraded map scale from 1:10,000 to 1:4,000. Inconsistency between map table and narrative acreage is flagged for verification.',
      },
    ],
    consultations: [
      {
        id: 'cons-vellar-1',
        eventType: 'hearing-rescheduled',
        title: 'Local community consultation sitting (rescheduled)',
        originalDate: '2026-10-12',
        revisedDate: '2026-10-26',
        venueRaw: 'Illustrative Panchayat Hall (placeholder venue — verify official notice)',
        sourceUrl: 'https://www.tnswa.tn.gov.in/',
        publicationDate: '2026-10-05',
        lastVerifiedDate: '2026-12-20',
        verificationStatus: 'illustrative-demo',
        note: 'Postponed due to monsoon access advisory (illustrative). Original date preserved for auditability.',
      },
      {
        id: 'cons-vellar-2',
        eventType: 'deadline-extended',
        title: 'Draft objection deadline extension',
        originalDate: '2026-10-31',
        revisedDate: '2026-11-15',
        venueRaw: 'Written & portal submissions (illustrative)',
        sourceUrl: 'https://www.tnswa.tn.gov.in/',
        publicationDate: '2026-10-28',
        lastVerifiedDate: '2026-12-20',
        verificationStatus: 'illustrative-demo',
        note: '15-day extension recorded following revised survey sheet release (illustrative).',
      },
      {
        id: 'cons-vellar-3',
        eventType: 'corrigendum',
        title: 'Corrigendum comment window notice',
        originalDate: '2026-12-28',
        revisedDate: '2027-01-02',
        venueRaw: 'Written representation only (illustrative)',
        sourceUrl: 'https://www.tnswa.tn.gov.in/',
        publicationDate: '2026-12-18',
        lastVerifiedDate: '2026-12-26',
        verificationStatus: 'illustrative-demo',
        note: 'Window shifted forward by 5 days to account for delayed revised map upload (illustrative).',
      },
    ],
  },

  // ---------------------------------------------------------------------------
  // 5. Illustrative demo — Overlapping name ("Vellar Wetland") in different district,
  //    plus missing map file & stale verification date (>180 days)
  // ---------------------------------------------------------------------------
  {
    id: 'demo-tn-nagapattinam-vellar',
    name: 'Vellar Wetland',
    officialCode: 'DEMO-TN-NAG-002',
    jurisdiction: {
      state: 'Tamil Nadu',
      district: 'Nagapattinam',
      authority: 'Tamil Nadu State Wetlands Authority (TNSWA)',
      authorityPortalUrl: 'https://www.tnswa.tn.gov.in/',
    },
    provenanceType: RECORD_PROVENANCE_TYPES.ILLUSTRATIVE_DEMO,
    isIllustrativeDemo: true,
    sourceAvailability: 'unavailable',
    disclosureNote:
      'Distinct illustrative record sharing the name "Vellar Wetland" in another district to test disambiguation, missing maps, and stale verification flags.',
    activeVersionId: 'demo-vellar-nag-v1-draft',
    versions: [
      {
        versionId: 'demo-vellar-nag-v1-draft',
        stage: 'draft',
        label: 'Draft Notification — Missing Map Attachment (Illustrative)',
        noticeNumber: 'DEMO-DRAFT-2026-041',
        gazetteReference: 'Illustrative Gazette Entry N-41 (demo only)',
        publicationDate: '2026-05-01',
        effectiveDate: null,
        lastVerifiedDate: '2026-05-10',
        supersedesVersionId: null,
        isWithdrawn: false,
        withdrawalReason: null,
        sourceUrl: 'https://www.tnswa.tn.gov.in/',
        inventoryUrl: 'https://indianwetlands.in/',
        submissionChannel: {
          rawText:
            'Unavailable in archived copy. Verify directly with TNSWA whether a fresh consultation notice has been issued.',
          isPublished: false,
          mode: 'verify-with-authority',
        },
        submissionDeadline: {
          rawText: 'Deadline not published in retrieved excerpt.',
          deadlineDate: null,
          timezone: null,
          isExtended: false,
          previousDeadlineDate: null,
        },
        mapMetadata: {
          title: 'Referenced Annexure-II boundary map (missing attachment)',
          sheetId: 'DEMO-NAG-ANNX-II',
          scale: null,
          projection: null,
          format: 'Unknown',
          publicationDate: '2026-05-01',
          areaHectares: 64.0,
          zoneOfInfluence: null,
          fileStatus: 'missing',
          fileStatusReason:
            'Annexure-II map file is referenced in the draft text but could not be retrieved from the public source.',
          inconsistencyDetails: null,
        },
        boundarySchedule: {
          summary:
            'Distinct southern backwater parcel sharing the regional wetland name. Confirm district code DEMO-TN-NAG-002 before preparing notes.',
          surveyReferencesRaw: 'S.No. 44/A, S.No. 45/B',
          cardinalBoundaries: {
            north: 'Salt pan dyke along S.No. 44/A (illustrative)',
            south: 'Tidal creek outlet (illustrative)',
            east: 'Coastal shelterbelt line (illustrative)',
            west: 'District feeder road (illustrative)',
          },
          redactedSensitiveFields: true,
        },
        correctionNote: null,
      },
    ],
    consultations: [
      {
        id: 'cons-vellar-nag-1',
        eventType: 'consultation-closed',
        title: 'Initial public inspection window (unconfirmed)',
        originalDate: '2026-06-30',
        revisedDate: null,
        venueRaw: 'Source unavailable — verify with authority',
        sourceUrl: 'https://www.tnswa.tn.gov.in/',
        publicationDate: '2026-05-01',
        lastVerifiedDate: '2026-05-10',
        verificationStatus: 'illustrative-demo',
        note: 'Record last verified more than 180 days ago; flagged as stale.',
      },
    ],
  },

  // ---------------------------------------------------------------------------
  // 6. Illustrative demo — Withdrawn notice & unreadable scanned map flag
  // ---------------------------------------------------------------------------
  {
    id: 'demo-kl-alappuzha-kuttanad-pocket',
    name: 'Kuttanad Pocket Wetland (Sample)',
    officialCode: 'DEMO-KL-ALP-009',
    jurisdiction: {
      state: 'Kerala',
      district: 'Alappuzha',
      authority: 'State Wetland Authority Kerala (SWAK)',
      authorityPortalUrl: 'https://www.swak.kerala.gov.in/',
    },
    provenanceType: RECORD_PROVENANCE_TYPES.ILLUSTRATIVE_DEMO,
    isIllustrativeDemo: true,
    sourceAvailability: 'available',
    disclosureNote:
      'Illustrative record demonstrating withdrawn notice history and unreadable scanned map flags. Not an official notification.',
    activeVersionId: 'demo-kuttanad-v2-withdrawn',
    versions: [
      {
        versionId: 'demo-kuttanad-v1-draft',
        stage: 'draft',
        label: 'Superseded Draft Notice (Illustrative v1)',
        noticeNumber: 'DEMO-KL-DRAFT-2026-007',
        gazetteReference: 'Illustrative Gazette Entry K-07 (demo only)',
        publicationDate: '2026-07-10',
        effectiveDate: null,
        lastVerifiedDate: '2026-12-01',
        supersedesVersionId: null,
        isWithdrawn: false,
        withdrawalReason: null,
        sourceUrl: 'https://www.swak.kerala.gov.in/',
        inventoryUrl: 'https://indianwetlands.in/',
        submissionChannel: {
          rawText: 'Superseded — see withdrawal record DEMO-KL-WD-2026-019.',
          isPublished: true,
          mode: 'authority-portal',
        },
        submissionDeadline: {
          rawText: 'Closed by withdrawal notice on 2026-08-22 (illustrative)',
          deadlineDate: '2026-09-08',
          timezone: 'IST',
          isExtended: false,
          previousDeadlineDate: null,
        },
        mapMetadata: {
          title: 'Scanned draft village overlay (illegible scan)',
          sheetId: 'DEMO-KL-SCAN-07',
          scale: '1:10,000',
          projection: null,
          format: 'Scanned PDF (low DPI)',
          publicationDate: '2026-07-10',
          areaHectares: 88.4,
          zoneOfInfluence: '50 m indicative zone',
          fileStatus: 'unreadable',
          fileStatusReason:
            'Legend, north arrow, and survey plot labels are illegible in the scanned attachment.',
          inconsistencyDetails: null,
        },
        boundarySchedule: {
          summary: 'Original draft schedule retained strictly for historical audit trail.',
          surveyReferencesRaw: 'Re-Survey No. 211/1, Re-Survey No. 212 (partially illegible in scan)',
          cardinalBoundaries: {
            north: 'Canal bund (illegible plot suffix in scan)',
            south: 'Paddy embankment line',
            east: 'Drainage sluice gate',
            west: 'Village road margin',
          },
          redactedSensitiveFields: true,
        },
        correctionNote: null,
      },
      {
        versionId: 'demo-kuttanad-v2-withdrawn',
        stage: 'withdrawn',
        label: 'Withdrawal Notice (Illustrative v2)',
        noticeNumber: 'DEMO-KL-WD-2026-019',
        gazetteReference: 'Illustrative Gazette Entry K-19 (demo only)',
        publicationDate: '2026-08-22',
        effectiveDate: '2026-08-22',
        lastVerifiedDate: '2026-12-22',
        supersedesVersionId: 'demo-kuttanad-v1-draft',
        isWithdrawn: true,
        withdrawalReason:
          'Withdrawn pending re-survey and legible cadastral sheet publication (illustrative example).',
        sourceUrl: 'https://www.swak.kerala.gov.in/',
        inventoryUrl: 'https://indianwetlands.in/',
        submissionChannel: {
          rawText: 'No submissions accepted for withdrawn notice DEMO-KL-DRAFT-2026-007.',
          isPublished: true,
          mode: 'closed',
        },
        submissionDeadline: {
          rawText: 'Withdrawn — consultation closed on 2026-08-22 (illustrative)',
          deadlineDate: null,
          timezone: 'IST',
          isExtended: false,
          previousDeadlineDate: '2026-09-08',
        },
        mapMetadata: {
          title: 'No replacement map published yet',
          sheetId: null,
          scale: null,
          projection: null,
          format: 'None',
          publicationDate: null,
          areaHectares: null,
          zoneOfInfluence: null,
          fileStatus: 'missing',
          fileStatusReason:
            'Draft notice withdrawn; replacement boundary map has not been published yet.',
          inconsistencyDetails: null,
        },
        boundarySchedule: {
          summary:
            'Prior boundary schedule withdrawn pending fresh survey. Withdrawing a notice does not automatically negate other statutory protections.',
          surveyReferencesRaw: 'Withdrawn — await fresh notified schedule.',
          cardinalBoundaries: {
            north: 'Withdrawn',
            south: 'Withdrawn',
            east: 'Withdrawn',
            west: 'Withdrawn',
          },
          redactedSensitiveFields: true,
        },
        correctionNote:
          'Formally withdraws DEMO-KL-DRAFT-2026-007 while preserving its text and scan status in the public revision history.',
      },
    ],
    consultations: [
      {
        id: 'cons-kuttanad-1',
        eventType: 'notice-withdrawn',
        title: 'Draft notification formally withdrawn',
        originalDate: '2026-09-08',
        revisedDate: '2026-08-22',
        venueRaw: 'Official gazette withdrawal record (illustrative)',
        sourceUrl: 'https://www.swak.kerala.gov.in/',
        publicationDate: '2026-08-22',
        lastVerifiedDate: '2026-12-22',
        verificationStatus: 'illustrative-demo',
        note: 'Withdrawn due to illegible scan; monitor SWAK portal for any future fresh draft.',
      },
    ],
  },
];

// -----------------------------------------------------------------------------
// Editorial Guide — strictly separated from official source records above
// -----------------------------------------------------------------------------
export const EDITORIAL_GUIDE = {
  isOfficialSource: false,
  disclaimer:
    'Editorial explainer prepared in plain language to help residents read public wetland notices. It is not an official government rule, legal opinion, or boundary determination.',
  lastReviewedDate: '2026-12-27',
  sections: [
    {
      id: 'schedules',
      title: '1. Understanding Boundary Schedules',
      body: 'A wetland notification typically splits information into separate schedules: one describes the wetland area, village/district, and "zone of influence", while another lists prohibited and regulated activities. Always match the schedule number and notice number together before quoting any restriction.',
    },
    {
      id: 'survey-refs',
      title: '2. Reading Survey, Khasra, Gat, or Re-Survey Numbers',
      body: 'Survey references (written as S.No., R.S. No., Re-Survey No., Khasra, or Gat depending on the state) identify individual land parcels recorded by the Revenue Department. Sub-division suffixes such as 105/1 or 44/A mark split parcels. When a name appears in more than one district, confirm the village, taluka, and official record ID together.',
    },
    {
      id: 'map-scale',
      title: '3. Why Map Scale Matters',
      body: 'A smaller denominator means finer detail: a 1:4,000 cadastral sheet shows individual field edges far more clearly than a 1:50,000 indicative map. Never rely on a zoomed-in screenshot of a coarse indicative map to assert exact parcel-level encroachment or exclusion.',
    },
    {
      id: 'cardinal-boundaries',
      title: '4. Checking Cardinal Boundaries (N / S / E / W)',
      body: 'Schedules often pair maps with written North, South, East, and West descriptions referencing bunds, drainage channels, roads, or neighboring survey numbers. Compare the written boundary text against the sheet legend and north arrow — if they disagree, record the discrepancy as a factual question for the authority.',
    },
    {
      id: 'zone-of-influence',
      title: '5. Core Wetland vs. Zone of Influence',
      body: 'The notified wetland boundary covers the waterbody and contiguous marsh/inundation area, while the "zone of influence" refers to the surrounding catchment or buffer area where runoff, drainage, or land-use changes can affect the wetland. Check which restrictions apply to each zone.',
    },
  ],
  glossary: [
    {
      term: 'Brief Document',
      definition:
        'A technical dossier prepared for a State Wetland Authority before a draft notification, outlining hydrology, ecology, land use, and proposed boundaries.',
    },
    {
      term: 'Corrigendum',
      definition:
        'An official correction notice issued after a draft or final notification to fix clerical errors, revise a sheet, or adjust survey entries.',
    },
    {
      term: 'Zone of Influence',
      definition:
        'The land area draining into or ecologically linked with the wetland whose activities may alter its water flow or quality.',
    },
    {
      term: 'Supersedes',
      definition:
        'Replaces an earlier version of a notification while leaving the earlier version preserved in the historical archive for comparison.',
    },
  ],
};

// -----------------------------------------------------------------------------
// Interactive checklist template for preparing factual representations
// -----------------------------------------------------------------------------
export const OBJECTION_CHECKLIST_TEMPLATE = [
  {
    id: 'verify-notice-id',
    label: 'Confirm the exact notification stage, notice number, and wetland district/official code.',
    rationale: 'Prevents mixing up overlapping wetland names or commenting on a superseded draft.',
  },
  {
    id: 'check-map-scale',
    label: 'Note the map sheet ID, scale, publication date, and whether the file is readable.',
    rationale: 'A coarse indicative map or unreadable scan should be flagged directly as a factual concern.',
  },
  {
    id: 'match-survey-refs',
    label: 'Cross-check relevant survey / re-survey / plot numbers against the boundary schedule.',
    rationale: 'Specific parcel references make technical review easier than broad descriptions.',
  },
  {
    id: 'separate-facts',
    label: 'Separate observed facts (dates, water flow, drains, missing sheets) from legal claims.',
    rationale: 'Clear factual observations are easier for authorities to verify during consultation review.',
  },
  {
    id: 'screen-sensitive',
    label: 'Remove personal IDs, phone numbers, and exact sensitive nesting/roosting coordinates.',
    rationale: 'Protects privacy and avoids disclosing sensitive ecological locations in public files.',
  },
  {
    id: 'confirm-channel-deadline',
    label: 'Verify the exact published submission channel, addressee, and deadline date/time.',
    rationale: 'Submitting to an outdated address or after a closed deadline may invalidate consideration.',
  },
  {
    id: 'keep-receipt',
    label: 'Save your sent copy and postal/portal acknowledgement receipt privately.',
    rationale: 'Provides verifiable proof of timely submission if follow-up is needed.',
  },
];
