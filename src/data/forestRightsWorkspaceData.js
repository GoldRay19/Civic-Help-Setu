/**
 * Forest Rights Act Community Claim Evidence & Gram Sabha Resolution Workspace (#3782)
 *
 * Educational & privacy-conscious preparation data model for:
 * - Individual Forest Rights (IFR - Form A), Community Rights (CR - Form B),
 *   and Community Forest Resource Rights (CFR - Form C) under FRA 2006 & Rules 2007/2012
 * - Claim stages & roles of Gram Sabha / FRC, SDLC, DLC, and SLMC with verified references
 * - Distinct evidence checklists for IFR, CR, and CFR with incomplete-evidence detection
 * - Community-approved meeting minutes and Gram Sabha resolution templates
 * - State-language content hooks & multilingual UI translations (en, hi, bn, ta)
 * - Source-linked terminology glossary
 *
 * Guardrails:
 * - Clearly distinguishes educational preparation from official claim submission.
 * - Never infers legal eligibility or guarantees title recognition.
 * - Never publishes claimant names, maps, or community evidence by default.
 * - Zero credentials or unnecessary PII: rejects Aadhaar, PAN, phone, email, OTPs, passwords, tokens.
 */

import { INDIAN_STATES_AND_UTS, JURISDICTION_LEVEL_LABELS } from './jurisdictions.js';

export { INDIAN_STATES_AND_UTS, JURISDICTION_LEVEL_LABELS };

export const SCHEMA_VERSION = 1;

/**
 * Schema version for source records. Increment when the source metadata
 * structure changes in a way that requires data migration.
 */
export const SOURCE_SCHEMA_VERSION = 1;

/**
 * Freshness thresholds (in days) for source verification.
 * Sources not verified within this many days are considered STALE.
 * Sources verified beyond this threshold show a stale warning.
 */
export const SOURCE_FRESHNESS_THRESHOLDS = Object.freeze({
  /** Sources verified within the last 30 days are fresh. */
  FRESH: 30,
  /** Sources verified within 30-90 days are acceptable but show a warning. */
  ACCEPTABLE: 90,
  /** Sources older than 90 days are stale. */
  STALE: 90,
});

export const EDUCATIONAL_DISCLAIMER_NOTICE =
  'Educational Preparation Workspace Only: This tool explains Forest Rights Act (FRA, 2006) procedures and supports local draft preparation. It is NOT an official Ministry of Tribal Affairs (MoTA), State Nodal Department, Gram Sabha, SDLC, or DLC portal, does NOT submit official claims, and does NOT determine statutory eligibility.';

export const PRIVACY_DEFAULT_NOTICE =
  'Privacy by Default: Claimant names, parcel/CFR boundary maps, GPS coordinates, and community evidence notes are NEVER published by default and remain redacted in exports unless explicitly authorized with verified community consent. Never enter Aadhaar, PAN, phone numbers, email addresses, passwords, or OTPs.';

export const VERIFICATION_STATUS = Object.freeze({
  VERIFIED: 'VERIFIED',
  STALE: 'STALE',
  CONFLICTING: 'CONFLICTING',
  INCOMPLETE: 'INCOMPLETE',
});

export const FRA_CLAIM_TYPES = Object.freeze({
  IFR: {
    id: 'IFR',
    formCode: 'Form A',
    title: 'Individual Forest Rights (IFR)',
    plainTitle: 'Family / individual cultivation or habitation rights on forest land',
    statutoryRef: 'Section 3(1)(a), Rule 11(1)(a)',
    summary:
      'Rights to hold and live in forest land under individual or common occupation for habitation or self-cultivation for livelihood by FDST or OTFD members.',
  },
  CR: {
    id: 'CR',
    formCode: 'Form B',
    title: 'Community Rights (CR)',
    plainTitle: 'Shared village rights such as nistar, grazing, minor forest produce, and water bodies',
    statutoryRef: 'Section 3(1)(b)-(e), (h), (l), Rule 11(1)(b)',
    summary:
      'Community rights including nistar, collection and disposal of Minor Forest Produce (MFP), grazing, water bodies, and habitat rights.',
  },
  CFR: {
    id: 'CFR',
    formCode: 'Form C',
    title: 'Community Forest Resource Rights (CFR)',
    plainTitle: 'Community right to protect, regenerate, conserve, and manage traditional forest areas',
    statutoryRef: 'Section 3(1)(i), Section 5, Rule 12B',
    summary:
      'Rights to protect, regenerate, conserve, or manage any community forest resource which the community has traditionally been protecting and conserving for sustainable use.',
  },
});

export const FRA_VERIFIED_REFERENCES = Object.freeze([
  {
    id: 'ref-fra-act-2006',
    title: 'The Scheduled Tribes and Other Traditional Forest Dwellers (Recognition of Forest Rights) Act, 2006',
    authority: 'Ministry of Tribal Affairs (MoTA), Government of India',
    sectionRef: 'Sections 3, 4, 5 & 6',
    sourceUrl: 'https://tribal.nic.in/FRA.aspx',
    jurisdiction: 'national',
    publicationDate: '2006-12-18',
    lastVerified: '2026-12-01',
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    verificationSchemaVersion: SOURCE_SCHEMA_VERSION,
    staleWarning: null,
    summary: 'Primary statute defining forest rights, Gram Sabha authority, and three-tier verification committees (Gram Sabha, SDLC, DLC).',
  },
  {
    id: 'ref-fra-rules-2007-2012',
    title: 'Scheduled Tribes and Other Traditional Forest Dwellers (Recognition of Forest Rights) Rules, 2007 (amended 2012)',
    authority: 'Ministry of Tribal Affairs (MoTA), Government of India',
    sectionRef: 'Rules 3, 4, 6, 8, 11, 12, 12A, 12B & 13',
    sourceUrl: 'https://tribal.nic.in/FRA.aspx',
    jurisdiction: 'national',
    publicationDate: '2007-01-01',
    lastVerified: '2026-12-01',
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    verificationSchemaVersion: SOURCE_SCHEMA_VERSION,
    staleWarning: null,
    summary: 'Prescribes FRC constitution, claim forms (A, B, C), Rule 13 evidence categories, field verification notice, and SDLC/DLC appeal timelines.',
  },
  {
    id: 'ref-mota-fra-guidelines',
    title: 'MoTA Statutory Guidelines & FAQs on Forest Rights Act Implementation',
    authority: 'Ministry of Tribal Affairs (MoTA), Government of India',
    sectionRef: 'Circulars & Operational Guidance',
    sourceUrl: 'https://tribal.nic.in/',
    jurisdiction: 'national',
    publicationDate: '2024-01-01',
    lastVerified: '2026-12-01',
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    verificationSchemaVersion: SOURCE_SCHEMA_VERSION,
    staleWarning: null,
    summary: 'Clarifies non-rejection without reasoned remand, CFR management committee powers under Section 5, and prohibition on unilateral eviction during claim pendency.',
  },
  {
    id: 'ref-cfr-mapping-guidance',
    title: 'MoTA Community Forest Resource (CFR) Mapping & Conservation Plan Guidance',
    authority: 'Ministry of Tribal Affairs (MoTA), Government of India',
    sectionRef: 'Section 3(1)(i), Section 5 & Rule 4(1)(e)',
    sourceUrl: 'https://tribal.nic.in/FRA.aspx',
    jurisdiction: 'national',
    publicationDate: '2020-06-01',
    lastVerified: '2026-12-01',
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    verificationSchemaVersion: SOURCE_SCHEMA_VERSION,
    staleWarning: null,
    summary: 'Explains community-led customary boundary mapping, CFRMC constitution, and protection of sensitive community resource maps.',
  },
]);

