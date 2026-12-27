/**
 * Public Weights and Measures Verification Camp Schedule & Certificate Lookup Guide
 * Issue #6219
 *
 * Integrity & Provenance Rules:
 * - Only verified .gov.in URLs and statutory principles are labelled as verified.
 * - No rupee fee schedules, live camp dates, phone numbers, or officer names are fabricated.
 * - Illustrative workflow records (for demonstrating schedule amendment, superseding,
 *   cancellation, and staleness tracking) are explicitly tagged as
 *   `contentClass: 'educational-example'` and NEVER presented as live official camps.
 * - Personal, business-identity, and financial data are never collected or persisted.
 */

export const GUIDE_METADATA = Object.freeze({
  issueNumber: 6219,
  title: 'Public Weights and Measures Verification Camp Schedule and Certificate Lookup Guide',
  statute:
    'Legal Metrology Act, 2009; Legal Metrology (General) Rules, 2011; Legal Metrology (Packaged Commodities) Rules, 2011',
  jurisdiction: 'India (Central Framework + State/UT Legal Metrology Departments)',
  referenceDate: '2026-12-26',
  lastVerifiedDate: '2026-12-26',
  editorialReviewDate: '2026-12-26',
  staleAfterDays: 90,
  disclaimer:
    'Informational civic guide only. Civic Help Setu is not a Legal Metrology authority, does not conduct verification or stamping, does not confirm live camp availability, does not authenticate certificates, and does not submit complaints on your behalf.',
  privacyNotice:
    'This tool keeps all inputs in browser memory for your current session only. Do not enter personal names, phone numbers, emails, Aadhaar, PAN, GSTIN, bank account details, IFSC codes, OTPs, or payment credentials.',
});

export const OFFICIAL_SOURCES = Object.freeze([
  Object.freeze({
    id: 'doca-lm',
    name: 'Department of Consumer Affairs — Legal Metrology Division (GoI)',
    authority: 'Ministry of Consumer Affairs, Food and Public Distribution, Government of India',
    jurisdiction: 'IN',
    url: 'https://consumeraffairs.gov.in',
    scope:
      'National Legal Metrology Act, 2009, General Rules, 2011, Packaged Commodities Rules, 2011, notifications, and SOPs.',
    publicationDate: '2011-03-07',
    effectiveDate: '2011-04-01',
    lastVerifiedDate: '2026-12-26',
    editorialReviewDate: '2026-12-26',
    verificationStatus: 'verified',
    sourceType: 'statute-and-rules',
    availability: 'online',
  }),
  Object.freeze({
    id: 'emaap-portal',
    name: 'eMaap — National Legal Metrology Portal',
    authority: 'Department of Consumer Affairs, Government of India',
    jurisdiction: 'IN',
    url: 'https://emaap.gov.in',
    scope:
      'Unified central portal for model approval, importer registration, Packaged Commodities (LMPC) registration, nominated directors, and "Know Your Certificate/Licence Status" public lookup.',
    publicationDate: '2024-01-01',
    effectiveDate: '2024-01-01',
    lastVerifiedDate: '2026-12-26',
    editorialReviewDate: '2026-12-26',
    verificationStatus: 'verified',
    sourceType: 'official-lookup-portal',
    availability: 'online',
  }),
  Object.freeze({
    id: 'lm-doca',
    name: 'Legal Metrology e-Governance Portal (lm.doca.gov.in)',
    authority: 'Department of Consumer Affairs, Government of India',
    jurisdiction: 'IN',
    url: 'https://lm.doca.gov.in',
    scope:
      'Central documentation and e-governance gateway for Rule 27 registrations and verification services.',
    publicationDate: '2022-01-01',
    effectiveDate: '2022-01-01',
    lastVerifiedDate: '2026-12-26',
    editorialReviewDate: '2026-12-26',
    verificationStatus: 'verified',
    sourceType: 'department-portal',
    availability: 'online',
  }),
  Object.freeze({
    id: 'nch-1915',
    name: 'National Consumer Helpline (NCH — Helpline 1915)',
    authority: 'Department of Consumer Affairs, Government of India',
    jurisdiction: 'IN',
    url: 'https://consumerhelpline.gov.in',
    helpline: '1915',
    scope:
      'Central consumer grievance intake and referral channel for suspected short measure or packaged commodity declaration issues.',
    publicationDate: '2016-01-01',
    effectiveDate: '2016-01-01',
    lastVerifiedDate: '2026-12-26',
    editorialReviewDate: '2026-12-26',
    verificationStatus: 'verified',
    sourceType: 'grievance-portal',
    availability: 'online',
  }),
  Object.freeze({
    id: 'cpgrams',
    name: 'CPGRAMS (Centralized Public Grievance Redress and Monitoring System)',
    authority: 'DARPG, Government of India',
    jurisdiction: 'IN',
    url: 'https://pgportal.gov.in',
    scope: 'Administrative escalation portal when a formal grievance requires follow-up.',
    publicationDate: '2007-06-01',
    effectiveDate: '2007-06-01',
    lastVerifiedDate: '2026-12-26',
    editorialReviewDate: '2026-12-26',
    verificationStatus: 'verified',
    sourceType: 'grievance-portal',
    availability: 'online',
  }),
  Object.freeze({
    id: 'mh-vaidhmapan',
    name: 'Maharashtra Vaidhmapan (Verification & Stamping Portal)',
    authority: 'Controller of Legal Metrology, Government of Maharashtra',
    jurisdiction: 'MH',
    url: 'https://www.vaidhmapan.maharashtra.gov.in',
    scope:
      'Official Maharashtra portal for weights and measures verification/stamping applications and published state procedures.',
    publicationDate: '2020-01-01',
    effectiveDate: '2020-01-01',
    lastVerifiedDate: '2026-12-26',
    editorialReviewDate: '2026-12-26',
    verificationStatus: 'verified',
    sourceType: 'state-portal',
    availability: 'online',
  }),
  Object.freeze({
    id: 'mh-aaple-sarkar-grievance',
    name: 'Aaple Sarkar Grievance Redressal Portal (Maharashtra)',
    authority: 'Government of Maharashtra',
    jurisdiction: 'MH',
    url: 'https://grievances.maharashtra.gov.in',
    scope: 'Official state grievance redressal channel for Maharashtra residents.',
    publicationDate: '2015-01-01',
    effectiveDate: '2015-01-01',
    lastVerifiedDate: '2026-12-26',
    editorialReviewDate: '2026-12-26',
    verificationStatus: 'verified',
    sourceType: 'grievance-portal',
    availability: 'online',
  }),
  Object.freeze({
    id: 'dl-weights-measures',
    name: 'Delhi Department of Weights & Measures (GNCTD)',
    authority: 'Government of NCT of Delhi',
    jurisdiction: 'DL',
    url: 'https://weightnmeasures.delhi.gov.in',
    scope:
      'Official Delhi portal for licensing, notices, enforcement rules, and fee structure notices under Delhi Legal Metrology (Enforcement) Rules.',
    publicationDate: '2018-01-01',
    effectiveDate: '2018-01-01',
    lastVerifiedDate: '2026-12-26',
    editorialReviewDate: '2026-12-26',
    verificationStatus: 'verified',
    sourceType: 'state-portal',
    availability: 'online',
  }),
  Object.freeze({
    id: 'tn-labour-lm',
    name: 'Tamil Nadu Labour Department & Legal Metrology Services',
    authority: 'Labour Department, Government of Tamil Nadu',
    jurisdiction: 'TN',
    url: 'https://labour.tn.gov.in',
    scope:
      'Official Tamil Nadu portal integrating Legal Metrology licence, renewal, amendment, and stamping service workflows.',
    publicationDate: '2019-01-01',
    effectiveDate: '2019-01-01',
    lastVerifiedDate: '2026-12-26',
    editorialReviewDate: '2026-12-26',
    verificationStatus: 'verified',
    sourceType: 'state-portal',
    availability: 'online',
  }),
]);

