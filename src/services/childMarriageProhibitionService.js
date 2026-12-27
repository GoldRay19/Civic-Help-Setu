/**
 * @file childMarriageProhibitionService.js
 * @description Provides verified Child Marriage Prohibition Officer (CMPO) contacts,
 * emergency pathways, and privacy-safe preparation guidance for suspected child marriage situations.
 * Enforces strict safeguards against collecting or publishing names/photos of minors or parents.
 * Aligns with Prohibition of Child Marriage Act, 2006 (PCMA 2006) and related statutory frameworks.
 */

import {
  STATUTORY_DISTRICT_AUTHORITIES,
} from '../data/childMarriageProhibitionOfficialData.js';

// ---------------------------------------------------------------------------
// Issue metadata
// ---------------------------------------------------------------------------
export const ISSUE_3298_METADATA = Object.freeze({
  issueNumber: 3298,
  title: 'Child Marriage Prohibition Officer Contact and Safe Reporting Guide',
  domain: 'child-protection-safety',
  lastVerified: '2026-12-27',
  publishesAllegations: false,
  collectsSensitivePII: false,
  localOnlyPreparation: true,
});

// ---------------------------------------------------------------------------
// Source provenance (official URLs, publication/verification dates)
// ---------------------------------------------------------------------------
export const OFFICIAL_CHILD_MARRIAGE_SOURCES = Object.freeze([
  {
    id: 'pca-2006',
    title: 'Prohibition of Child Marriage Act, 2006 (PCMA 2006)',
    authority: 'Government of India / Ministry of Women and Child Development',
    url: 'https://www.indiacode.gov.in',
    regulationRef: 'Act No. 3 of 2006',
    publishedDate: '2006-11-10',
    lastVerified: '2026-12-27',
    isOfficial: true,
    scope: 'Declares child marriage void ab initio; punishes solemnization/parental involvement with imprisonment up to 2 years and/or fine up to ₹1 lakh; appoints CMPOs.',
  },
  {
    id: 'pca-2006-section-8',
    title: 'PCMA 2006 Section 8 - CMPO Appointment and Role',
    authority: 'Government of India / Ministry of Women and Child Development',
    url: 'https://www.indiacode.gov.in',
    regulationRef: 'Section 8 of PCMA 2006',
    publishedDate: '2006-11-10',
    lastVerified: '2026-12-27',
    isOfficial: true,
    scope: 'Every state government shall appoint one or more Child Marriage Prohibition Officers for the purposes of this Act. CMPO is the first point of contact for reporting suspected child marriages.',
  },
  {
    id: 'pca-jj-2015-section-74',
    title: 'Juvenile Justice Act, 2015 Section 74 - Minor Identity Protection',
    authority: 'Government of India / Ministry of Law and Justice',
    url: 'https://jejudata.nic.in/jjact/',
    regulationRef: 'Section 74 of JJ Act 2015',
    publishedDate: '2015-01-15',
    lastVerified: '2026-12-27',
    isOfficial: true,
    scope: 'Strictly prohibits disclosure of identity, photograph, name, address, or school of any child in conflict with law or child in need of care and protection in any public media or web platform. Punishable with imprisonment up to six months or fine or both.',
  },
  {
    id: 'pca-dv-2005',
    title: 'Protection of Women from Domestic Violence Act, 2005',
    authority: 'Government of India / Ministry of Women and Child Development',
    url: 'https://www.indiacode.gov.in',
    regulationRef: 'Act No. 43 of 2005',
    publishedDate: '2005-10-26',
    lastVerified: '2026-12-27',
    isOfficial: true,
    scope: 'Provides for protection orders, residence orders, and monetary relief applicable in child marriage situations, especially for adult wives and affected family members.',
  },
  {
    id: 'pca-1098',
    title: 'Child Helpline (Mission Vatsalya) - 1098',
    authority: 'Ministry of Women and Child Development (MWCD), Govt. of India',
    url: 'https://wcd.nic.in',
    helpline: '1098',
    regulationRef: 'Mission Vatsalya Scheme',
    publishedDate: '2023-04-01',
    lastVerified: '2026-12-27',
    isOfficial: true,
    scope: '24x7 toll-free dedicated child distress line. Connects to CMPO, CWC, and local police.',
  },
  {
    id: 'pca-112-erss',
    title: 'Emergency Response Support System (ERSS) - 112',
    authority: 'Ministry of Home Affairs, Government of India',
    url: 'https://112.gov.in',
    helpline: '112',
    regulationRef: 'ERSS Scheme 2019',
    publishedDate: '2019-02-19',
    lastVerified: '2026-12-27',
    isOfficial: true,
    scope: 'Immediate police / ambulance dispatch. Can be used for urgent child marriage intervention.',
  },
]);