export const FRA_CLAIM_STAGES = Object.freeze([
  {
    id: 'stage-gram-sabha-frc',
    order: 1,
    body: 'Gram Sabha & Forest Rights Committee (FRC)',
    statutoryRef: 'Section 6(1), Rules 3, 4, 11 & 12',
    roleSummary: 'Initiates claim receipt, conducts participatory field verification with prior notice, and passes the primary community resolution.',
    keyResponsibilities: [
      'Convene open Gram Sabha with quorum (minimum half of members, at least one-third women as per Rule 4(2) / state rules) and elect 10–15 member FRC.',
      'Receive Form A (IFR), Form B (CR), and Form C (CFR) claims without charging fees.',
      'Give prior written notice to claimant and Forest/Revenue officials before field verification on site.',
      'Record verification findings, hear local objections openly, and pass a reasoned Gram Sabha resolution forwarding claims to SDLC.',
    ],
    commonPitfall: 'Passing FRC notes without a full Gram Sabha resolution or skipping written prior notice for field verification.',
    referenceId: 'ref-fra-rules-2007-2012',
  },
  {
    id: 'stage-sdlc',
    order: 2,
    body: 'Sub-Divisional Level Committee (SDLC)',
    statutoryRef: 'Section 6(2)-(3), Rules 5 & 6',
    roleSummary: 'Consolidates Gram Sabha resolutions, supplies official forest/revenue maps for verification, and hears first-level petitions.',
    keyResponsibilities: [
      'Provide forest and revenue maps and electoral/census records to Gram Sabha and FRC upon request (Rule 6(b)).',
      'Examine Gram Sabha resolutions and verify procedural compliance without substituting field findings arbitrarily.',
      'Hear petitions from persons or agencies aggrieved by Gram Sabha resolutions (filed within 60 days under Section 6(2)).',
      'Prepare sub-division Record of Forest Rights and forward to DLC; remand incomplete files to Gram Sabha with specific written reasons.',
    ],
    commonPitfall: 'Returning or holding claims without communicating written reasons and remand instructions to the Gram Sabha.',
    referenceId: 'ref-fra-act-2006',
  },
  {
    id: 'stage-dlc',
    order: 3,
    body: 'District Level Committee (DLC)',
    statutoryRef: 'Section 6(4)-(6), Rules 7 & 8',
    roleSummary: 'Takes final district-level decision on Record of Forest Rights, hears petitions against SDLC, and issues titles.',
    keyResponsibilities: [
      'Examine claims and SDLC recommendations as the final statutory decision-making authority under Section 6(6).',
      'Hear petitions against SDLC decisions (filed within 60 days under Section 6(4)) with an opportunity of being heard.',
      'Ensure IFR titles are issued jointly in the names of both spouses (or single head) and CR/CFR titles in the name of the community.',
      'Ensure no claim is rejected without a reasoned speaking order and an opportunity for the claimant/Gram Sabha to be heard (Rule 12A).',
    ],
    commonPitfall: 'Treating a DLC remand or pending petition as final rejection without checking speaking orders.',
    referenceId: 'ref-mota-fra-guidelines',
  },
  {
    id: 'stage-slmc',
    order: 4,
    body: 'State Level Monitoring Committee (SLMC)',
    statutoryRef: 'Section 6(7), Rules 9 & 10',
    roleSummary: 'Monitors district progress, reviews pendency/rejections, and issues state operational coordination directions.',
    keyResponsibilities: [
      'Devise criteria and indicators for monitoring recognition and vesting of forest rights in the state.',
      'Monitor quarterly progress reports from DLCs and address systemic pendency or improper rejections.',
      'Coordinate state-language awareness, map availability, and tribal welfare / forest department alignment.',
    ],
    commonPitfall: 'Confusing SLMC monitoring oversight with an individual appellate forum (statutory appeals lie from Gram Sabha -> SDLC -> DLC).',
    referenceId: 'ref-fra-act-2006',
  },
]);

export const EVIDENCE_CATEGORIES = Object.freeze({
  PUBLIC_DOCUMENT: 'Public / Government Records (Rule 13)',
  PHYSICAL_ORAL: 'Physical Attributes & Elder Statements (Rule 13)',
  BOUNDARY_MAP: 'Customary Boundary & Map Reference (Privacy Protected)',
  GRAM_SABHA_PROCESS: 'Gram Sabha & FRC Procedural Records',
});