export const STATE_JURISDICTIONS = Object.freeze([
  Object.freeze({
    stateCode: 'MH',
    stateName: 'Maharashtra',
    authorityName: 'Controller of Legal Metrology (Vaidhmapan), Government of Maharashtra',
    rulesReference: 'Legal Metrology Act, 2009 & Maharashtra Legal Metrology (Enforcement) Rules',
    officialPortalUrl: 'https://www.vaidhmapan.maharashtra.gov.in',
    officialPortalLabel: 'Vaidhmapan Maharashtra Portal',
    grievancePortalUrl: 'https://grievances.maharashtra.gov.in',
    grievancePortalLabel: 'Aaple Sarkar Grievance Portal',
    campIndexStatus: 'no-live-feed',
    campIndexNote:
      'Live district verification camp notices are not automatically synced here. Confirm current camp dates directly on Vaidhmapan or through the District Assistant Controller office.',
    certificateLookup: Object.freeze({
      hasPublicLookup: true,
      lookupScope: 'State verification/stamping portal & Central eMaap licence lookup',
      portalName: 'Vaidhmapan Maharashtra & National eMaap',
      portalUrl: 'https://www.vaidhmapan.maharashtra.gov.in',
      centralLookupUrl: 'https://emaap.gov.in',
      supportedTypes: Object.freeze([
        'state-stamping-portal-reference',
        'model-approval',
        'lmpc-registration',
        'importer-certificate',
      ]),
      note:
        'Check local stamping records via Maharashtra Vaidhmapan; check Model Approval, Importer, and LMPC registrations via Central eMaap "Know Your Certificate/Licence Status".',
    }),
    feeScheduleStatus: 'published-on-portal-not-indexed',
    feeScheduleNote:
      'Fee schedules are governed by the Maharashtra Legal Metrology (Enforcement) Rules as amended. Exact rupee amounts are not cached locally — confirm current fee slabs on Vaidhmapan before paying.',
    validityNote:
      'Re-verification intervals depend on instrument class under the Legal Metrology (General) Rules, 2011 and applicable State Enforcement Rules. Check the "next verification due" date printed on the issued Verification Certificate.',
    publicationDate: '2020-01-01',
    effectiveDate: '2020-01-01',
    lastVerifiedDate: '2026-12-26',
    editorialReviewDate: '2026-12-26',
    reviewerRole: 'Civic Help Setu Legal Metrology Content Maintainer',
    sourceIds: Object.freeze(['mh-vaidhmapan', 'mh-aaple-sarkar-grievance', 'doca-lm', 'emaap-portal']),
  }),
  Object.freeze({
    stateCode: 'DL',
    stateName: 'Delhi (NCT)',
    authorityName: 'Department of Weights & Measures, Government of NCT of Delhi',
    rulesReference: 'Legal Metrology Act, 2009 & Delhi Legal Metrology (Enforcement) Rules',
    officialPortalUrl: 'https://weightnmeasures.delhi.gov.in',
    officialPortalLabel: 'Delhi Weights & Measures Portal',
    grievancePortalUrl: 'https://consumerhelpline.gov.in',
    grievancePortalLabel: 'National Consumer Helpline (1915)',
    campIndexStatus: 'no-live-feed',
    campIndexNote:
      'Live camp circulars are not automatically synced. Confirm notices directly on the Delhi Weights & Measures portal.',
    certificateLookup: Object.freeze({
      hasPublicLookup: true,
      lookupScope: 'Central eMaap licence lookup; verify Delhi-specific certificate lookups on portal',
      portalName: 'Delhi Weights & Measures & National eMaap',
      portalUrl: 'https://weightnmeasures.delhi.gov.in',
      centralLookupUrl: 'https://emaap.gov.in',
      supportedTypes: Object.freeze([
        'model-approval',
        'lmpc-registration',
        'importer-certificate',
        'nominated-director',
      ]),
      note:
        'Use eMaap for Central registrations (Model Approval, Importer, LMPC, Nominated Director). Confirm whether district-level stamping lookup is published on weightnmeasures.delhi.gov.in.',
    }),
    feeScheduleStatus: 'published-on-portal-not-indexed',
    feeScheduleNote:
      'Delhi publishes fee notices and rules under the Delhi Legal Metrology (Enforcement) Rules on its official portal. Exact rupee slabs are intentionally not hardcoded here.',
    validityNote:
      'Confirm the next due date on the official verification certificate and check Delhi Enforcement Rules for instrument-specific cycles.',
    publicationDate: '2018-01-01',
    effectiveDate: '2018-01-01',
    lastVerifiedDate: '2026-12-26',
    editorialReviewDate: '2026-12-26',
    reviewerRole: 'Civic Help Setu Legal Metrology Content Maintainer',
    sourceIds: Object.freeze(['dl-weights-measures', 'doca-lm', 'emaap-portal', 'nch-1915']),
  }),
  Object.freeze({
    stateCode: 'TN',
    stateName: 'Tamil Nadu',
    authorityName: 'Controller of Legal Metrology (Labour Department), Government of Tamil Nadu',
    rulesReference: 'Legal Metrology Act, 2009 & Tamil Nadu Legal Metrology (Enforcement) Rules',
    officialPortalUrl: 'https://labour.tn.gov.in',
    officialPortalLabel: 'Tamil Nadu Labour Department Portal',
    grievancePortalUrl: 'https://consumerhelpline.gov.in',
    grievancePortalLabel: 'National Consumer Helpline (1915)',
    campIndexStatus: 'no-live-feed',
    campIndexNote:
      'District stamping camp circulars are not synced automatically. Confirm schedule notices through the Tamil Nadu Labour Department portal.',
    certificateLookup: Object.freeze({
      hasPublicLookup: true,
      lookupScope: 'Central eMaap licence lookup; state stamping via Tamil Nadu Labour portal',
      portalName: 'Tamil Nadu Labour Portal & National eMaap',
      portalUrl: 'https://labour.tn.gov.in',
      centralLookupUrl: 'https://emaap.gov.in',
      supportedTypes: Object.freeze([
        'model-approval',
        'lmpc-registration',
        'importer-certificate',
        'nominated-director',
      ]),
      note:
        'Check Central registrations on eMaap. For state stamping/repairer licences, sign in or review published service guidance on labour.tn.gov.in.',
    }),
    feeScheduleStatus: 'published-on-portal-not-indexed',
    feeScheduleNote:
      'Verify official verification/stamping fee schedules directly under Tamil Nadu Legal Metrology (Enforcement) Rules on labour.tn.gov.in.',
    validityNote:
      'Re-verification validity depends on instrument category and the due date stated on the official verification certificate.',
    publicationDate: '2019-01-01',
    effectiveDate: '2019-01-01',
    lastVerifiedDate: '2026-12-26',
    editorialReviewDate: '2026-12-26',
    reviewerRole: 'Civic Help Setu Legal Metrology Content Maintainer',
    sourceIds: Object.freeze(['tn-labour-lm', 'doca-lm', 'emaap-portal', 'nch-1915']),
  }),
  Object.freeze({
    stateCode: 'KA',
    stateName: 'Karnataka',
    authorityName: 'Department of Legal Metrology, Government of Karnataka',
    rulesReference: 'Legal Metrology Act, 2009 & Karnataka Legal Metrology (Enforcement) Rules',
    officialPortalUrl: 'https://consumeraffairs.gov.in',
    officialPortalLabel: 'DoCA Legal Metrology (State portal URL unverified locally)',
    grievancePortalUrl: 'https://consumerhelpline.gov.in',
    grievancePortalLabel: 'National Consumer Helpline (1915)',
    campIndexStatus: 'source-unavailable',
    campIndexNote:
      'A direct Karnataka Legal Metrology camp-schedule URL has not been verified in this local catalog. Use the Central DoCA portal or District Office directory to confirm official camp notices.',
    certificateLookup: Object.freeze({
      hasPublicLookup: false,
      lookupScope: 'No verified state public stamping lookup indexed locally (use eMaap for Central licences)',
      portalName: null,
      portalUrl: null,
      centralLookupUrl: 'https://emaap.gov.in',
      supportedTypes: Object.freeze([]),
      note:
        'A verified public state-level stamping certificate lookup URL is not indexed in this catalog. For Central Model Approval, Importer, or LMPC registrations only, use eMaap.',
    }),
    feeScheduleStatus: 'state-specific-unverified',
    feeScheduleNote:
      'State fee schedule URL is not verified locally. Confirm applicable rupee fees directly with the Karnataka Legal Metrology Department before payment.',
    validityNote:
      'Follow the next verification due date on the official certificate and confirm Karnataka Enforcement Rules for your instrument class.',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-26',
    editorialReviewDate: '2026-12-26',
    reviewerRole: 'Civic Help Setu Legal Metrology Content Maintainer',
    sourceIds: Object.freeze(['doca-lm', 'emaap-portal', 'nch-1915']),
  }),
  Object.freeze({
    stateCode: 'UP',
    stateName: 'Uttar Pradesh',
    authorityName: 'Office of the Controller of Legal Metrology (Weights & Measures), Uttar Pradesh',
    rulesReference: 'Legal Metrology Act, 2009 & Uttar Pradesh Legal Metrology (Enforcement) Rules',
    officialPortalUrl: 'https://consumeraffairs.gov.in',
    officialPortalLabel: 'DoCA Legal Metrology (State portal URL unverified locally)',
    grievancePortalUrl: 'https://consumerhelpline.gov.in',
    grievancePortalLabel: 'National Consumer Helpline (1915)',
    campIndexStatus: 'source-unavailable',
    campIndexNote:
      'A direct Uttar Pradesh district camp-schedule feed is not verified locally. Check with the District Legal Metrology Officer or state government directory.',
    certificateLookup: Object.freeze({
      hasPublicLookup: false,
      lookupScope: 'No verified state public stamping lookup indexed locally (use eMaap for Central licences)',
      portalName: null,
      portalUrl: null,
      centralLookupUrl: 'https://emaap.gov.in',
      supportedTypes: Object.freeze([]),
      note:
        'State stamping lookup URL is not verified in this local catalog. Only Central registrations (Model Approval, Importer, LMPC) can be looked up on eMaap.',
    }),
    feeScheduleStatus: 'state-specific-unverified',
    feeScheduleNote:
      'Exact state fee schedule not cached locally. Confirm published rates directly with the UP Legal Metrology Department.',
    validityNote:
      'Confirm instrument validity period from the issued verification certificate and applicable Enforcement Rules.',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-26',
    editorialReviewDate: '2026-12-26',
    reviewerRole: 'Civic Help Setu Legal Metrology Content Maintainer',
    sourceIds: Object.freeze(['doca-lm', 'emaap-portal', 'nch-1915']),
  }),
  Object.freeze({
    stateCode: 'WB',
    stateName: 'West Bengal',
    authorityName: 'Directorate of Legal Metrology, Consumer Affairs Dept., West Bengal',
    rulesReference: 'Legal Metrology Act, 2009 & West Bengal Legal Metrology (Enforcement) Rules',
    officialPortalUrl: 'https://consumeraffairs.gov.in',
    officialPortalLabel: 'DoCA Legal Metrology (State portal URL unverified locally)',
    grievancePortalUrl: 'https://consumerhelpline.gov.in',
    grievancePortalLabel: 'National Consumer Helpline (1915)',
    campIndexStatus: 'source-unavailable',
    campIndexNote:
      'No verified West Bengal district camp feed is connected. Confirm camp dates through the Directorate of Legal Metrology office directory.',
    certificateLookup: Object.freeze({
      hasPublicLookup: false,
      lookupScope: 'No verified state public stamping lookup indexed locally (use eMaap for Central licences)',
      portalName: null,
      portalUrl: null,
      centralLookupUrl: 'https://emaap.gov.in',
      supportedTypes: Object.freeze([]),
      note:
        'No verified public West Bengal stamping lookup URL is indexed locally. Use eMaap only for Central Model Approval, Importer, or LMPC certificates.',
    }),
    feeScheduleStatus: 'state-specific-unverified',
    feeScheduleNote:
      'Exact state fee schedule is not verified locally. Confirm official fees with the Directorate of Legal Metrology, West Bengal.',
    validityNote:
      'Follow the next verification due date on the official verification certificate.',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-26',
    editorialReviewDate: '2026-12-26',
    reviewerRole: 'Civic Help Setu Legal Metrology Content Maintainer',
    sourceIds: Object.freeze(['doca-lm', 'emaap-portal', 'nch-1915']),
  }),
  Object.freeze({
    stateCode: 'GJ',
    stateName: 'Gujarat',
    authorityName: 'Office of the Controller of Legal Metrology, Government of Gujarat',
    rulesReference: 'Legal Metrology Act, 2009 & Gujarat Legal Metrology (Enforcement) Rules',
    officialPortalUrl: 'https://consumeraffairs.gov.in',
    officialPortalLabel: 'DoCA Legal Metrology (State portal URL unverified locally)',
    grievancePortalUrl: 'https://consumerhelpline.gov.in',
    grievancePortalLabel: 'National Consumer Helpline (1915)',
    campIndexStatus: 'source-unavailable',
    campIndexNote:
      'No verified Gujarat camp feed is connected locally. Confirm current notices via the official Gujarat Consumer Affairs directory.',
    certificateLookup: Object.freeze({
      hasPublicLookup: false,
      lookupScope: 'No verified state public stamping lookup indexed locally (use eMaap for Central licences)',
      portalName: null,
      portalUrl: null,
      centralLookupUrl: 'https://emaap.gov.in',
      supportedTypes: Object.freeze([]),
      note:
        'State public stamping lookup URL is not indexed locally. Use eMaap only for Central registrations.',
    }),
    feeScheduleStatus: 'state-specific-unverified',
    feeScheduleNote:
      'Verify official verification/stamping fee amounts with the Gujarat Legal Metrology Controller office.',
    validityNote:
      'Check the next verification due date printed on the issued Verification Certificate.',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-26',
    editorialReviewDate: '2026-12-26',
    reviewerRole: 'Civic Help Setu Legal Metrology Content Maintainer',
    sourceIds: Object.freeze(['doca-lm', 'emaap-portal', 'nch-1915']),
  }),
  Object.freeze({
    stateCode: 'OTHER',
    stateName: 'Other State / Union Territory',
    authorityName: 'State / UT Controller of Legal Metrology (Weights & Measures Department)',
    rulesReference: 'Legal Metrology Act, 2009 & respective State/UT Enforcement Rules',
    officialPortalUrl: 'https://consumeraffairs.gov.in',
    officialPortalLabel: 'Department of Consumer Affairs (National)',
    grievancePortalUrl: 'https://consumerhelpline.gov.in',
    grievancePortalLabel: 'National Consumer Helpline (1915)',
    campIndexStatus: 'source-unavailable',
    campIndexNote:
      'State/UT camp schedules vary locally and are not indexed here. Contact the District Legal Metrology Officer via your State Government portal or Collectorate.',
    certificateLookup: Object.freeze({
      hasPublicLookup: false,
      lookupScope: 'Central eMaap only (state stamping lookup not indexed here)',
      portalName: null,
      portalUrl: null,
      centralLookupUrl: 'https://emaap.gov.in',
      supportedTypes: Object.freeze([]),
      note:
        'Only Central registrations (Model Approval, Importer, LMPC, Nominated Director) have a unified national public lookup at eMaap.',
    }),
    feeScheduleStatus: 'state-specific-unverified',
    feeScheduleNote:
      'Fee schedules are set by each State/UT under its Enforcement Rules. Do not rely on third-party fee lists; confirm directly with the department.',
    validityNote:
      'Re-verification intervals depend on the instrument class and applicable State/UT Enforcement Rules.',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-26',
    editorialReviewDate: '2026-12-26',
    reviewerRole: 'Civic Help Setu Legal Metrology Content Maintainer',
    sourceIds: Object.freeze(['doca-lm', 'emaap-portal', 'nch-1915', 'cpgrams']),
  }),
]);

