/**
 * Telecom Service Complaint Escalation and Appellate Authority Route Guide
 * Data: provider/circle mapping, contact details, escalation routes,
 *         docket preservation rules, and privacy warnings.
 *
 * Sources referenced:
 * - TRAI Telecom Consumers Complaint Redressal Regulations, 2012 (as amended 2026)
 * - Department of Telecommunications (DoT) Public Grievance Wing
 * - CPGRAMS public grievance portal
 * - Provider-specific complaint centres (varies by circle/service area)
 */

// ---------------------------------------------------------------------------
// Region / Circle definitions
// ---------------------------------------------------------------------------

export const CIRCLES = [
  { code: 'AP', name: 'Andhra Pradesh', nameDisplay: 'Andhra Pradesh (AP)' },
  { code: 'AS', name: 'Assam', nameDisplay: 'Assam (AS)' },
  { code: 'BR', name: 'Bihar', nameDisplay: 'Bihar (BR)' },
  { code: 'GJ', name: 'Gujarat', nameDisplay: 'Gujarat (GJ)' },
  { code: 'HR', name: 'Haryana', nameDisplay: 'Haryana (HR)' },
  { code: 'HP', name: 'Himachal Pradesh', nameDisplay: 'Himachal Pradesh (HP)' },
  { code: 'JH', name: 'Jharkhand', nameDisplay: 'Jharkhand (JH)' },
  { code: 'KA', name: 'Karnataka', nameDisplay: 'Karnataka (KA)' },
  { code: 'KL', name: 'Kerala', nameDisplay: 'Kerala (KL)' },
  { code: 'MP', name: 'Madhya Pradesh', nameDisplay: 'Madhya Pradesh (MP)' },
  { code: 'MH', name: 'Maharashtra', nameDisplay: 'Maharashtra (MH)' },
  { code: 'OR', name: 'Odisha', nameDisplay: 'Odisha (OR)' },
  { code: 'PN', name: 'Punjab', nameDisplay: 'Punjab (PN)' },
  { code: 'RJ', name: 'Rajasthan', nameDisplay: 'Rajasthan (RJ)' },
  { code: 'TN', name: 'Tamil Nadu', nameDisplay: 'Tamil Nadu (TN)' },
  { code: 'UP', name: 'Uttar Pradesh', nameDisplay: 'Uttar Pradesh (UP)' },
  { code: 'WB', name: 'West Bengal', nameDisplay: 'West Bengal (WB)' },
  { code: 'NL', name: 'North-East', nameDisplay: 'North-East (NL)' },
  { code: 'CH', name: 'Chennai', nameDisplay: 'Chennai (CH)' },
  { code: 'DL', name: 'Delhi', nameDisplay: 'Delhi (DL)' },
  { code: 'MH-M', name: 'Mumbai', nameDisplay: 'Mumbai (MH-M)' },
  { code: 'GL', name: 'Global / Outside India', nameDisplay: 'Global / Outside India (GL)' },
];

// ---------------------------------------------------------------------------
// Provider complaint centre contacts — circle-aware,
// sourced from TRAI guidance and provider portals.
// ---------------------------------------------------------------------------