export const EVIDENCE_CHECKLISTS = Object.freeze({
  IFR: [
    {
      id: 'ifr-public-doc',
      category: EVIDENCE_CATEGORIES.PUBLIC_DOCUMENT,
      label: 'Public / official records (forest settlement report, census, voter/revenue/survey extracts, or prior patta/lease)',
      plainLabel: 'Any government paper showing earlier residence or cultivation (kept local, never published)',
      ruleRef: 'Rule 13(1)(a)-(c)',
      mandatory: true,
      containsSensitiveByDefault: true,
    },
    {
      id: 'ifr-physical-oral',
      category: EVIDENCE_CATEGORIES.PHYSICAL_ORAL,
      label: 'Physical evidence (dwelling, bunding, wells, trees) or written statement of elders other than claimant',
      plainLabel: 'Physical signs on land (house, bunds, trees) or elder statements supporting use before Dec 13, 2005',
      ruleRef: 'Rule 13(1)(d)-(f)',
      mandatory: true,
      containsSensitiveByDefault: true,
    },
    {
      id: 'ifr-otfd-residency',
      category: EVIDENCE_CATEGORIES.PUBLIC_DOCUMENT,
      label: 'If OTFD: evidence of 3 generations (75 years) residence/dependence prior to Dec 13, 2005; if FDST: community status + occupation prior to Dec 13, 2005',
      plainLabel: 'Proof matching FDST or OTFD category requirements under FRA Section 2(c) / 2(o)',
      ruleRef: 'Section 2(c), 2(o) & Rule 13(1)',
      mandatory: true,
      containsSensitiveByDefault: true,
    },
    {
      id: 'ifr-frc-site-note',
      category: EVIDENCE_CATEGORIES.GRAM_SABHA_PROCESS,
      label: 'FRC field verification note with prior notice & boundary walk summary (claimant name & GPS kept redacted in shared views)',
      plainLabel: 'Field visit record signed by FRC after informing claimant and officials',
      ruleRef: 'Rule 12(1)-(3)',
      mandatory: true,
      containsSensitiveByDefault: true,
    },
    {
      id: 'ifr-gs-resolution',
      category: EVIDENCE_CATEGORIES.GRAM_SABHA_PROCESS,
      label: 'Gram Sabha resolution approving Form A claim with quorum confirmation',
      plainLabel: 'Village assembly approval record forwarding the claim to SDLC',
      ruleRef: 'Rule 4(1)(b) & Rule 11',
      mandatory: true,
      containsSensitiveByDefault: false,
    },
  ],
  CR: [
    {
      id: 'cr-customary-evidence',
      category: EVIDENCE_CATEGORIES.PHYSICAL_ORAL,
      label: 'Statements of village elders & community records describing nistar, grazing, MFP, or water-body use',
      plainLabel: 'Elder accounts and traditional records of shared village use',
      ruleRef: 'Rule 13(2)(a)-(c)',
      mandatory: true,
      containsSensitiveByDefault: true,
    },
    {
      id: 'cr-public-records',
      category: EVIDENCE_CATEGORIES.PUBLIC_DOCUMENT,
      label: 'Nistar patrak, wajib-ul-arz, forest working plan, or gazetteer extracts recognizing community use',
      plainLabel: 'Old revenue/forest records mentioning community grazing, nistar, or produce collection',
      ruleRef: 'Rule 13(2)(a)',
      mandatory: true,
      containsSensitiveByDefault: false,
    },
    {
      id: 'cr-boundary-sketch',
      category: EVIDENCE_CATEGORIES.BOUNDARY_MAP,
      label: 'Traditional landmark & area boundary description (kept unpublished by default to protect community resources)',
      plainLabel: 'Community boundary sketch using traditional landmarks (stored privately)',
      ruleRef: 'Rule 12B & Rule 13(2)',
      mandatory: true,
      containsSensitiveByDefault: true,
    },
    {
      id: 'cr-gs-resolution',
      category: EVIDENCE_CATEGORIES.GRAM_SABHA_PROCESS,
      label: 'Gram Sabha resolution approving Form B community claim with quorum & objection log',
      plainLabel: 'Gram Sabha resolution endorsing the shared community claim',
      ruleRef: 'Rule 4(1)(b) & Rule 11(1)(b)',
      mandatory: true,
      containsSensitiveByDefault: false,
    },
  ],
  CFR: [
    {
      id: 'cfr-boundary-map',
      category: EVIDENCE_CATEGORIES.BOUNDARY_MAP,
      label: 'Community-prepared CFR customary boundary map with adjoining Gram Sabha coordination notes (redacted by default)',
      plainLabel: 'Village-drawn boundary map of the traditional forest area (kept private by default)',
      ruleRef: 'Rule 12B(3) & Rule 13(2)',
      mandatory: true,
      containsSensitiveByDefault: true,
    },
    {
      id: 'cfr-conservation-evidence',
      category: EVIDENCE_CATEGORIES.PHYSICAL_ORAL,
      label: 'Historical conservation, protection, fire-line, sacred grove, or sustainable MFP management evidence',
      plainLabel: 'Records or elder statements showing how the village has protected and used the forest',
      ruleRef: 'Section 3(1)(i) & Rule 13(2)',
      mandatory: true,
      containsSensitiveByDefault: true,
    },
    {
      id: 'cfr-cfrmc-resolution',
      category: EVIDENCE_CATEGORIES.GRAM_SABHA_PROCESS,
      label: 'Gram Sabha resolution approving Form C and constituting CFR Management Committee (CFRMC) under Section 5',
      plainLabel: 'Gram Sabha approval of Form C and selection of the forest protection committee',
      ruleRef: 'Section 5 & Rule 4(1)(e)-(f)',
      mandatory: true,
      containsSensitiveByDefault: false,
    },
    {
      id: 'cfr-adjoining-notice',
      category: EVIDENCE_CATEGORIES.GRAM_SABHA_PROCESS,
      label: 'Consultation record with neighbouring Gram Sabhas where traditional boundaries overlap',
      plainLabel: 'Notes from boundary check with neighbouring villages (if applicable)',
      ruleRef: 'Rule 12B(3)',
      mandatory: false,
      containsSensitiveByDefault: true,
    },
  ],
});

export const MINUTES_AND_RESOLUTION_TEMPLATES = Object.freeze([
  {
    id: 'tpl-frc-constitution',
    title: 'Gram Sabha Resolution: Constitution of Forest Rights Committee (FRC)',
    claimTypes: ['IFR', 'CR', 'CFR'],
    ruleRef: 'Rule 3(1)-(3), FRA Rules 2007/2012',
    privacyNote: 'Records only masked representative designations and quorum count — no Aadhaar, phone numbers, or private IDs.',
    sections: [
      '1. Meeting Identification: Gram Sabha / Hamlet Code, Date, Quorum Count (confirming at least 1/2 members present and >= 1/3 women representation).',
      '2. Agenda: Election/constitution of 10–15 member Forest Rights Committee (FRC) under Rule 3.',
      '3. Composition Check: Confirm >= 2/3 Scheduled Tribe members (where ST population exists) and >= 1/3 women members.',
      '4. Resolution Text: The Gram Sabha unanimously resolves to constitute the FRC to receive, verify, and place claims before the Gram Sabha.',
    ],
  },
  {
    id: 'tpl-claim-approval',
    title: 'Gram Sabha Resolution: Claim Verification & Forwarding to SDLC (Form A / B)',
    claimTypes: ['IFR', 'CR'],
    ruleRef: 'Rule 4(1)(b), Rule 11 & Rule 12',
    privacyNote: 'Uses masked claim reference IDs (e.g., GS-IFR-004). Claimant names and plot coordinates remain private by default.',
    sections: [
      '1. Claim Batch Reference: Masked Form A / Form B reference numbers placed before Gram Sabha.',
      '2. Field Verification & Notice Check: Confirm FRC issued prior notice and recorded Rule 13 multi-source evidence.',
      '3. Objections Heard: Summary of any objections raised during the open meeting and FRC verification response.',
      '4. Resolution Decision: Gram Sabha approves/remands/defers each masked reference with written reasons for onward transmission to SDLC.',
    ],
  },
  {
    id: 'tpl-cfr-cfrmc',
    title: 'Gram Sabha Resolution: CFR Claim (Form C) & Section 5 Management Committee (CFRMC)',
    claimTypes: ['CFR'],
    ruleRef: 'Section 3(1)(i), Section 5, Rule 4(1)(e)-(f) & Rule 12B',
    privacyNote: 'Customary map coordinates and sacred/resource details are marked REDACTED in public exports by default.',
    sections: [
      '1. Customary Area Reference: Masked CFR unit label and adjoining Gram Sabha verification status.',
      '2. Conservation & Use Record: Summary of Rule 13(2) evidence of traditional protection and sustainable use.',
      '3. CFRMC Constitution: Nomination of 10–15 committee members from the Gram Sabha (with women representation) under Rule 4(1)(e).',
      '4. Resolution Text: Gram Sabha approves Form C claim and authorizes CFRMC to prepare the conservation and management plan under Section 5.',
    ],
  },
  {
    id: 'tpl-hearing-minutes',
    title: 'Gram Sabha / FRC Meeting Minutes: Objection Hearing & Remand Response',
    claimTypes: ['IFR', 'CR', 'CFR'],
    ruleRef: 'Rule 12(4)-(5) & Rule 12A',
    privacyNote: 'Never logs personal contact info, Aadhaar, or unredacted claimant names in shareable summaries.',
    sections: [
      '1. Meeting Details: Date, Gram Sabha code, presiding chair role, quorum confirmation.',
      '2. Remand / Objection Reference: SDLC/DLC remand memo reference or local objection code.',
      '3. Evidence & Site Re-verification Summary: Additional Rule 13 evidence reviewed on record.',
      '4. Action Recorded: Updated status, follow-up hearing date, and masked attestation markers.',
    ],
  },
]);