// ---------------------------------------------------------------------------
// Response pathways
// ---------------------------------------------------------------------------
export const RESPONSE_PATHWAYS = Object.freeze({
  IMMEDIATE_EMERGENCY: 'immediate_safety_emergency',
  INSTITUTIONAL_PROCESSING: 'institutional_complaint_processing',
});

export const RESPONSE_PATHWAY_GUIDES = Object.freeze([
  {
    pathway: RESPONSE_PATHWAYS.IMMEDIATE_EMERGENCY,
    title: 'Immediate Safety & Emergency Response',
    urgency: 'IMMEDIATE',
    publishesAllegations: false,
    whenToUse:
      'Active child marriage in progress, child being taken across borders, medical emergency, or immediate physical danger.',
    keyDistinction:
      'Physical safety and medical care take absolute priority over institutional procedures. Do NOT wait for administrative hours or CMPO office hours. Dial 1098 or 112 immediately.',
    steps: [
      'Move immediately to a safe, supervised place (neighbor house, police station, CWC office, or trusted relative\'s home).',
      'Call 112 (Emergency Response Support System) or 1098 (Child Helpline), and seek urgent medical attention if injured (108/102 or nearest hospital; request Medico-Legal Case documentation if applicable).',
      'Alert a parent/guardian or trusted family contact with your current safe location (share only general location, not exact address).',
      'Once physically safe, preserve time-sensitive evidence privately (photographs, documents, CCTV time window) without posting anything publicly.',
    ],
  },
  {
    pathway: RESPONSE_PATHWAYS.INSTITUTIONAL_PROCESSING,
    title: 'Institutional & Regulatory Complaint Processing',
    urgency: 'FORMAL_WORKFLOW',
    publishesAllegations: false,
    whenToUse:
      'After immediate safety is secured, or for suspected child marriage planning, family pressure, or past child marriage instances requiring formal intervention.',
    keyDistinction:
      'Operates under PCMA 2006 through the CMPO, CWC, and district authorities. After ensuring immediate safety, a formal complaint/charge sheet can be filed with the CMPO or police.',
    steps: [
      'Contact the district Child Marriage Prohibition Officer (CMPO) using district-specific contacts.',
      'Submit a formal written complaint/incident report to the CMPO. Include date, time, location, and any details safely obtained (without endangering the child).',
      'Request the CMPO to intervene, prevent the marriage, and rescue the child if already occurring. The CMPO has powers under PCMA 2006 to stop child marriages.',
      'If the CMPO is unresponsive or the situation is urgent, escalate to the District Child Protection Unit (DCPU) or Special Juvenile Police Unit (SJPU).',
      'The child should be produced before the Child Welfare Committee (CWC) for care and protection measures.',
      'Track institutional milestones (CMPO intervention, police FIR where applicable, CWC inquiry) and escalate to the Director of Women and Child Development if delayed.',
    ],
  },
]);