export const INSTRUMENT_CLASSES = Object.freeze([
  Object.freeze({
    id: 'retail-electronic-scale',
    name: 'Electronic Retail Counter Scale (Non-Automatic Weighing Instrument)',
    examples: 'Grocery, vegetable, bakery, and retail shop digital table-top balances.',
    contentClass: 'verified-legal-requirement',
    verificationRequired: true,
    legalBasis: 'Legal Metrology Act, 2009 & Legal Metrology (General) Rules, 2011',
    typicalSetting: 'Retail shops, municipal markets, kirana stores, pharmacies.',
    keyRequirement:
      'Must be model-approved before manufacture/import, periodically verified and stamped by authorized Legal Metrology authorities (or recognized GATC where applicable), and display readings clearly to the buyer.',
    validityGuidance:
      'Follow the exact "next verification due" date on the Verification Certificate and your State Enforcement Rules.',
    feeStatus: 'state-specific-unverified',
    sourceUrl: 'https://consumeraffairs.gov.in',
    lastVerifiedDate: '2026-12-26',
    editorialReviewDate: '2026-12-26',
  }),
  Object.freeze({
    id: 'weights-and-beam-balance',
    name: 'Commercial Weights, Beam Balances & Hanging Scales',
    examples: 'Cast-iron / brass metric weights, mechanical counter/beam scales, spring/hanging scales.',
    contentClass: 'verified-legal-requirement',
    verificationRequired: true,
    legalBasis: 'Legal Metrology Act, 2009 & Legal Metrology (General) Rules, 2011',
    typicalSetting: 'Open markets, mobile vendors, hardware and grain stalls.',
    keyRequirement:
      'Only standard metric units (kg, g, mg) are permitted in trade. Weights and mechanical balances used in transactions must bear a valid verification stamp and seal.',
    validityGuidance:
      'Confirm the re-verification cycle with your State Legal Metrology Rules; exact period varies by weight/instrument type and state.',
    feeStatus: 'state-specific-unverified',
    sourceUrl: 'https://consumeraffairs.gov.in',
    lastVerifiedDate: '2026-12-26',
    editorialReviewDate: '2026-12-26',
  }),
  Object.freeze({
    id: 'platform-and-weighbridge',
    name: 'Floor Platform Scales & Public Weighbridges (Dharmakanta)',
    examples: 'Wholesale sack/crate platform scales and vehicle/lorry weighbridges.',
    contentClass: 'verified-legal-requirement',
    verificationRequired: true,
    legalBasis: 'Legal Metrology Act, 2009 & Legal Metrology (General) Rules, 2011',
    typicalSetting: 'Wholesale mandis, grain yards, transport hubs, roadside weighbridges.',
    keyRequirement:
      'Subject to mandatory periodic verification and stamping. Verification certificate and seal status should be publicly visible without obstructing the customer display.',
    validityGuidance:
      'Check the Verification Certificate posted at the weighbridge window for the next due date.',
    feeStatus: 'state-specific-unverified',
    sourceUrl: 'https://consumeraffairs.gov.in',
    lastVerifiedDate: '2026-12-26',
    editorialReviewDate: '2026-12-26',
  }),
  Object.freeze({
    id: 'capacity-and-dispensing',
    name: 'Capacity Measures, Fuel Dispensers & Flow Meters',
    examples: 'Metric conical/cylindrical liquid measures, petrol/diesel dispensing pumps, bulk meters.',
    contentClass: 'verified-legal-requirement',
    verificationRequired: true,
    legalBasis: 'Legal Metrology Act, 2009 & Legal Metrology (General) Rules, 2011',
    typicalSetting: 'Fuel stations, dairy/oil counters, industrial liquid measurement.',
    keyRequirement:
      'Volumetric and dispensing equipment used in commercial transactions must meet General Rules specifications and carry active verification seals/stamps.',
    validityGuidance:
      'Confirm next verification due date directly on the posted certificate or with the State Legal Metrology Officer.',
    feeStatus: 'state-specific-unverified',
    sourceUrl: 'https://consumeraffairs.gov.in',
    lastVerifiedDate: '2026-12-26',
    editorialReviewDate: '2026-12-26',
  }),
  Object.freeze({
    id: 'clinical-and-healthcare',
    name: 'Clinical Thermometers & Sphygmomanometers (BP Apparatus)',
    examples: 'Instruments covered under the Legal Metrology (General) Rules, 2011 healthcare specifications.',
    contentClass: 'verified-legal-requirement',
    verificationRequired: true,
    legalBasis: 'Legal Metrology (General) Rules, 2011',
    typicalSetting: 'Hospitals, clinics, diagnostic centres, pharmacies.',
    keyRequirement:
      'Must comply with technical standards under the General Rules, 2011 and required model approval / verification procedures.',
    validityGuidance:
      'Confirm periodic verification requirements under current DoCA notifications and State Enforcement Rules.',
    feeStatus: 'state-specific-unverified',
    sourceUrl: 'https://consumeraffairs.gov.in',
    lastVerifiedDate: '2026-12-26',
    editorialReviewDate: '2026-12-26',
  }),
  Object.freeze({
    id: 'example-domestic-kitchen-scale',
    name: 'Educational Example: Personal Kitchen Scale Not Used in Trade',
    examples: 'A household digital scale kept solely for personal home cooking.',
    contentClass: 'educational-example',
    verificationRequired: false,
    legalBasis:
      'Educational illustration only — verification obligations apply to weights/measures used in any transaction or protection, not purely private household use.',
    typicalSetting: 'Private home kitchen (no sale, purchase, or commercial service).',
    keyRequirement:
      'If a scale is NEVER used for buying, selling, pricing, or statutory protection, it is generally outside trade-stamping obligations. Using the same scale to sell goods brings it under Legal Metrology rules.',
    validityGuidance: 'Not applicable unless placed into commercial/trade use.',
    feeStatus: 'not-applicable-example',
    sourceUrl: 'https://consumeraffairs.gov.in',
    lastVerifiedDate: '2026-12-26',
    editorialReviewDate: '2026-12-26',
  }),
]);