export const WORKSPACE_ROLES = Object.freeze({
  PUBLIC_VISITOR: {
    id: 'PUBLIC_VISITOR',
    label: 'Public / Educational Visitor',
    description: 'Read-only access to educational stages, verified references, glossary, and redacted public summaries.',
  },
  COMMUNITY_MEMBER: {
    id: 'COMMUNITY_MEMBER',
    label: 'Community / Gram Sabha Member',
    description: 'Can work through evidence checklists and private preparation notes with local consent.',
  },
  FRC_SECRETARY: {
    id: 'FRC_SECRETARY',
    label: 'FRC Member / Secretary',
    description: 'Can draft minutes/resolutions, log objections/hearings/submissions, and export redacted packs.',
  },
  GRAM_SABHA_COORDINATOR: {
    id: 'GRAM_SABHA_COORDINATOR',
    label: 'Gram Sabha Coordinator',
    description: 'Can mark community resolutions as community-approved and manage explicit record consent controls.',
  },
  REVIEWER_ADMIN: {
    id: 'REVIEWER_ADMIN',
    label: 'Authorized Reviewer / Archivist',
    description: 'Can inspect access audit logs and verify/resolve reference governance entries.',
  },
});

export const WORKSPACE_PERMISSIONS = Object.freeze({
  'fra.guidance.read': ['PUBLIC_VISITOR', 'COMMUNITY_MEMBER', 'FRC_SECRETARY', 'GRAM_SABHA_COORDINATOR', 'REVIEWER_ADMIN'],
  'fra.checklist.edit': ['COMMUNITY_MEMBER', 'FRC_SECRETARY', 'GRAM_SABHA_COORDINATOR'],
  'fra.minutes.draft': ['FRC_SECRETARY', 'GRAM_SABHA_COORDINATOR'],
  'fra.minutes.approve': ['GRAM_SABHA_COORDINATOR'],
  'fra.tracker.write': ['COMMUNITY_MEMBER', 'FRC_SECRETARY', 'GRAM_SABHA_COORDINATOR'],
  'fra.consent.manage': ['GRAM_SABHA_COORDINATOR', 'REVIEWER_ADMIN'],
  'fra.records.readPrivate': ['COMMUNITY_MEMBER', 'FRC_SECRETARY', 'GRAM_SABHA_COORDINATOR', 'REVIEWER_ADMIN'],
  'fra.export.redacted': ['COMMUNITY_MEMBER', 'FRC_SECRETARY', 'GRAM_SABHA_COORDINATOR', 'REVIEWER_ADMIN'],
  'fra.export.unredacted': ['GRAM_SABHA_COORDINATOR', 'REVIEWER_ADMIN'],
  'fra.audit.read': ['REVIEWER_ADMIN'],
});

export const OBJECTION_STATUSES = Object.freeze([
  'OPEN',
  'UNDER_FRC_VERIFICATION',
  'HEARD_AT_GRAM_SABHA',
  'FORWARDED_TO_SDLC',
  'RESOLVED',
]);

export const HEARING_BODIES = Object.freeze([
  'GRAM_SABHA_FRC',
  'SDLC',
  'DLC',
]);

export const SUBMISSION_STATUSES = Object.freeze([
  'DRAFT_LOCAL',
  'SUBMITTED_TO_FRC',
  'FORWARDED_TO_SDLC',
  'FORWARDED_TO_DLC',
  'REMANDED_FOR_CLARIFICATION',
]);

export const FRA_TERMINOLOGY_GLOSSARY = Object.freeze([
  {
    id: 'term-gram-sabha',
    term: 'Gram Sabha',
    acronym: 'GS',
    plainDefinition: 'The village/hamlet assembly of all adult voters that initiates, verifies, and passes resolutions on IFR, CR, and CFR claims.',
    statutoryRef: 'Section 2(g) & Section 6(1), FRA 2006',
    sourceUrl: 'https://tribal.nic.in/FRA.aspx',
    lastVerified: '2026-12-01',
  },
  {
    id: 'term-frc',
    term: 'Forest Rights Committee (FRC)',
    acronym: 'FRC',
    plainDefinition: 'A 10–15 member committee elected by the Gram Sabha to receive claims, conduct field verification with prior notice, and prepare findings.',
    statutoryRef: 'Rule 3 & Rule 12, FRA Rules 2007/2012',
    sourceUrl: 'https://tribal.nic.in/FRA.aspx',
    lastVerified: '2026-12-01',
  },
  {
    id: 'term-sdlc',
    term: 'Sub-Divisional Level Committee (SDLC)',
    acronym: 'SDLC',
    plainDefinition: 'Sub-division committee that supplies maps/records, checks Gram Sabha resolutions, hears petitions under Sec. 6(2), and forwards to DLC.',
    statutoryRef: 'Section 6(2)-(3) & Rule 5-6, FRA 2006',
    sourceUrl: 'https://tribal.nic.in/FRA.aspx',
    lastVerified: '2026-12-01',
  },
  {
    id: 'term-dlc',
    term: 'District Level Committee (DLC)',
    acronym: 'DLC',
    plainDefinition: 'Final district-level statutory committee that approves the Record of Forest Rights, hears appeals against SDLC, and issues titles.',
    statutoryRef: 'Section 6(4)-(6) & Rule 7-8, FRA 2006',
    sourceUrl: 'https://tribal.nic.in/FRA.aspx',
    lastVerified: '2026-12-01',
  },
  {
    id: 'term-cfrmc',
    term: 'Community Forest Resource Management Committee (CFRMC)',
    acronym: 'CFRMC',
    plainDefinition: 'Committee constituted by the Gram Sabha under Section 5 / Rule 4(1)(e) to protect wildlife, forest, and biodiversity within CFR areas.',
    statutoryRef: 'Section 5 & Rule 4(1)(e)-(f), FRA Rules 2012',
    sourceUrl: 'https://tribal.nic.in/FRA.aspx',
    lastVerified: '2026-12-01',
  },
  {
    id: 'term-ifr',
    term: 'Individual Forest Rights (IFR — Form A)',
    acronym: 'IFR',
    plainDefinition: 'Right to hold and live in forest land under individual or common occupation for habitation or self-cultivation for livelihood.',
    statutoryRef: 'Section 3(1)(a) & Rule 11(1)(a)',
    sourceUrl: 'https://tribal.nic.in/FRA.aspx',
    lastVerified: '2026-12-01',
  },
  {
    id: 'term-cr',
    term: 'Community Rights (CR — Form B)',
    acronym: 'CR',
    plainDefinition: 'Shared village rights such as nistar, grazing, fishing/water bodies, and collection/sale of Minor Forest Produce (MFP).',
    statutoryRef: 'Section 3(1)(b)-(e) & Rule 11(1)(b)',
    sourceUrl: 'https://tribal.nic.in/FRA.aspx',
    lastVerified: '2026-12-01',
  },
  {
    id: 'term-cfr',
    term: 'Community Forest Resource Rights (CFR — Form C)',
    acronym: 'CFR',
    plainDefinition: 'Right of a community to protect, regenerate, conserve, and manage customary community forest resources.',
    statutoryRef: 'Section 3(1)(i) & Rule 12B',
    sourceUrl: 'https://tribal.nic.in/FRA.aspx',
    lastVerified: '2026-12-01',
  },
  {
    id: 'term-fdst-otfd',
    term: 'FDST & OTFD',
    acronym: 'FDST / OTFD',
    plainDefinition: 'Forest Dwelling Scheduled Tribes (residing primarily in and depending on forests before 13 Dec 2005) and Other Traditional Forest Dwellers (3 generations / 75 years prior to 13 Dec 2005).',
    statutoryRef: 'Section 2(c) & Section 2(o), FRA 2006',
    sourceUrl: 'https://tribal.nic.in/FRA.aspx',
    lastVerified: '2026-12-01',
  },
  {
    id: 'term-rule-13',
    term: 'Rule 13 Multi-Source Evidence',
    acronym: 'Rule 13',
    plainDefinition: 'Recognizes public records, physical attributes, elder statements, and community records without requiring satellite maps alone.',
    statutoryRef: 'Rule 13(1)-(3), FRA Rules 2007/2012',
    sourceUrl: 'https://tribal.nic.in/FRA.aspx',
    lastVerified: '2026-12-01',
  },
  {
    id: 'term-mfp',
    term: 'Minor Forest Produce (MFP)',
    acronym: 'MFP',
    plainDefinition: 'Non-timber forest produce of plant origin including bamboo, brushwood, tendu/kendu leaves, honey, wax, and medicinal plants.',
    statutoryRef: 'Section 2(i) & Section 3(1)(c), FRA 2006',
    sourceUrl: 'https://tribal.nic.in/FRA.aspx',
    lastVerified: '2026-12-01',
  },
  {
    id: 'term-remand',
    term: 'Speaking Order & Remand',
    acronym: 'Remand',
    plainDefinition: 'Written, reasoned return of a claim by SDLC or DLC to the Gram Sabha for clarification rather than summary rejection without hearing.',
    statutoryRef: 'Rule 12A(1)-(11), FRA Amendment Rules 2012',
    sourceUrl: 'https://tribal.nic.in/FRA.aspx',
    lastVerified: '2026-12-01',
  },
]);