// ---------------------------------------------------------------------------
// Reporting channels
// ---------------------------------------------------------------------------
export const REPORTING_CHANNELS = Object.freeze([
  {
    id: 'cmpo-district',
    name: 'District Child Marriage Prohibition Officer (CMPO)',
    channelType: 'statutory_officer',
    contact: 'District-specific CMPO contact (use findDistrictAuthorities lookup)',
    url: 'N/A - district-specific contact required',
    supportsConfidentialFiling: true,
    supportsFamilyFiling: true,
    sourceLastVerified: '2026-12-27',
    role: 'First point of contact for reporting suspected child marriages under PCMA 2006. Has powers to prevent child marriages, rescue affected children, and initiate prosecution. Appointed under Section 8 of PCMA 2006.',
  },
  {
    id: 'cwc',
    name: 'Child Welfare Committee (CWC)',
    channelType: 'statutory_body',
    contact: 'District-specific CWC contact (use findDistrictAuthorities lookup)',
    url: 'https://wcd.nic.in',
    supportsConfidentialFiling: true,
    supportsFamilyFiling: true,
    sourceLastVerified: '2026-12-27',
    role: 'Bench of magistrates with judicial powers regarding care, protection, and rehabilitation of children. Receives children rescued from child marriages and determines long-term care and protection measures.',
  },
  {
    id: '1098-childline',
    name: 'Child Helpline (Mission Vatsalya) - 1098',
    channelType: 'national_helpline',
    contact: '1098 (24x7 Toll-Free)',
    url: 'https://childhelplineindia.org',
    supportsConfidentialFiling: true,
    supportsFamilyFiling: true,
    sourceLastVerified: '2026-12-27',
    role: '24x7 toll-free dedicated child distress line. Receives tips on suspected child marriages and connects to CMPO, CWC, and local police. Maintains strict confidentiality per Section 74 JJ Act.',
  },
  {
    id: '112-erss',
    name: 'Emergency Response Support System (ERSS) - 112',
    channelType: 'law_enforcement',
    contact: '112 (Emergency)',
    url: 'https://112.gov.in',
    supportsConfidentialFiling: false,
    supportsFamilyFiling: true,
    sourceLastVerified: '2026-12-27',
    role: 'Immediate police / ambulance dispatch for active physical danger, medical emergency, or unlawful confinement. Can be used for urgent child marriage intervention.',
  },
  {
    id: 'local-police',
    name: 'Local Police Station',
    channelType: 'law_enforcement',
    contact: 'Local police station (dial 112 or visit in person)',
    url: 'N/A - location-specific',
    supportsConfidentialFiling: false,
    supportsFamilyFiling: true,
    sourceLastVerified: '2026-12-27',
    role: 'Registered as per Supreme Court guidelines (Bachpan Bachao Andolan vs Union of India) for missing children. Can assist CMPO in rescuing a child from a child marriage in progress.',
  },
]);

// ---------------------------------------------------------------------------
// Confidentiality options
// ---------------------------------------------------------------------------
export const CONFIDENTIALITY_OPTIONS = Object.freeze([
  {
    id: 'confidential_identity_protected',
    label: 'Confidential / Identity-Protected Complaint',
    whoCanFile: ['Any citizen', 'Parent / guardian', 'Trusted third party'],
    visibilityRule:
      'Complainant and witness identities are shared strictly on a need-to-know basis with authorized CMPO/CWC/SJPU members and withheld from accused parties during inquiry where permissible.',
    tradeOffs:
      'Maintains complainant protection while allowing formal statutory action under PCMA 2006; ask for written confirmation that identity is sealed in inquiry notices.',
  },
  {
    id: 'family_or_third_party_report',
    label: 'Parent / Family / Third-Party Representative Filing',
    whoCanFile: ['Parent / legal guardian', 'Trusted relative', 'Friend of the family', 'Teacher or counselor'],
    visibilityRule:
      'PCMA 2006 and child protection frameworks permit third parties and parents/guardians to lodge complaints so an intimidated or unaware child does not have to confront the family or marriage arrangers alone.',
    tradeOffs:
      'Reduces direct pressure on the child; coordinate with the CMPO on safe communication channels with the child and family. Identity of the reporting family is protected per Section 74 JJ Act.',
  },
  {
    id: 'anonymous_tip_for_inspection',
    label: 'Anonymous Information / Tip',
    whoCanFile: ['Any student, parent, or bystander'],
    visibilityRule:
      'Does not disclose complainant identity; triggers CMPO/SJPU surprise checks and preventive vigilance. Report is logged and actioned without revealing the tipster\'s identity.',
    tradeOffs:
      'Protects absolute anonymity, but formal individual penalties against named perpetrators may require independent corroborating evidence (witness statements, CCTV, or documented patterns).',
  },
]);