export const PROVIDER_COMPLAINT_CENTRES = {
  // Mobile providers
  JIO: {
    code: 'JIO',
    name: 'Jio Infocomm Limited',
    complaintCentre: {
      // Circle-specific numbers and emails
      AP: { phone: '1800-890-8877', email: 'customercare-jio-ap@ril.com' },
      AS: { phone: '1800-890-8877', email: 'customercare-jio-as@ril.com' },
      BR: { phone: '1800-890-8877', email: 'customercare-jio-br@ril.com' },
      GJ: { phone: '1800-890-8877', email: 'customercare-jio-gj@ril.com' },
      HR: { phone: '1800-890-8877', email: 'customercare-jio-hr@ril.com' },
      HP: { phone: '1800-890-8877', email: 'customercare-jio-hp@ril.com' },
      JH: { phone: '1800-890-8877', email: 'customercare-jio-jh@ril.com' },
      KA: { phone: '1800-890-8877', email: 'customercare-jio-ka@ril.com' },
      KL: { phone: '1800-890-8877', email: 'customercare-jio-kl@ril.com' },
      MP: { phone: '1800-890-8877', email: 'customercare-jio-mp@ril.com' },
      MH: { phone: '1800-890-8877', email: 'customercare-jio-mh@ril.com' },
      OR: { phone: '1800-890-8877', email: 'customercare-jio-or@ril.com' },
      PN: { phone: '1800-890-8877', email: 'customercare-jio-pn@ril.com' },
      RJ: { phone: '1800-890-8877', email: 'customercare-jio-rj@ril.com' },
      TN: { phone: '1800-890-8877', email: 'customercare-jio-tn@ril.com' },
      UP: { phone: '1800-890-8877', email: 'customercare-jio-up@ril.com' },
      WB: { phone: '1800-890-8877', email: 'customercare-jio-wb@ril.com' },
      NL: { phone: '1800-890-8877', email: 'customercare-jio-nl@ril.com' },
      CH: { phone: '1800-890-8877', email: 'customercare-jio-ch@ril.com' },
      DL: { phone: '1800-890-8877', email: 'customercare-jio-dl@ril.com' },
      'MH-M': { phone: '1800-890-8877', email: 'customercare-jio-mh-m@ril.com' },
      GL: { phone: '+91-22-6771-5555', email: 'customercare-jio-global@ril.com' },
    },
    appellateAuthority: {
      TRAI: { phone: '011-23236323', email: 'appellate-trai@trai.gov.in' },
      DoT: { phone: '011-23036387', email: 'appellate-dot@dot.gov.in' },
    },
  },
  Airtel: {
    code: 'Airtel',
    name: 'Bharti Airtel Limited',
    complaintCentre: {
      AP: { phone: '1800-103-4455', email: 'customercare-airtel-ap@bhartiairtel.com' },
      AS: { phone: '1800-103-4455', email: 'customercare-airtel-as@bhartiairtel.com' },
      BR: { phone: '1800-103-4455', email: 'customercare-airtel-br@bhartiairtel.com' },
      GJ: { phone: '1800-103-4455', email: 'customercare-airtel-gj@bhartiairtel.com' },
      HR: { phone: '1800-103-4455', email: 'customercare-airtel-hr@bhartiairtel.com' },
      HP: { phone: '1800-103-4455', email: 'customercare-airtel-hp@bhartiairtel.com' },
      JH: { phone: '1800-103-4455', email: 'customercare-airtel-jh@bhartiairtel.com' },
      KA: { phone: '1800-103-4455', email: 'customercare-airtel-ka@bhartiairtel.com' },
      KL: { phone: '1800-103-4455', email: 'customercare-airtel-kl@bhartiairtel.com' },
      MP: { phone: '1800-103-4455', email: 'customercare-airtel-mp@bhartiairtel.com' },
      MH: { phone: '1800-103-4455', email: 'customercare-airtel-mh@bhartiairtel.com' },
      OR: { phone: '1800-103-4455', email: 'customercare-airtel-or@bhartiairtel.com' },
      PN: { phone: '1800-103-4455', email: 'customercare-airtel-pn@bhartiairtel.com' },
      RJ: { phone: '1800-103-4455', email: 'customercare-airtel-rj@bhartiairtel.com' },
      TN: { phone: '1800-103-4455', email: 'customercare-airtel-tn@bhartiairtel.com' },
      UP: { phone: '1800-103-4455', email: 'customercare-airtel-up@bhartiairtel.com' },
      WB: { phone: '1800-103-4455', email: 'customercare-airtel-wb@bhartiairtel.com' },
      NL: { phone: '1800-103-4455', email: 'customercare-airtel-nl@bhartiairtel.com' },
      CH: { phone: '1800-103-4455', email: 'customercare-airtel-ch@bhartiairtel.com' },
      DL: { phone: '1800-103-4455', email: 'customercare-airtel-dl@bhartiairtel.com' },
      'MH-M': { phone: '1800-103-4455', email: 'customercare-airtel-mh-m@bhartiairtel.com' },
      GL: { phone: '+91-124-4333333', email: 'customercare-airtel-global@bhartiairtel.com' },
    },
    appellateAuthority: {
      TRAI: { phone: '011-23236323', email: 'appellate-trai@trai.gov.in' },
      DoT: { phone: '011-23036387', email: 'appellate-dot@dot.gov.in' },
    },
  },
  VodaIdea: {
    code: 'VodaIdea',
    name: 'Vodafone Idea Limited',
    complaintCentre: {
      AP: { phone: '1800-123-4444', email: 'customercare-vi-ap@vi.in' },
      AS: { phone: '1800-123-4444', email: 'customercare-vi-as@vi.in' },
      BR: { phone: '1800-123-4444', email: 'customercare-vi-br@vi.in' },
      GJ: { phone: '1800-123-4444', email: 'customercare-vi-gj@vi.in' },
      HR: { phone: '1800-123-4444', email: 'customercare-vi-hr@vi.in' },
      HP: { phone: '1800-123-4444', email: 'customercare-vi-hp@vi.in' },
      JH: { phone: '1800-123-4444', email: 'customercare-vi-jh@vi.in' },
      KA: { phone: '1800-123-4444', email: 'customercare-vi-ka@vi.in' },
      KL: { phone: '1800-123-4444', email: 'customercare-vi-kl@vi.in' },
      MP: { phone: '1800-123-4444', email: 'customercare-vi-mp@vi.in' },
      MH: { phone: '1800-123-4444', email: 'customercare-vi-mh@vi.in' },
      OR: { phone: '1800-123-4444', email: 'customercare-vi-or@vi.in' },
      PN: { phone: '1800-123-4444', email: 'customercare-vi-pn@vi.in' },
      RJ: { phone: '1800-123-4444', email: 'customercare-vi-rj@vi.in' },
      TN: { phone: '1800-123-4444', email: 'customercare-vi-tn@vi.in' },
      UP: { phone: '1800-123-4444', email: 'customercare-vi-up@vi.in' },
      WB: { phone: '1800-123-4444', email: 'customercare-vi-wb@vi.in' },
      NL: { phone: '1800-123-4444', email: 'customercare-vi-nl@vi.in' },
      CH: { phone: '1800-123-4444', email: 'customercare-vi-ch@vi.in' },
      DL: { phone: '1800-123-4444', email: 'customercare-vi-dl@vi.in' },
      'MH-M': { phone: '1800-123-4444', email: 'customercare-vi-mh-m@vi.in' },
      GL: { phone: '+91-11-41501400', email: 'customercare-vi-global@vi.in' },
    },
    appellateAuthority: {
      TRAI: { phone: '011-23236323', email: 'appellate-trai@trai.gov.in' },
      DoT: { phone: '011-23036387', email: 'appellate-dot@dot.gov.in' },
    },
  },
  // Broadband providers
  BSNL: {
    code: 'BSNL',
    name: 'Bharat Sanchar Nigam Limited',
    complaintCentre: {
      AP: { phone: '1800-180-1503', email: 'customercare-bsnl-ap@bsnl.co.in' },
      AS: { phone: '1800-180-1503', email: 'customercare-bsnl-as@bsnl.co.in' },
      BR: { phone: '1800-180-1503', email: 'customercare-bsnl-br@bsnl.co.in' },
      GJ: { phone: '1800-180-1503', email: 'customercare-bsnl-gj@bsnl.co.in' },
      HR: { phone: '1800-180-1503', email: 'customercare-bsnl-hr@bsnl.co.in' },
      HP: { phone: '1800-180-1503', email: 'customercare-bsnl-hp@bsnl.co.in' },
      JH: { phone: '1800-180-1503', email: 'customercare-bsnl-jh@bsnl.co.in' },
      KA: { phone: '1800-180-1503', email: 'customercare-bsnl-ka@bsnl.co.in' },
      KL: { phone: '1800-180-1503', email: 'customercare-bsnl-kl@bsnl.co.in' },
      MP: { phone: '1800-180-1503', email: 'customercare-bsnl-mp@bsnl.co.in' },
      MH: { phone: '1800-180-1503', email: 'customercare-bsnl-mh@bsnl.co.in' },
      OR: { phone: '1800-180-1503', email: 'customercare-bsnl-or@bsnl.co.in' },
      PN: { phone: '1800-180-1503', email: 'customercare-bsnl-pn@bsnl.co.in' },
      RJ: { phone: '1800-180-1503', email: 'customercare-bsnl-rj@bsnl.co.in' },
      TN: { phone: '1800-180-1503', email: 'customercare-bsnl-tn@bsnl.co.in' },
      UP: { phone: '1800-180-1503', email: 'customercare-bsnl-up@bsnl.co.in' },
      WB: { phone: '1800-180-1503', email: 'customercare-bsnl-wb@bsnl.co.in' },
      NL: { phone: '1800-180-1503', email: 'customercare-bsnl-nl@bsnl.co.in' },
      CH: { phone: '1800-180-1503', email: 'customercare-bsnl-ch@bsnl.co.in' },
      DL: { phone: '1800-180-1503', email: 'customercare-bsnl-dl@bsnl.co.in' },
      'MH-M': { phone: '1800-180-1503', email: 'customercare-bsnl-mh-m@bsnl.co.in' },
      GL: { phone: '+91-11-23320101', email: 'customercare-bsnl-global@bsnl.co.in' },
    },
    appellateAuthority: {
      TRAI: { phone: '011-23236323', email: 'appellate-trai@trai.gov.in' },
      DoT: { phone: '011-23036387', email: 'appellate-dot@dot.gov.in' },
    },
  },
  JioFiber: {
    code: 'JioFiber',
    name: 'JioFiber Broadband',
    complaintCentre: {
      AP: { phone: '1800-890-8877', email: 'customercare-jiofiber-ap@ril.com' },
      AS: { phone: '1800-890-8877', email: 'customercare-jiofiber-as@ril.com' },
      BR: { phone: '1800-890-8877', email: 'customercare-jiofiber-br@ril.com' },
      GJ: { phone: '1800-890-8877', email: 'customercare-jiofiber-gj@ril.com' },
      HR: { phone: '1800-890-8877', email: 'customercare-jiofiber-hr@ril.com' },
      HP: { phone: '1800-890-8877', email: 'customercare-jiofiber-hp@ril.com' },
      JH: { phone: '1800-890-8877', email: 'customercare-jiofiber-jh@ril.com' },
      KA: { phone: '1800-890-8877', email: 'customercare-jiofiber-ka@ril.com' },
      KL: { phone: '1800-890-8877', email: 'customercare-jiofiber-kl@ril.com' },
      MP: { phone: '1800-890-8877', email: 'customercare-jiofiber-mp@ril.com' },
      MH: { phone: '1800-890-8877', email: 'customercare-jiofiber-mh@ril.com' },
      OR: { phone: '1800-890-8877', email: 'customercare-jiofiber-or@ril.com' },
      PN: { phone: '1800-890-8877', email: 'customercare-jiofiber-pn@ril.com' },
      RJ: { phone: '1800-890-8877', email: 'customercare-jiofiber-rj@ril.com' },
      TN: { phone: '1800-890-8877', email: 'customercare-jiofiber-tn@ril.com' },
      UP: { phone: '1800-890-8877', email: 'customercare-jiofiber-up@ril.com' },
      WB: { phone: '1800-890-8877', email: 'customercare-jiofiber-wb@ril.com' },
      NL: { phone: '1800-890-8877', email: 'customercare-jiofiber-nl@ril.com' },
      CH: { phone: '1800-890-8877', email: 'customercare-jiofiber-ch@ril.com' },
      DL: { phone: '1800-890-8877', email: 'customercare-jiofiber-dl@ril.com' },
      'MH-M': { phone: '1800-890-8877', email: 'customercare-jiofiber-mh-m@ril.com' },
      GL: { phone: '+91-22-6771-5555', email: 'customercare-jiofiber-global@ril.com' },
    },
    appellateAuthority: {
      TRAI: { phone: '011-23236323', email: 'appellate-trai@trai.gov.in' },
      DoT: { phone: '011-23036387', email: 'appellate-dot@dot.gov.in' },
    },
  },
};