export const STATE_LANGUAGE_HOOKS = Object.freeze({
  // Central / National level rules (MoTA, GoI)
  National: {
    state: 'National / Central',
    stateLanguageCode: 'en',
    stateLanguageLabel: 'English',
    authorityScope: 'central',
    nodalDepartment: 'Ministry of Tribal Affairs (MoTA), Government of India',
    statePortalUrl: 'https://tribal.nic.in/',
    lastVerified: '2026-12-01',
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    localTerms: {
      gramSabha: 'Gram Sabha',
      frc: 'Forest Rights Committee (FRC)',
      title: 'Title / Patta',
      nistar: 'Nistar / Customary Rights',
    },
    operationalHook: 'Central FRA Act, Rules, and MoTA guidelines apply across all states. State-specific variations are noted in local procedures.',
  },
  // State-level hooks with district granularity
  Odisha: {
    state: 'Odisha',
    stateLanguageCode: 'or',
    stateLanguageLabel: 'Odia (ଓଡ଼ିଆ)',
    authorityScope: 'state',
    nodalDepartment: 'ST & SC Development, Minorities & Backward Classes Welfare Department, Odisha',
    statePortalUrl: 'https://stsc.odisha.gov.in/',
    districtHooks: {
      khordha: {
        district: 'Khordha',
        localTerms: {
          gramSabha: 'Palli Sabha / Gram Sabha (ପଲ୍ଲୀ ସଭା / ଗ୍ରାମ ସଭା)',
          frc: 'Forest Rights Committee / Bana Adhikar Committee (ବନ ଅଧିକାର କମିଟି)',
          title: 'Record of Rights / Patta (ପଟ୍ଟା)',
          nistar: 'Gramya Jungle / Nistar (ଗ୍ରାମ୍ୟ ଜଙ୍ଗଲ)',
        },
        operationalHook: 'Odisha operational practice recognizes Palli Sabha / hamlet-level Gram Sabha units in Scheduled and non-Scheduled areas for Form A, B & C preparation.',
      },
      cuttack: {
        district: 'Cuttack',
        localTerms: {
          gramSabha: 'Palli Sabha / Gram Sabha (ପଲ୍ଲୀ ସଭା / ଗ୍ରାମ ସଭା)',
          frc: 'Forest Rights Committee / Bana Adhikar Committee (ବନ ଅଧିକାର କମିଟି)',
          title: 'Record of Rights / Patta (ପଟ୍ଟା)',
          nistar: 'Gramya Jungle / Nistar (ଗ୍ରାମ୍ୟ ଜଙ୍ଗଲ)',
        },
        operationalHook: 'Cuttack district follows state-level FRA procedures with additional hamlet-level Gram Sabha units for claims in riverine areas.',
      },
    },
    lastVerified: '2026-12-01',
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    localTerms: {
      gramSabha: 'Palli Sabha / Gram Sabha (ପଲ୍ଲୀ ସଭା / ଗ୍ରାମ ସଭା)',
      frc: 'Forest Rights Committee / Bana Adhikar Committee (ବନ ଅଧିକାର କମିଟି)',
      title: 'Record of Rights / Patta (ପ�୍ଟା)',
      nistar: 'Gramya Jungle / Nistar (ଗ୍ରାମ୍ୟ ଜଙ୍ଗଲ)',
    },
    operationalHook: 'Odisha operational practice recognizes Palli Sabha / hamlet-level Gram Sabha units in Scheduled and non-Scheduled areas for Form A, B & C preparation.',
  },
  Jharkhand: {
    state: 'Jharkhand',
    stateLanguageCode: 'hi',
    stateLanguageLabel: 'Hindi / Regional (हिन्दी / संताली / मुंडारी / हो)',
    authorityScope: 'state',
    nodalDepartment: 'Department of Scheduled Tribe, Scheduled Caste, Minority and Backward Class Welfare, Jharkhand',
    statePortalUrl: 'https://www.jharkhand.gov.in/',
    districtHooks: {
      ranchi: {
        district: 'Ranchi',
        localTerms: {
          gramSabha: 'Gram Sabha / Tola Sabha (ग्राम सभा / टोला सभा)',
          frc: 'Van Adhikar Samiti (वन अधिकार समिति)',
          title: 'Van Patta / Adhikar Patra (वन पट्टा)',
          nistar: 'Khuntkatti / Mundari / Nistor Records (खूंटकट्टी / निस्तार)',
        },
        operationalHook: 'Verify traditional Khuntkatti / Bhumihari / survey records alongside Gram Sabha elder statements and FRC site verification notes.',
      },
      jamshedpur: {
        district: 'East Singhbhum',
        localTerms: {
          gramSabha: 'Gram Sabha / Tola Sabha (ग्राम सभा / टोला सभा)',
          frc: 'Van Adhikar Samiti (वन अधिकार समिति)',
          title: 'Van Patta / Adhikar Patra (वन पट्टा)',
          nistar: 'Khuntkatti / Mundari / Nistor Records (खूंटकट्टी / निस्तार)',
        },
        operationalHook: 'East Singhbhum district has specific procedures for mineral-rich area claims alongside tribal forest rights.',
      },
    },
    lastVerified: '2026-12-01',
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    localTerms: {
      gramSabha: 'Gram Sabha / Tola Sabha (ग्राम सभा / टोला सभा)',
      frc: 'Van Adhikar Samiti (वन अधिकार समिति)',
      title: 'Van Patta / Adhikar Patra (वन पट्टा)',
      nistar: 'Khuntkatti / Mundari / Nistar Records (खूंटकट्टी / निस्तार)',
    },
    operationalHook: 'Verify traditional Khuntkatti / Bhumihari / survey records alongside Gram Sabha elder statements and FRC site verification notes.',
  },
  'Madhya Pradesh': {
    state: 'Madhya Pradesh',
    stateLanguageCode: 'hi',
    stateLanguageLabel: 'Hindi (हिन्दी)',
    authorityScope: 'state',
    nodalDepartment: 'Tribal Affairs Department, Madhya Pradesh (Van Mitra)',
    statePortalUrl: 'https://tribal.mp.gov.in/',
    lastVerified: '2026-12-01',
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    localTerms: {
      gramSabha: 'Gram Sabha (ग्राम सभा)',
      frc: 'Van Adhikar Samiti (वन अधिकार समिति)',
      title: 'Van Adhikar Patra (वन अधिकार पत्र)',
      nistar: 'Nistar Patrak / Wajib-ul-Arz (निस्तार पत्रक)',
    },
    operationalHook: 'Keep local physical verification records and Gram Sabha resolution minutes synchronized before any portal entry.',
  },
  Chhattisgarh: {
    state: 'Chhattisgarh',
    stateLanguageCode: 'hi',
    stateLanguageLabel: 'Hindi / Chhattisgarhi (हिन्दी / छत्तीसगढ़ी)',
    authorityScope: 'state',
    nodalDepartment: 'Tribal & Scheduled Caste Development Department, Chhattisgarh',
    statePortalUrl: 'https://tribal.cg.gov.in/',
    lastVerified: '2026-12-01',
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    localTerms: {
      gramSabha: 'Gram Sabha (ग्राम सभा)',
      frc: 'Van Adhikar Samiti (वन अधिकार समिति)',
      title: 'Van Adhikar Patra (वन अधिकार पत्र)',
      nistar: 'Nistar Patrak / Devgudi (निस्तार पत्रक)',
    },
    operationalHook: 'For CFR claims (Form C), constitute the CFRMC under Section 5 alongside the Gram Sabha resolution approving the customary boundary.',
  },
  Maharashtra: {
    state: 'Maharashtra',
    stateLanguageCode: 'mr',
    stateLanguageLabel: 'Marathi (मराठी)',
    authorityScope: 'state',
    nodalDepartment: 'Tribal Development Department, Maharashtra',
    statePortalUrl: 'https://tribal.maharashtra.gov.in/',
    lastVerified: '2026-12-01',
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    localTerms: {
      gramSabha: 'Gram Sabha / Pada Sabha (ग्रामसभा / पाडा सभा)',
      frc: 'Van Hakk Samiti (वन हक्क समिती)',
      title: 'Van Patta / 7/12 Entry (वन पट्टा / ७/१२ नोंद)',
      nistar: 'Nistar / Gairan / Gaothan (निस्तार / गायराण)',
    },
    operationalHook: 'PESA / hamlet-level Gram Sabha resolutions and CFR management committees are documented in Marathi with local quorum records.',
  },
  'West Bengal': {
    state: 'West Bengal',
    stateLanguageCode: 'bn',
    stateLanguageLabel: 'Bengali (বাংলা)',
    authorityScope: 'state',
    nodalDepartment: 'Backward Classes Welfare & Tribal Development Department, West Bengal',
    statePortalUrl: 'https://adibasikalyan.gov.in/',
    lastVerified: '2026-12-01',
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    localTerms: {
      gramSabha: 'Gram Sansad / Gram Sabha (গ্রাম সংসদ / গ্রাম সভা)',
      frc: 'Bon Adhikar Committee (বন অধিকার কমিটি)',
      title: 'Forest Rights Patta (বন অধিকার পাট্টা)',
      nistar: 'Prathagat Bon Byabohar (প্রথাগত বন ব্যবহার)',
    },
    operationalHook: 'Check state notifications on Gram Sansad / Gram Sabha level verification and keep claimant and map records private locally.',
  },
  'Tamil Nadu': {
    state: 'Tamil Nadu',
    stateLanguageCode: 'ta',
    stateLanguageLabel: 'Tamil (தமிழ்)',
    authorityScope: 'state',
    nodalDepartment: 'Adi Dravidar and Tribal Welfare Department, Tamil Nadu',
    statePortalUrl: 'https://www.tn.gov.in/',
    lastVerified: '2026-12-01',
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    localTerms: {
      gramSabha: 'Gram Sabha / Oor Sabha (கிராம சபை)',
      frc: 'Vanavasi Urimai Kuzhu (வன உரிமை குழு)',
      title: 'Forest Rights Title / Patta (வன உரிமை பட்டா)',
      nistar: 'Marabu Vazhi Vanapayirchi (மரபு வழி வனப்பயிர்சி)',
    },
    operationalHook: 'Ensure Gram Sabha quorum and FRC verification notices are documented with regional-language summaries.',
  },
});