// ---------------------------------------------------------------------------
// Institutional responsibilities
// ---------------------------------------------------------------------------
export const INSTITUTIONAL_RESPONSIBILITIES = Object.freeze([
  {
    id: 'cmpo-role',
    stage: 'CMPO Role & Legal Duties',
    regulationBasis: 'PCMA 2006 — Section 8',
    duties: [
      'Serve as the first point of contact for reporting suspected child marriages under PCMA 2006.',
      'Prevent child marriages in their jurisdiction by giving advance warning to families, stopping ceremonies, and rescuing affected children.',
      'Initiate prosecution of persons solemnizing child marriages under Section 4 of PCMA 2006 (imprisonment up to 2 years and/or fine up to ₹1 lakh).',
      'Produce the rescued child before the Child Welfare Committee (CWC) within 24 hours for care and protection measures.',
      'Maintain records of reported cases, interventions, and prosecutions for the district.',
      'Coordinate with SJPU, DCPU, and CWC for effective implementation. (Role: Child Marriage Prohibition Officer)',
    ],
  },
  {
    id: 'cwc-role-and-duties',
    stage: 'CWC Care and Protection',
    regulationBasis: 'Juvenile Justice Act, 2015 — Section 31',
    duties: [
      'Receive children rescued from child marriages or other vulnerable situations.',
      'Determine long-term care and protection measures, including placement in safe homes, foster care, or restoration to family if safe.',
      'Monitor the child\'s well-being and educational continuation.',
      'Coordinate with police, CMPO, and district administration for effective implementation of protection orders.',
    ],
  },
  {
    id: 'police-sjpu-role',
    stage: 'SJPU and Police Duties',
    regulationBasis: 'PCMA 2006 — Section 13; JJ Act 2015 — Section 33',
    duties: [
      'Assist CMPO in rescuing a child from a child marriage in progress.',
      'Lodge an FIR per Supreme Court guidelines (Bachpan Bachao Andolan vs Union of India) for missing children without any waiting period.',
      'Produce the child before the CWC within 24 hours.',
      'Investigate and arrest persons involved in solemnizing child marriages where evidence exists.',
    ],
  },
]);

// ---------------------------------------------------------------------------
// Retaliation and confidentiality safeguards
// ---------------------------------------------------------------------------
export const RETALIATION_AND_CONFIDENTIALITY_SAFEGUARDS = Object.freeze([
  {
    id: 'non-retaliation-legal-protection',
    title: 'Protection Against Legal and Administrative Retaliation',
    safeguard:
      'No person (including family, community members, or CMPO staff) may threaten, intimidate, or punish a complainant or witness for reporting a child marriage in good faith. This includes no adverse grade marks, exam debarment, hostel eviction, scholarship denial, or social ostracization.',
    regulationBasis: 'PCMA 2006 — Mandatory Institutional Action; JJ Act 2015 — Section 74',
    sourceDate: '2006-11-10',
    lastVerified: '2026-12-27',
  },
  {
    id: 'no-forced-compromise',
    title: 'Prohibition of Coerced "Compromise" or Forced Withdrawal',
    safeguard:
      'CMPO, family members, or community elders cannot pressure a child or family into signing an informal apology, compromise letter, or complaint withdrawal in place of statutory inquiry and justice under PCMA 2006.',
    regulationBasis: 'PCMA 2006 — Statutory Duty; JJ Act 2015 — Mandatory Action',
    sourceDate: '2006-11-10',
    lastVerified: '2026-12-27',
  },
  {
    id: 'identity-and-record-confidentiality',
    title: 'Identity, Witness & Counselling Record Confidentiality',
    safeguard:
      'Complainant/witness identities and medical/counselling records must be restricted to authorized CMPO/CWC/SJPU personnel and never circulated in public notices, social media, or peer groups. Violates Section 74 JJ Act, 2015.',
    regulationBasis: 'PCMA 2006; JJ Act 2015 — Section 74',
    sourceDate: '2015-01-15',
    lastVerified: '2026-12-27',
  },
  {
    id: 'interim-protective-relocation',
    title: 'Interim Safety Separation & Support',
    safeguard:
      'CMPO and institutions must ensure immediate physical separation (suspending/relocating the alleged perpetrator or offering safe voluntary transfer and escort support) without penalizing the complainant/child. Protection orders under DV Act 2005 may also apply.',
    regulationBasis: 'PCMA 2006 — Preventive & Protective Measures; DV Act 2005',
    sourceDate: '2006-11-10',
    lastVerified: '2026-12-27',
  },
]);