/**
 * Illustrative camp schedule records demonstrating discovery, filtering,
 * amendment tracking, superseded notices, cancellation history, and staleness detection.
 *
 * IMPORTANT: Every record here has `contentClass: 'educational-example'` and
 * `isLiveOfficialRecord: false`. No fake official venues, dates, phone numbers,
 * or officer names are represented as real government camp announcements.
 */
export const CAMP_SCHEDULE_RECORDS = Object.freeze([
  Object.freeze({
    id: 'ex-mh-pune-01',
    title: '[Educational Example] Quarterly Market Scale Verification Camp — Retail Cluster',
    contentClass: 'educational-example',
    isLiveOfficialRecord: false,
    stateCode: 'MH',
    district: 'Pune (Example District Entry)',
    authority: 'Assistant Controller of Legal Metrology (Role Example)',
    venueNote: 'Illustrative market-yard hall — confirm actual venue on Vaidhmapan portal.',
    instrumentClassIds: Object.freeze(['retail-electronic-scale', 'weights-and-beam-balance']),
    campDate: '2027-01-18',
    windowLabel: 'Illustrative single-day slot (confirm timing officially)',
    status: 'scheduled',
    revision: 1,
    publicationDate: '2026-12-10',
    effectiveDate: '2027-01-18',
    lastVerifiedDate: '2026-12-20',
    editorialReviewDate: '2026-12-20',
    officialSourceUrl: 'https://www.vaidhmapan.maharashtra.gov.in',
    officialSourceLabel: 'Vaidhmapan Maharashtra Portal (verify live notices)',
    supersededById: null,
    changeHistory: Object.freeze([
      Object.freeze({
        revision: 1,
        eventType: 'published',
        date: '2026-12-10',
        summary: 'Illustrative example entry created to demonstrate standard scheduled camp display.',
        sourceLabel: 'Educational schema example (not a live notice)',
        sourceUrl: 'https://www.vaidhmapan.maharashtra.gov.in',
      }),
    ]),
  }),
  Object.freeze({
    id: 'ex-mh-nashik-01',
    title: '[Educational Example] Amended Camp Entry — Date Shifted After Notice Revision',
    contentClass: 'educational-example',
    isLiveOfficialRecord: false,
    stateCode: 'MH',
    district: 'Nashik (Example District Entry)',
    authority: 'Assistant Controller of Legal Metrology (Role Example)',
    venueNote: 'Illustrative APMC community shed — confirm real notice on Vaidhmapan.',
    instrumentClassIds: Object.freeze(['platform-and-weighbridge', 'weights-and-beam-balance']),
    campDate: '2027-01-25',
    windowLabel: 'Amended example date (originally shown as 2027-01-11)',
    status: 'amended',
    revision: 2,
    publicationDate: '2026-12-01',
    effectiveDate: '2027-01-25',
    lastVerifiedDate: '2026-12-22',
    editorialReviewDate: '2026-12-22',
    officialSourceUrl: 'https://www.vaidhmapan.maharashtra.gov.in',
    officialSourceLabel: 'Vaidhmapan Maharashtra Portal (verify live notices)',
    supersededById: null,
    changeHistory: Object.freeze([
      Object.freeze({
        revision: 1,
        eventType: 'published',
        date: '2026-12-01',
        summary: 'Initial illustrative date listed as 2027-01-11.',
        sourceLabel: 'Educational example rev 1',
        sourceUrl: 'https://www.vaidhmapan.maharashtra.gov.in',
      }),
      Object.freeze({
        revision: 2,
        eventType: 'amended',
        date: '2026-12-22',
        summary: 'Date amended from 2027-01-11 to 2027-01-25 to demonstrate amendment history tracking.',
        previousValue: '2027-01-11',
        newValue: '2027-01-25',
        sourceLabel: 'Educational example rev 2',
        sourceUrl: 'https://www.vaidhmapan.maharashtra.gov.in',
      }),
    ]),
  }),
  Object.freeze({
    id: 'ex-dl-central-01',
    title: '[Educational Example] Superseded Notice — Replaced by Revised Schedule',
    contentClass: 'educational-example',
    isLiveOfficialRecord: false,
    stateCode: 'DL',
    district: 'Central Delhi (Example Entry)',
    authority: 'Department of Weights & Measures, GNCTD (Role Example)',
    venueNote: 'Superseded illustrative entry — see replacement record ex-dl-central-02.',
    instrumentClassIds: Object.freeze(['retail-electronic-scale']),
    campDate: '2027-01-08',
    windowLabel: 'Superseded illustrative entry',
    status: 'superseded',
    revision: 2,
    publicationDate: '2026-11-28',
    effectiveDate: '2027-01-08',
    lastVerifiedDate: '2026-12-18',
    editorialReviewDate: '2026-12-18',
    officialSourceUrl: 'https://weightnmeasures.delhi.gov.in',
    officialSourceLabel: 'Delhi Weights & Measures Portal (verify live notices)',
    supersededById: 'ex-dl-central-02',
    changeHistory: Object.freeze([
      Object.freeze({
        revision: 1,
        eventType: 'published',
        date: '2026-11-28',
        summary: 'Initial illustrative camp notice published.',
        sourceLabel: 'Educational example rev 1',
        sourceUrl: 'https://weightnmeasures.delhi.gov.in',
      }),
      Object.freeze({
        revision: 2,
        eventType: 'superseded',
        date: '2026-12-18',
        summary: 'Marked superseded by illustrative notice ex-dl-central-02 to show conflict-safe history.',
        sourceLabel: 'Educational example rev 2',
        sourceUrl: 'https://weightnmeasures.delhi.gov.in',
      }),
    ]),
  }),
  Object.freeze({
    id: 'ex-dl-central-02',
    title: '[Educational Example] Revised Notice — Electronic & Capacity Measure Camp',
    contentClass: 'educational-example',
    isLiveOfficialRecord: false,
    stateCode: 'DL',
    district: 'Central Delhi (Example Entry)',
    authority: 'Department of Weights & Measures, GNCTD (Role Example)',
    venueNote: 'Illustrative zonal office counter — confirm live details on official Delhi portal.',
    instrumentClassIds: Object.freeze(['retail-electronic-scale', 'capacity-and-dispensing']),
    campDate: '2027-01-22',
    windowLabel: 'Replacement illustrative entry',
    status: 'scheduled',
    revision: 1,
    publicationDate: '2026-12-18',
    effectiveDate: '2027-01-22',
    lastVerifiedDate: '2026-12-23',
    editorialReviewDate: '2026-12-23',
    officialSourceUrl: 'https://weightnmeasures.delhi.gov.in',
    officialSourceLabel: 'Delhi Weights & Measures Portal (verify live notices)',
    supersededById: null,
    changeHistory: Object.freeze([
      Object.freeze({
        revision: 1,
        eventType: 'published',
        date: '2026-12-18',
        summary: 'Replacement illustrative entry superseding ex-dl-central-01.',
        sourceLabel: 'Educational example rev 1',
        sourceUrl: 'https://weightnmeasures.delhi.gov.in',
      }),
    ]),
  }),
  Object.freeze({
    id: 'ex-tn-madurai-01',
    title: '[Educational Example] Cancelled Camp Entry — Postponement Workflow Demo',
    contentClass: 'educational-example',
    isLiveOfficialRecord: false,
    stateCode: 'TN',
    district: 'Madurai (Example District Entry)',
    authority: 'Labour Department — Legal Metrology Wing (Role Example)',
    venueNote: 'Cancelled illustrative example — do not travel based on this entry.',
    instrumentClassIds: Object.freeze(['weights-and-beam-balance', 'retail-electronic-scale']),
    campDate: '2027-01-12',
    windowLabel: 'Cancelled illustrative camp',
    status: 'cancelled',
    revision: 2,
    publicationDate: '2026-12-02',
    effectiveDate: '2027-01-12',
    lastVerifiedDate: '2026-12-24',
    editorialReviewDate: '2026-12-24',
    officialSourceUrl: 'https://labour.tn.gov.in',
    officialSourceLabel: 'Tamil Nadu Labour Portal (verify live notices)',
    supersededById: null,
    changeHistory: Object.freeze([
      Object.freeze({
        revision: 1,
        eventType: 'published',
        date: '2026-12-02',
        summary: 'Illustrative camp entry initially marked scheduled.',
        sourceLabel: 'Educational example rev 1',
        sourceUrl: 'https://labour.tn.gov.in',
      }),
      Object.freeze({
        revision: 2,
        eventType: 'cancelled',
        date: '2026-12-24',
        summary:
          'Marked cancelled in this example dataset to show how cancelled camps remain visible with cancellation history rather than disappearing silently.',
        sourceLabel: 'Educational example rev 2',
        sourceUrl: 'https://labour.tn.gov.in',
      }),
    ]),
  }),
  Object.freeze({
    id: 'ex-ka-stale-01',
    title: '[Educational Example] Stale Record — Past Review Window (>90 Days)',
    contentClass: 'educational-example',
    isLiveOfficialRecord: false,
    stateCode: 'KA',
    district: 'Bengaluru Urban (Example Entry)',
    authority: 'Department of Legal Metrology, Karnataka (Role Example)',
    venueNote: 'Intentionally stale example showing how outdated records are flagged visibly.',
    instrumentClassIds: Object.freeze(['platform-and-weighbridge', 'clinical-and-healthcare']),
    campDate: '2026-09-10',
    windowLabel: 'Outdated illustrative entry (stale)',
    status: 'scheduled',
    revision: 1,
    publicationDate: '2026-08-15',
    effectiveDate: '2026-09-10',
    lastVerifiedDate: '2026-08-20',
    editorialReviewDate: '2026-08-20',
    officialSourceUrl: 'https://consumeraffairs.gov.in',
    officialSourceLabel: 'DoCA National Portal (state feed unavailable locally)',
    supersededById: null,
    changeHistory: Object.freeze([
      Object.freeze({
        revision: 1,
        eventType: 'published',
        date: '2026-08-15',
        summary: 'Older illustrative entry kept to demonstrate automatic stale-data warning.',
        sourceLabel: 'Educational example rev 1',
        sourceUrl: 'https://consumeraffairs.gov.in',
      }),
    ]),
  }),
]);