// Central rules (MoTA, Government of India - applicable across all states)
export const CENTRAL_RULES = Object.freeze({
  FRA_ACT_2006: {
    id: 'central-fra-act-2006',
    title: 'The Scheduled Tribes and Other Traditional Forest Dwellers (Recognition of Forest Rights) Act, 2006',
    authority: 'Ministry of Tribal Affairs (MoTA), Government of India',
    jurisdiction: 'national',
    effectiveDate: '2006-12-18',
    lastVerified: '2026-12-01',
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    sourceUrl: 'https://tribal.nic.in/FRA.aspx',
    summary:
      'Primary statute defining forest rights, Gram Sabha authority, and three-tier verification committees (Gram Sabha, SDLC, DLC).',
    description: 'The FRA 2006 vests forest rights in forest-dwelling communities and individuals. Establishes the legal framework for claim filing, verification, and title issuance.',
  },
  FRA_RULES_2007_2012: {
    id: 'central-fr-rules-2007-2012',
    title: 'Scheduled Tribes and Other Traditional Forest Dwellers (Recognition of Forest Rights) Rules, 2007 (amended 2012)',
    authority: 'Ministry of Tribal Affairs (MoTA), Government of India',
    jurisdiction: 'national',
    effectiveDate: '2007-01-01',
    lastVerified: '2026-12-01',
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    sourceUrl: 'https://tribal.nic.in/FRA.aspx',
    summary:
      'Prescribes FRC constitution, claim forms (A, B, C), Rule 13 evidence categories, field verification notice, and SDLC/DLC appeal timelines.',
    description: 'The FRA Rules 2007/2012 detail the procedural implementation of the FRA 2006, including forms, evidence categories, verification processes, and appeal mechanisms.',
  },
  MOTA_GUIDELINES: {
    id: 'central-mota-guidelines',
    title: 'MoTA Statutory Guidelines & FAQs on Forest Rights Act Implementation',
    authority: 'Ministry of Tribal Affairs (MoTA), Government of India',
    jurisdiction: 'national',
    effectiveDate: '2024-01-01',
    lastVerified: '2026-12-01',
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    sourceUrl: 'https://tribal.nic.in/',
    summary:
      'Clarifies non-rejection without reasoned remand, CFR management committee powers under Section 5, and prohibition on unilateral eviction during claim pendency.',
    description: 'MoTA circulars and operational guidance clarifying implementation frequently asked questions, procedural safeguards, and community rights protections.',
  },
  CFR_MAPPING_GUIDANCE: {
    id: 'central-cfr-mapping-guidance',
    title: 'MoTA Community Forest Resource (CFR) Mapping & Conservation Plan Guidance',
    authority: 'Ministry of Tribal Affairs (MoTA), Government of India',
    jurisdiction: 'national',
    effectiveDate: '2020-06-01',
    lastVerified: '2026-12-01',
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    sourceUrl: 'https://tribal.nic.in/FRA.aspx',
    summary:
      'Explains community-led customary boundary mapping, CFRMC constitution, and protection of sensitive community resource maps.',
    description: 'Guidance on community-based CFR boundary mapping, Conservation and Management Committee (CFRMC) formation, and protection of resource maps from public disclosure.',
  },
});