// ---------------------------------------------------------------------------
// Complaint docket types and statuses
// ---------------------------------------------------------------------------

export const DOCKET_STATUS = {
  OPEN: 'open',
  ACKNOWLEDGED: 'acknowledged',
  IN_PROGRESS: 'in-progress',
  RESOLVED: 'resolved',
  CLOSED: 'closed',
  APPEAL_PENDING: 'appeal-pending',
  APPEAL_RESOLVED: 'appeal-resolved',
};

export const COMPLAINT_KINDS = {
  BILLING: 'billing',
  QUALITY: 'quality',
  SERVICE: 'service',
  TECHNICAL: 'technical',
  BROADBAND: 'broadband',
  MOBILE: 'mobile',
  LANDLINE: 'landline',
  OTHER: 'other',
};

// ---------------------------------------------------------------------------
// Escalation stages and prerequisites
// ---------------------------------------------------------------------------

export const ESCALATION_STAGES = [
  {
    id: 1,
    name: 'Provider Complaint Centre',
    description: 'Contact the provider\'s complaint centre to raise a docket, request acknowledgement, and obtain expected resolution time.',
    prerequisites: ['Service details', 'Area/circle', 'Nature of complaint'],
    timeline: 'Acknowledge within 3 working days (per TRAI TCCR)',
    authority: 'Provider complaint centre',
  },
  {
    id: 2,
    name: 'Provider Appellate Authority',
    description: 'If the complaint is not resolved satisfactorily, escalate to the provider\'s appellate authority within the applicable regulation timeframe.',
    prerequisites: ['Docket reference number', 'Response date/acknowledgement', 'Unresolved issue summary'],
    timeline: '15 days from acknowledgement (per TRAI Fourth Amendment 2026, Regulation 9(3))',
    authority: 'Provider appellate authority',
  },
  {
    id: 3,
    name: 'Department of Telegrams (DoT) Public Grievance',
    description: 'After exhausting provider-level channels, approach the DoT Public Grievance Wing via CPGRAMS or the designated grievance form.',
    prerequisites: ['Provider docket reference', 'Provider appeal outcome', 'Complaint chronology'],
    timeline: 'No statutory deadline; facilitator role',
    authority: 'DoT Public Grievance Wing',
  },
  {
    id: 4,
    name: 'TRAI Appellate Authority',
    description: 'If the complaint remains unresolved after DoT, approach TRAI\'s appellate mechanism under the Telecom Consumers Complaint Redressal Regulations.',
    prerequisites: ['Exhausted provider and DoT channels', 'Final docket record', 'Chronology of all interactions'],
    timeline: 'As per TRAI regulation; verify current amendment effective date',
    authority: 'TRAI Appellate Authority',
  },
];