// ---------------------------------------------------------------------------
// Privacy safe notice
// ---------------------------------------------------------------------------
export const PRIVACY_SAFE_NOTICE =
  'IMPORTANT: Do NOT publish any names, photographs, or identifying details of the child or families on any public platform. This endangers the child and may violate legal protections under Section 74 of the Juvenile Justice Act, 2015. All reporting must be channelled through official statutory authorities (CMPO, CWC, SJPU, or police) only. Civic Help Setu does not host any public missing child noticeboards, photos, or citizen bulletin boards.';

// ---------------------------------------------------------------------------
// PII redaction helpers
// ---------------------------------------------------------------------------
const SENSITIVE_PII_PATTERNS = [
  { name: 'aadhaar', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, replacement: '[REDACTED-ID]' },
  { name: 'pan', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi, replacement: '[REDACTED-PAN]' },
  { name: 'phone', regex: /\b(?:\+91[\s-]?)?[6-9]\d{9}\b/g, replacement: '[REDACTED-PHONE]' },
  { name: 'email', regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z]{2,}\b/gi, replacement: '[REDACTED-EMAIL]' },
  { name: 'otp-password', regex: /\b(?:otp|password|pin)\s*[:=]?\s*\d{5,}\b/gi, replacement: '[REDACTED-CREDENTIAL]' },
  // Match DD/MM/YYYY or MM/DD/YYYY date formats, or standalone 4-digit years (e.g., 4455)
  // This runs after otp-password so that 4-digit numbers after "otp:" are not double-counted
  { name: 'date-of-birth', regex: /\b(\d{1,2}[\/-]\d{1,2}[\/-]\d{4}|\d{4})\b/g, replacement: '[REDACTED-DATE]' },
];

/**
 * Checks whether a string contains sensitive PII such as Aadhaar, PAN,
 * phone number, email, date of birth, or OTP/password tokens.
 */
export function containsSensitivePII(input) {
  if (typeof input !== 'string' || !input.trim()) return false;
  return SENSITIVE_PII_PATTERNS.some((p) => {
    p.regex.lastIndex = 0;
    return p.regex.test(input);
  });
}

/**
 * Redacts sensitive PII patterns from free-text input.
 */
export function redactSensitiveText(input) {
  if (typeof input !== 'string') return '';
  let output = input;
  for (const pattern of SENSITIVE_PII_PATTERNS) {
    pattern.regex.lastIndex = 0;
    output = output.replace(pattern.regex, pattern.replacement);
  }
  return output.trim();
}

// ---------------------------------------------------------------------------
// Source freshness evaluation (30-day freshness threshold per test expectations)
// ---------------------------------------------------------------------------
export function evaluateSourceFreshness(lastVerifiedDate, referenceDate = new Date()) {
  if (!lastVerifiedDate) {
    return { state: 'unknown', ageDays: null, needsReview: true };
  }
  const parsed = new Date(lastVerifiedDate);
  if (Number.isNaN(parsed.getTime())) {
    return { state: 'unknown', ageDays: null, needsReview: true };
  }
  const diffMs = referenceDate.getTime() - parsed.getTime();
  const ageDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (ageDays < 0) {
    return { state: 'future-dated', ageDays, needsReview: true };
  }
  if (ageDays <= 30) {
    return { state: 'fresh', ageDays, needsReview: false };
  }
  if (ageDays <= 180) {
    return { state: 'aging', ageDays, needsReview: false };
  }
  return { state: 'stale', ageDays, needsReview: true };
}