export const PREPARATION_CHECKLIST_ITEMS = Object.freeze([
  Object.freeze({
    id: 'chk-clean-level',
    label: 'Clean the pan, platform, and indicator display; remove dust, grease, and loose debris.',
    detail: 'Do not open sealed housings or break any existing Legal Metrology seal.',
    instrumentClassIds: Object.freeze([
      'retail-electronic-scale',
      'weights-and-beam-balance',
      'platform-and-weighbridge',
    ]),
    category: 'Instrument Readiness',
    contentClass: 'educational-example',
  }),
  Object.freeze({
    id: 'chk-zero-check',
    label: 'Confirm the unloaded instrument rests level and displays zero (0 / 0.00) or balances evenly.',
    detail: 'If it drifts or fails to return to zero, have it serviced only by a licensed repairer before verification.',
    instrumentClassIds: Object.freeze([
      'retail-electronic-scale',
      'weights-and-beam-balance',
      'platform-and-weighbridge',
    ]),
    category: 'Instrument Readiness',
    contentClass: 'educational-example',
  }),
  Object.freeze({
    id: 'chk-power-adapter',
    label: 'Carry the working power adapter / charged battery so inspectors can power on electronic units.',
    detail: 'Check that the customer-facing rear display lights up clearly.',
    instrumentClassIds: Object.freeze(['retail-electronic-scale', 'platform-and-weighbridge']),
    category: 'Instrument Readiness',
    contentClass: 'educational-example',
  }),
  Object.freeze({
    id: 'chk-prev-cert',
    label: 'Bring the previous Verification Certificate (if renewing) and any official fee payment receipt.',
    detail: 'Keep a photocopy or clean PDF for your own records; do not post personal documents publicly.',
    instrumentClassIds: Object.freeze([
      'retail-electronic-scale',
      'weights-and-beam-balance',
      'platform-and-weighbridge',
      'capacity-and-dispensing',
      'clinical-and-healthcare',
    ]),
    category: 'Documents & Receipts',
    contentClass: 'verified-legal-requirement',
  }),
  Object.freeze({
    id: 'chk-model-serial',
    label: 'Note the instrument make, model, serial number, capacity, and readability class on paper.',
    detail: 'These details appear on the name plate and help match your certificate accurately.',
    instrumentClassIds: Object.freeze([
      'retail-electronic-scale',
      'platform-and-weighbridge',
      'capacity-and-dispensing',
      'clinical-and-healthcare',
    ]),
    category: 'Documents & Receipts',
    contentClass: 'verified-legal-requirement',
  }),
  Object.freeze({
    id: 'chk-set-of-weights',
    label: 'Group all physical weights (kg/g sets) and measure pots together with readable denomination marks.',
    detail: 'Do not file, paint over, or weld weights prior to inspection.',
    instrumentClassIds: Object.freeze(['weights-and-beam-balance', 'capacity-and-dispensing']),
    category: 'Instrument Readiness',
    contentClass: 'verified-legal-requirement',
  }),
  Object.freeze({
    id: 'chk-repair-bill',
    label: 'If recently repaired, carry the licensed repairer’s service voucher or release note.',
    detail: 'Unlicensed repair work can invalidate stamping compliance.',
    instrumentClassIds: Object.freeze([
      'retail-electronic-scale',
      'platform-and-weighbridge',
      'capacity-and-dispensing',
    ]),
    category: 'Documents & Receipts',
    contentClass: 'educational-example',
  }),
  Object.freeze({
    id: 'chk-official-receipt',
    label: 'Collect an official government receipt / challan and check the next verification due date before leaving.',
    detail: 'Confirm the serial number and capacity on the certificate match your instrument.',
    instrumentClassIds: Object.freeze([
      'retail-electronic-scale',
      'weights-and-beam-balance',
      'platform-and-weighbridge',
      'capacity-and-dispensing',
      'clinical-and-healthcare',
    ]),
    category: 'After Verification',
    contentClass: 'verified-legal-requirement',
  }),
]);