// State-level rules (per state/UT)
export const STATE_RULES = Object.freeze({
  Odisha: {
    state: 'Odisha',
    authorityScope: 'state',
    jurisdiction: 'state',
    effectiveDate: '2023-04-01',
    lastVerified: '2026-12-01',
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    rules: [
      {
        id: 'odisha-form-a-procedure',
        title: 'Odisha Procedure for Form A (IFR) Claims',
        ruleRef: 'Rule 11(1)(a), Odisha FRA Implementation Guidelines',
        effectiveDate: '2023-04-01',
        description:
          'State-specific procedure for individual forest rights claims including documentation requirements and Gram Sabha conduct.',
      },
      {
        id: 'odisha-form-b-procedure',
        title: 'Odisha Procedure for Form B (CR) Claims',
        ruleRef: 'Rule 11(1)(b), Odisha FRA Implementation Guidelines',
        effectiveDate: '2023-04-01',
        description:
          'State-specific procedure for community rights claims including nistar, grazing, and MFP collection rights.',
      },
      {
        id: 'odisha-cfr-procedure',
        title: 'Odisha Procedure for Form C (CFR) Claims',
        ruleRef: 'Rule 12B, Odisha FRA Implementation Guidelines',
        effectiveDate: '2023-04-01',
        description:
          'State-specific procedure for community forest resource rights including boundary mapping and CFRMC constitution.',
      },
    ],
  },
  Jharkhand: {
    state: 'Jharkhand',
    authorityScope: 'state',
    jurisdiction: 'state',
    effectiveDate: '2023-03-15',
    lastVerified: '2026-12-01',
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    rules: [
      {
        id: 'jharkhand-form-a-procedure',
        title: 'Jharkhand Procedure for Form A (IFR) Claims',
        ruleRef: 'Rule 11(1)(a), Jharkhand FRA Implementation Guidelines',
        effectiveDate: '2023-03-15',
        description:
          'State-specific procedure for individual forest rights claims with Khuntkatti and survey record integration.',
      },
      {
        id: 'jharkhand-form-b-procedure',
        title: 'Jharkhand Procedure for Form B (CR) Claims',
        ruleRef: 'Rule 11(1)(b), Jharkhand FRA Implementation Guidelines',
        effectiveDate: '2023-03-15',
        description:
          'State-specific procedure for community rights claims including traditional land use patterns.',
      },
    ],
  },
  'Madhya Pradesh': {
    state: 'Madhya Pradesh',
    authorityScope: 'state',
    jurisdiction: 'state',
    effectiveDate: '2023-05-01',
    lastVerified: '2026-12-01',
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    rules: [
      {
        id: 'mp-form-a-procedure',
        title: 'Madhya Pradesh Procedure for Form A (IFR) Claims',
        ruleRef: 'Rule 11(1)(a), MP FRA Implementation Guidelines',
        effectiveDate: '2023-05-01',
        description:
          'State-specific procedure for individual claims with Van Mitra department coordination.',
      },
    ],
  },
  Chhattisgarh: {
    state: 'Chhattisgarh',
    authorityScope: 'state',
    jurisdiction: 'state',
    effectiveDate: '2023-06-01',
    lastVerified: '2026-12-01',
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    rules: [
      {
        id: 'cg-form-c-procedure',
        title: 'Chhattisgarh Procedure for Form C (CFR) Claims',
        ruleRef: 'Rule 12B, Chhattisgarh FRA Implementation Guidelines',
        effectiveDate: '2023-06-01',
        description:
          'State-specific CFR procedure including CFRMC constitution alongside Gram Sabha resolution.',
      },
    ],
  },
  Maharashtra: {
    state: 'Maharashtra',
    authorityScope: 'state',
    jurisdiction: 'state',
    effectiveDate: '2023-07-01',
    lastVerified: '2026-12-01',
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    rules: [
      {
        id: 'maharashtra-form-a-procedure',
        title: 'Maharashtra Procedure for Form A (IFR) Claims',
        ruleRef: 'Rule 11(1)(a), Maharashtra FRA Implementation Guidelines',
        effectiveDate: '2023-07-01',
        description:
          'State-specific procedure with PESA hamlet-level Gram Sabha requirements.',
      },
    ],
  },
  'West Bengal': {
    state: 'West Bengal',
    authorityScope: 'state',
    jurisdiction: 'state',
    effectiveDate: '2023-08-01',
    lastVerified: '2026-12-01',
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    rules: [
      {
        id: 'wb-form-b-procedure',
        title: 'West Bengal Procedure for Form B (CR) Claims',
        ruleRef: 'Rule 11(1)(b), West Bengal FRA Implementation Guidelines',
        effectiveDate: '2023-08-01',
        description:
          'State-specific procedure with Gram Sansad level verification.',
      },
    ],
  },
  'Tamil Nadu': {
    state: 'Tamil Nadu',
    authorityScope: 'state',
    jurisdiction: 'state',
    effectiveDate: '2023-09-01',
    lastVerified: '2026-12-01',
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    rules: [
      {
        id: 'tn-form-a-procedure',
        title: 'Tamil Nadu Procedure for Form A (IFR) Claims',
        ruleRef: 'Rule 11(1)(a), Tamil Nadu FRA Implementation Guidelines',
        effectiveDate: '2023-09-01',
        description:
          'State-specific procedure with regional language documentation requirements.',
      },
    ],
  },
});

// Local procedures (gram sabha, hamlet-level, village-level)
export const LOCAL_PROCEDURES = Object.freeze({
  gramSabhaResolution: {
    id: 'local-gram-sabha-resolution',
    title: 'Gram Sabha Resolution Template',
    authorityScope: 'local',
    jurisdiction: 'local',
    effectiveDate: '2024-01-01',
    lastVerified: '2026-12-01',
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    sourceUrl: 'https://tribal.nic.in/FRA.aspx',
    summary:
      'Template for Gram Sabha resolutions approving IFR, CR, and CFR claims with quorum confirmation and objection handling.',
    description:
      'Local-level procedure for conducting Gram Sabha meetings, recording resolutions, and forwarding claims to SDLC. Includes quorum verification (≥ half members, ≥ one-third women), objection handling, and masked reference tracking.',
  },
  frcFieldVerification: {
    id: 'local-frc-field-verification',
    title: 'FRC Field Verification Procedure',
    authorityScope: 'local',
    jurisdiction: 'local',
    effectiveDate: '2024-01-01',
    lastVerified: '2026-12-01',
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    sourceUrl: 'https://tribal.nic.in/FRA.aspx',
    summary:
      'Procedural guidance for Forest Rights Committee field verification with prior notice to claimants and officials.',
    description:
      'FRC-conducted site visits with prior written notice to claimants and forest/revenue officials, boundary walks, evidence recording, and verification findings documentation.',
  },
  cfrmcConstitution: {
    id: 'local-cfrmc-constitution',
    title: 'CFRMC Constitution under Section 5',
    authorityScope: 'local',
    jurisdiction: 'local',
    effectiveDate: '2024-01-01',
    lastVerified: '2026-12-01',
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    sourceUrl: 'https://tribal.nic.in/FRA.aspx',
    summary:
      'Procedure for constituting Community Forest Resource Management Committee under Section 5 and Rule 4(1)(e)-(f).',
    description:
      'Gram Sabha-nominated committee of 10-15 members with women representation to protect, regenerate, conserve, and manage designated CFR areas.',
  },
});