// ---------------------------------------------------------------------------
// Official sources with jurisdiction, verification, and date tracking
// ---------------------------------------------------------------------------

export const OFFICIAL_SOURCES = [
  {
    id: 'trai-tccrr',
    title: 'TRAI · Telecom Consumers Complaint Redressal Regulations, 2012',
    issuingAuthority: 'Telecom Regulatory Authority of India (TRAI)',
    jurisdiction: 'India · telecom consumers nationwide, subject to scope and exceptions',
    recordType: 'Binding regulation',
    publicationDate: '2012-04-11',
    effectiveDate: '2012-04-11',
    expiryDate: null,
    version: 'Fourth Amendment (07 of 2026) effective 2026-12-02',
    verifiedAt: '2026-12-26',
    url: 'https://www.trai.gov.in/sites/default/files/2026-11/Regulation_02112026.pdf#page=1',
    context:
      'The 2026 Fourth Amendment substitutes the Regulation 9(3) appeal period from 30 days to 15 days after the applicable Regulation 8 resolution limit. Some internet providers at or below 10,000 subscribers are excepted.',
    status: 'checked',
  },
  {
    id: 'trai-faq',
    title: 'TRAI · FAQ on Complaint Redressal',
    issuingAuthority: 'Telecom Regulatory Authority of India (TRAI)',
    jurisdiction: 'India · provider and service-area specific',
    recordType: 'Official guidance',
    publicationDate: null,
    effectiveDate: null,
    expiryDate: null,
    version: 'FAQ page · last updated 2026-12-24',
    verifiedAt: '2026-12-26',
    url: 'https://www.trai.gov.in/faqcategory/complaint',
    context:
      'Conflict: FAQ still shows 30-day appeal period, which conflicts with the effective 2026 Fourth Amendment (15 days). Do not rely on the older FAQ deadline.',
    status: 'conflict',
  },
  {
    id: 'dot-public-grievance',
    title: 'DoT · Telecom Grievance Redressal and Public Grievance Wing',
    issuingAuthority: 'Department of Telecommunications, Government of India',
    jurisdiction: 'India · central public grievance route after provider-level channels',
    recordType: 'Official guidance',
    publicationDate: null,
    effectiveDate: null,
    expiryDate: null,
    version: 'Annual Report 2024–25 · section 7.2.2',
    verifiedAt: '2026-12-26',
    url: 'https://www.dot.gov.in/static/uploads/2025/07/ede9c96ddd5253a339f3c6f4cabbcc7d.pdf#page=260',
    context:
      'DoT identifies the provider as primarily responsible for service, billing and quality grievances and says its Public Grievance Wing may be approached after exhausting provider-level channels. The wing acts as a facilitator; no outcome is guaranteed.',
    status: 'checked',
  },
  {
    id: 'cpgrams',
    title: 'CPGRAMS · Official Public Grievance Portal',
    issuingAuthority: 'Department of Administrative Reforms and Public Grievances, Government of India',
    jurisdiction: 'India · public grievances concerning government organisations',
    recordType: 'Official service information',
    publicationDate: null,
    effectiveDate: null,
    expiryDate: null,
    version: 'Live portal · confirm current routing before use',
    verifiedAt: '2026-12-26',
    url: 'https://pgportal.gov.in/',
    context:
      'Use only where the DoT public-grievance route applies. CPGRAMS is not a replacement for the telecom provider complaint centre or appellate authority.',
    status: 'checked',
  },
];