export const AUTHORIZED_OFFICER_CHECKS = Object.freeze([
  Object.freeze({
    id: 'auth-id-card',
    title: 'Check official department identity card & designation',
    contentClass: 'verified-legal-requirement',
    guidance:
      'Authorized Legal Metrology Officers (Inspector / Assistant Controller / Controller) carry official State/UT government identity credentials issued by the Legal Metrology Department.',
    redFlag: 'Anyone refusing to state their official office/jurisdiction or claiming authority via private chat apps only.',
  }),
  Object.freeze({
    id: 'auth-official-receipt',
    title: 'Pay only against an official government challan or portal receipt',
    contentClass: 'verified-legal-requirement',
    guidance:
      'Verification fees are paid through the official State Legal Metrology portal, treasury challan, or authorized camp counter that issues a numbered government receipt.',
    redFlag: 'Requests for UPI transfers to personal mobile numbers, cash with no receipt, or urgent late-fee threats over the phone.',
  }),
  Object.freeze({
    id: 'auth-stamp-certificate',
    title: 'Confirm official stamp/seal and numbered Verification Certificate',
    contentClass: 'verified-legal-requirement',
    guidance:
      'After verification, an official Verification Certificate is issued showing verification date, next due date, and officer seal/stamp on the instrument.',
    redFlag: 'Blank pre-signed slips, unsealed stickers without certificate references, or third-party QR codes not hosted on a .gov.in domain.',
  }),
  Object.freeze({
    id: 'auth-repairer-role',
    title: 'Distinguish licensed repairers from government verification officers',
    contentClass: 'verified-legal-requirement',
    guidance:
      'A licensed repairer may adjust or service an instrument, but legal verification and stamping must be performed by an authorized Legal Metrology Officer (or notified GATC within scope).',
    redFlag: 'A private vendor or repairer promising "government stamping" without an authorized officer certificate or GATC record.',
  }),
]);