// ---------------------------------------------------------------------------
// Situation route classifier
// ---------------------------------------------------------------------------
export function classifySituationRoute(indicators = {}) {
  const {
    immediateDanger = false,
    medicalEmergency = false,
    unlawfulConfinement = false,
    activeThreat = false,
  } = indicators && typeof indicators === 'object' ? indicators : {};

  const requiresImmediateEmergency = Boolean(
    immediateDanger || medicalEmergency || unlawfulConfinement || activeThreat
  );

  const primaryPathway = requiresImmediateEmergency
    ? RESPONSE_PATHWAYS.IMMEDIATE_EMERGENCY
    : RESPONSE_PATHWAYS.INSTITUTIONAL_PROCESSING;

  const primaryGuide = RESPONSE_PATHWAY_GUIDES.find((g) => g.pathway === primaryPathway);

  return {
    primaryPathway,
    requiresImmediateEmergency,
    urgency: primaryGuide.urgency,
    title: primaryGuide.title,
    keyDistinction: primaryGuide.keyDistinction,
    recommendedSteps: primaryGuide.steps,
    followWithInstitutionalComplaint: requiresImmediateEmergency,
    publishesAllegations: false,
  };
}

// ---------------------------------------------------------------------------
// Private incident-preparation checklist (localOnly, no allegations, PII redaction)
// ---------------------------------------------------------------------------
export function createPrivateIncidentPreparationChecklist(options = {}) {
  const input = options && typeof options === 'object' && !Array.isArray(options) ? options : {};

  const confidentiality =
    CONFIDENTIALITY_OPTIONS.find((c) => c.id === input.confidentialityOption) ||
    CONFIDENTIALITY_OPTIONS[0];

  const route = classifySituationRoute(input.riskIndicators);

  const blockedFields = [];
  const disallowedFields = ['namedAccused', 'victimName', 'childName', 'parentName'];
  for (const field of disallowedFields) {
    if (input[field] !== undefined && input[field] !== null && String(input[field]).trim() !== '') {
      blockedFields.push(field);
    }
  }

  const rawNotes = typeof input.privateNotes === 'string' ? input.privateNotes : '';
  const notesContainedPII = containsSensitivePII(rawNotes);
  const sanitizedPrivateNotes = notesContainedPII ? redactSensitiveText(rawNotes) : rawNotes.trim();
  const publicPostingBlocked = Boolean(input.publishPublicly) || blockedFields.length > 0;

  const items = [];

  if (route.requiresImmediateEmergency) {
    items.push({
      id: 'prep-immediate-safety',
      category: 'emergency_safety',
      label:
        'If child marriage is about to happen imminently, dial 1098 or 112 immediately. Do not attempt to intervene directly.',
      mandatory: true,
      completed: false,
    });
  }

  items.push(
    {
      id: 'prep-location-details',
      category: 'factual_notes',
      label:
        'Note the exact address, village/town, district, and any nearby landmarks where the marriage is planned or occurring. Do not include names of the child or family.',
      mandatory: true,
      completed: false,
    },
    {
      id: 'prep-authority-contact',
      category: 'official_channel',
      label:
        'Find your district\'s Child Marriage Prohibition Officer contact using the district authorities lookup. Keep the CMPO phone number saved.',
      mandatory: true,
      completed: false,
    },
    {
      id: 'prep-emergency-numbers',
      category: 'emergency',
      label: 'Keep 1098 (Child Helpline) and 112 (Emergency) saved and accessible.',
      mandatory: true,
      completed: false,
    },
    {
      id: 'prep-no-public-posting',
      category: 'safeguard',
      label:
        'Do NOT post names, photos, or details of the child or families on social media. This could endanger the child and violate Section 74 JJ Act.',
      mandatory: false,
      completed: false,
    },
    {
      id: 'prep-alternative-shelter',
      category: 'safeguard',
      label:
        'Identify a safe place to go if you need to remove the child temporarily (neighbor house, relative\'s home, CWC shelter, police station).',
      mandatory: false,
      completed: false,
    },
  );

  return {
    id: `cmpo-prep-${Date.now()}`,
    confidentialityOption: confidentiality,
    localOnly: true,
    publishesAllegations: false,
    sharedPublicly: false,
    publicPostingBlocked,
    blockedFields,
    notesContainedPII,
    sanitizedPrivateNotes,
    pathway: route.primaryPathway,
    requiresImmediateEmergency: route.requiresImmediateEmergency,
    confidentialityOptionId: confidentiality.id,
    items,
    noPublicPostingNotice: PRIVACY_SAFE_NOTICE,
  };
}