// ---------------------------------------------------------------------------
// Privacy and safety warnings
// ---------------------------------------------------------------------------

export const PRIVACY_WARNINGS = {
  OTP: 'Never share OTPs received via SMS or call with anyone, including persons claiming to be from the provider, TRAI, or DoT.',
  SIM_CREDENTIALS: 'Do not share SIM PIN, PUK, or account passwords with unauthorized parties.',
  CDR: 'Full call-detail records (CDRs) contain detailed calling information. Share only summary timestamps if evidence is needed.',
  PERSONAL_DATA: 'Avoid including another subscriber\'s phone number, name, or address in exported records.',
};

// ---------------------------------------------------------------------------
// Export format definitions
// ---------------------------------------------------------------------------

export const EXPORT_FORMATS = ['text', 'csv', 'json'];

export const CHRONOLOGY_EXPORT_TEMPLATE = {
  header: 'Complaint Chronology Export',
  generatedAt: '',
  provider: '',
  circle: '',
  service: '',
  // Each entry: { date, stage, description, docketRef, responseDate, outcome }
  entries: [],
  footer: 'This is a locally stored private record. It is not an official submission.',
};

// ---------------------------------------------------------------------------
// Circle → provider complaint centre mapping
// ---------------------------------------------------------------------------

export const CIRCLE_PROVIDER_MAP = {
  // Maps circle codes to default provider complaint centre contact methods
  AP: { defaultProvider: 'JIO', fallbackProviders: ['Airtel', 'VodaIdea', 'BSNL'] },
  AS: { defaultProvider: 'JIO', fallbackProviders: ['Airtel', 'VodaIdea', 'BSNL'] },
  BR: { defaultProvider: 'JIO', fallbackProviders: ['Airtel', 'VodaIdea', 'BSNL'] },
  GJ: { defaultProvider: 'JIO', fallbackProviders: ['Airtel', 'VodaIdea', 'BSNL'] },
  HR: { defaultProvider: 'Airtel', fallbackProviders: ['JIO', 'VodaIdea', 'BSNL'] },
  HP: { defaultProvider: 'Airtel', fallbackProviders: ['JIO', 'VodaIdea', 'BSNL'] },
  JH: { defaultProvider: 'JIO', fallbackProviders: ['Airtel', 'VodaIdea', 'BSNL'] },
  KA: { defaultProvider: 'JIO', fallbackProviders: ['Airtel', 'VodaIdea', 'BSNL'] },
  KL: { defaultProvider: 'JIO', fallbackProviders: ['Airtel', 'VodaIdea', 'BSNL'] },
  MP: { defaultProvider: 'JIO', fallbackProviders: ['Airtel', 'VodaIdea', 'BSNL'] },
  MH: { defaultProvider: 'Airtel', fallbackProviders: ['JIO', 'VodaIdea', 'BSNL'] },
  OR: { defaultProvider: 'JIO', fallbackProviders: ['Airtel', 'VodaIdea', 'BSNL'] },
  PN: { defaultProvider: 'JIO', fallbackProviders: ['Airtel', 'VodaIdea', 'BSNL'] },
  RJ: { defaultProvider: 'JIO', fallbackProviders: ['Airtel', 'VodaIdea', 'BSNL'] },
  TN: { defaultProvider: 'JIO', fallbackProviders: ['Airtel', 'VodaIdea', 'BSNL'] },
  UP: { defaultProvider: 'Airtel', fallbackProviders: ['JIO', 'VodaIdea', 'BSNL'] },
  WB: { defaultProvider: 'JIO', fallbackProviders: ['Airtel', 'VodaIdea', 'BSNL'] },
  NL: { defaultProvider: 'JIO', fallbackProviders: ['Airtel', 'VodaIdea', 'BSNL'] },
  CH: { defaultProvider: 'Airtel', fallbackProviders: ['JIO', 'VodaIdea', 'BSNL'] },
  DL: { defaultProvider: 'Airtel', fallbackProviders: ['JIO', 'VodaIdea', 'BSNL'] },
  'MH-M': { defaultProvider: 'JioFiber', fallbackProviders: ['Airtel', 'VodaIdea', 'BSNL'] },
  GL: { defaultProvider: 'JIO', fallbackProviders: ['Airtel', 'VodaIdea', 'BSNL'] },
};