export const PACKAGED_COMMODITY_DECLARATIONS = Object.freeze([
  Object.freeze({
    id: 'pkg-name-address',
    label: 'Name and complete address of manufacturer, packer, or importer',
    ruleReference: 'Legal Metrology (Packaged Commodities) Rules, 2011',
  }),
  Object.freeze({
    id: 'pkg-origin',
    label: 'Country of origin (mandatory for imported pre-packaged goods)',
    ruleReference: 'Legal Metrology (Packaged Commodities) Rules, 2011',
  }),
  Object.freeze({
    id: 'pkg-generic-name',
    label: 'Common or generic name of the commodity',
    ruleReference: 'Legal Metrology (Packaged Commodities) Rules, 2011',
  }),
  Object.freeze({
    id: 'pkg-net-qty',
    label: 'Net quantity in standard metric units (weight, volume, or count)',
    ruleReference: 'Legal Metrology (Packaged Commodities) Rules, 2011',
  }),
  Object.freeze({
    id: 'pkg-date',
    label: 'Month and year of manufacture, packing, or import',
    ruleReference: 'Legal Metrology (Packaged Commodities) Rules, 2011',
  }),
  Object.freeze({
    id: 'pkg-mrp',
    label: 'Maximum Retail Price (MRP), inclusive of all taxes',
    ruleReference: 'Legal Metrology (Packaged Commodities) Rules, 2011',
  }),
  Object.freeze({
    id: 'pkg-consumer-care',
    label: 'Consumer care email/phone number for grievance redressal',
    ruleReference: 'Legal Metrology (Packaged Commodities) Rules, 2011',
  }),
]);