export const WORKSPACE_TRANSLATIONS = Object.freeze({
  en: {
    pageTitle: 'Forest Rights Act Claim Evidence & Gram Sabha Resolution Workspace',
    pageSubtitle:
      'Privacy-conscious preparation workspace for Individual (IFR), Community (CR), and Community Forest Resource (CFR) claims under FRA 2006.',
    educationalBadge: 'Educational Preparation Only — Not Official Claim Submission',
    offlineBanner: 'Offline Ready Mode: All references, checklists, templates, and redacted exports work without internet connectivity.',
    tabs: {
      stages: 'Claim Stages & Roles',
      checklists: 'Evidence Checklists',
      templates: 'Minutes & Resolutions',
      tracker: 'Objections & Hearings',
      consent: 'Consent & Access Control',
      glossary: 'Glossary & Offline Export',
    },
    roleLabel: 'Active Workspace Role',
    stateLabel: 'State / UT Hook',
    languageLabel: 'Interface Language',
    plainLanguageLabel: 'Plain-Language Mode',
    lowBandwidthLabel: 'Low-Bandwidth / Offline Mode',
  },
  hi: {
    pageTitle: 'वन अधिकार अधिनियम दावा साक्ष्य एवं ग्राम सभा प्रस्ताव कार्यक्षेत्र',
    pageSubtitle:
      'वन अधिकार अधिनियम 2006 के अंतर्गत व्यक्तिगत (IFR), सामुदायिक (CR) और सामुदायिक वन संसाधन (CFR) दावों की गोपनीयता-सुरक्षित तैयारी।',
    educationalBadge: 'केवल शैक्षणिक तैयारी — आधिकारिक दावा जमा पोर्टल नहीं',
    offlineBanner: 'ऑफ़लाइन तैयार मोड: संदर्भ, जाँच-सूची, प्रारूप और गोपनीय निर्यात बिना इंटरनेट के कार्य करते हैं।',
    tabs: {
      stages: 'दावा चरण और भूमिकाएँ',
      checklists: 'साक्ष्य जाँच-सूची',
      templates: 'कार्यवृत्त और प्रस्ताव',
      tracker: 'आपत्तियाँ और सुनवाई',
      consent: 'सहमति और पहुँच नियंत्रण',
      glossary: 'शब्दावली और ऑफ़लाइन निर्यात',
    },
    roleLabel: 'सक्रिय कार्यक्षेत्र भूमिका',
    stateLabel: 'राज्य / केंद्र शासित प्रदेश हुक',
    languageLabel: 'इंटरफ़ेस भाषा',
    plainLanguageLabel: 'सरल भाषा मोड',
    lowBandwidthLabel: 'लो-बैंडविड्थ / ऑफ़लाइन मोड',
  },
  bn: {
    pageTitle: 'বন অধিকার আইন দাবি প্রমাণ ও গ্রাম সভা প্রস্তাবনা কর্মক্ষেত্র',
    pageSubtitle:
      'বন অধিকার আইন ২০০৬-এর অধীনে ব্যক্তিগত (IFR), সমষ্টিগত (CR) এবং সমষ্টিগত বনসম্পদ (CFR) দাবির গোপনীয়তা-সুরক্ষিত প্রস্তুতি।',
    educationalBadge: 'কেবল শিক্ষামূলক প্রস্তুতি — সরকারি দাবি দাখিল পোর্টাল নয়',
    offlineBanner: 'অফলাইন প্রস্তুত মোড: নির্দেশিকা, চেকলিস্ট, খসড়া ও সংরক্ষিত রপ্তানি ইন্টারনেট ছাড়াই কাজ করে।',
    tabs: {
      stages: 'দাবির ধাপ ও ভূমিকা',
      checklists: 'প্রমাণ চেকলিস্ট',
      templates: 'কার্যবিবরণী ও প্রস্তাব',
      tracker: 'আপত্তি ও শুনানি',
      consent: 'সম্মতি ও প্রবেশাধিকার',
      glossary: 'শব্দকোষ ও অফলাইন রপ্তানি',
    },
    roleLabel: 'সক্রিয় ভূমিকা',
    stateLabel: 'রাজ্য / কেন্দ্রশাসিত অঞ্চল হুক',
    languageLabel: 'ভাষা নির্বাচন',
    plainLanguageLabel: 'সহজ ভাষা মোড',
    lowBandwidthLabel: 'লো-ব্যান্ডউইথ / অফলাইন মোড',
  },
  ta: {
    pageTitle: 'வன உரிமைச் சட்டம் கோரிக்கை ஆதாரம் & கிராம சபை தீர்மான பணித்தளம்',
    pageSubtitle:
      'வன உரிமைச் சட்டம் 2006 கீழ் தனிநபர் (IFR), சமூக (CR) மற்றும் சமூக வன வள (CFR) கோரிக்கைகளுக்கான தனியுரிமை-பாதுகாப்பான தயாரிப்பு.',
    educationalBadge: 'கல்வித் தயாரிப்பு மட்டுமே — அதிகாரப்பூர்வ கோரிக்கை சமர்ப்பிப்பு அல்ல',
    offlineBanner: 'ஆஃப்லைன் தயார் நிலை: வழிகாட்டிகள், சரிபார்ப்புப் பட்டியல்கள், மாதிரிகள் மற்றும் மறைக்கப்பட்ட ஏற்றுமதி இணையமின்றி இயங்கும்.',
    tabs: {
      stages: 'கோரிக்கை நிலைகள் & பொறுப்புகள்',
      checklists: 'ஆதார சரிபார்ப்புப் பட்டியல்',
      templates: 'கூட்டக் குறிப்புகள் & தீர்மானங்கள்',
      tracker: 'ஆட்சேபனைகள் & விசாரணைகள்',
      consent: 'சம்மதம் & அணுகல் கட்டுப்பாடு',
      glossary: 'சொற்களஞ்சியம் & ஆஃப்லைன் ஏற்றுமதி',
    },
    roleLabel: 'செயலில் உள்ள பொறுப்பு',
    stateLabel: 'மாநிலம் / யூனியன் பிரதேசம்',
    languageLabel: 'மொழி',
    plainLanguageLabel: 'எளிய மொழி நிலை',
    lowBandwidthLabel: 'குறைந்த அலைவரிசை / ஆஃப்லைன் நிலை',
  },
});