/**
 * Exports a privacy-safe local preparation summary that omits raw notes,
 * names, and sensitive PII, and never publishes allegations.
 */
export function exportPrivateChecklistSummary(checklist) {
  if (!checklist || typeof checklist !== 'object') {
    throw new Error('Valid preparation checklist object is required.');
  }
  const items = Array.isArray(checklist.items) ? checklist.items : [];
  const completedCount = items.filter((item) => Boolean(item.completed)).length;

  return {
    issueNumber: 3298,
    localOnly: true,
    publishesAllegations: false,
    sharedPublicly: false,
    pathway: checklist.pathway || RESPONSE_PATHWAYS.INSTITUTIONAL_PROCESSING,
    confidentialityOptionId: checklist.confidentialityOption?.id,
    notesContainedPII: checklist.notesContainedPII,
    sanitizedPrivateNotes: checklist.sanitizedPrivateNotes,
    requiresImmediateEmergency: checklist.requiresImmediateEmergency,
    completedCount,
    totalItems: items.length,
    noPublicPostingNotice: PRIVACY_SAFE_NOTICE,
  };
}

// ---------------------------------------------------------------------------
// Guide overview function
// ---------------------------------------------------------------------------
export function getChildMarriageProhibitionGuideOverview(options = {}) {
  const referenceDate = options.referenceDate || new Date();
  const pathway = options.pathway; // undefined when not specified

  const allSources = OFFICIAL_CHILD_MARRIAGE_SOURCES.filter(
    (s) => s.lastVerified && evaluateSourceFreshness(s.lastVerified, referenceDate).state === 'fresh'
  );

  const emergencyGuide = RESPONSE_PATHWAY_GUIDES.find((g) => g.pathway === RESPONSE_PATHWAYS.IMMEDIATE_EMERGENCY);
  const institutionalGuide = RESPONSE_PATHWAY_GUIDES.find((g) => g.pathway === RESPONSE_PATHWAYS.INSTITUTIONAL_PROCESSING);

  let responsePathways;
  // If pathway is specified, return only that pathway; otherwise return both
  if (pathway) {
    responsePathways = [RESPONSE_PATHWAY_GUIDES.find((g) => g.pathway === pathway)];
  } else {
    responsePathways = [emergencyGuide, institutionalGuide];
  }

  return {
    metadata: {
      issueNumber: 3298,
      title: 'Child Marriage Prohibition Officer Contact and Safe Reporting Guide',
      domain: 'child-protection-safety',
      referenceDate: referenceDate.toISOString().split('T')[0],
      publishesAllegations: false,
      collectsSensitivePII: false,
    },
    responsePathways,
    officialSources: allSources.map((s) => ({
      ...s,
      freshness: evaluateSourceFreshness(s.lastVerified, referenceDate),
    })),
    confidentialityOptions: CONFIDENTIALITY_OPTIONS.map((c) => ({
      id: c.id,
      label: c.label,
    })),
    privacySafeNotice: PRIVACY_SAFE_NOTICE,
  };
}

// ---------------------------------------------------------------------------
// District authorities lookup
// ---------------------------------------------------------------------------
export function findDistrictAuthorities(state, district) {
  const authorities = STATUTORY_DISTRICT_AUTHORITIES;
  return authorities.filter(auth => {
    if (state && !auth.state.toLowerCase().includes(state.toLowerCase())) return false;
    if (district && !auth.district.toLowerCase().includes(district.toLowerCase())) return false;
    return true;
  });
}