export const EMAAP_LOOKUP_CATEGORIES = Object.freeze([
  Object.freeze({
    id: 'model-approval',
    label: 'Model Approval Certificate',
    examplePattern: 'IND/09/YY/NNN (illustrative format only)',
    officialPortal: 'https://emaap.gov.in',
  }),
  Object.freeze({
    id: 'lmpc-registration',
    label: 'Packaged Commodities Registration (LMPC / Rule 27)',
    examplePattern: 'LMPC reference on certificate (illustrative)',
    officialPortal: 'https://emaap.gov.in',
  }),
  Object.freeze({
    id: 'importer-certificate',
    label: 'Certificate of Importer',
    examplePattern: 'Importer registration number from official order',
    officialPortal: 'https://emaap.gov.in',
  }),
  Object.freeze({
    id: 'nominated-director',
    label: 'Nominated Director Filing',
    examplePattern: 'Acknowledgement reference from official portal',
    officialPortal: 'https://emaap.gov.in',
  }),
]);

/**
 * Simulated async source retrieval supporting loading, success, error,
 * stale-snapshot, and unavailable-source scenarios for resilient UX & testing.
 */
export async function fetchMetrologyGuideData({
  simulateError = false,
  simulateUnavailable = false,
  simulateStale = false,
  delayMs = 0,
} = {}) {
  if (delayMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  if (simulateError) {
    throw new Error('Could not load the Legal Metrology source registry. Retry or use the official portals directly.');
  }
  if (simulateUnavailable) {
    return {
      status: 'unavailable',
      sources: OFFICIAL_SOURCES,
      states: STATE_JURISDICTIONS,
      camps: [],
      referenceDate: GUIDE_METADATA.referenceDate,
      message:
        'Live verification camp schedule source is currently unavailable. Use the linked official State Legal Metrology portals below to check published notices.',
    };
  }
  const referenceDate = simulateStale ? '2027-04-20' : GUIDE_METADATA.referenceDate;
  return {
    status: 'ready',
    sources: OFFICIAL_SOURCES,
    states: STATE_JURISDICTIONS,
    camps: CAMP_SCHEDULE_RECORDS,
    referenceDate,
    message: null,
  };
}
