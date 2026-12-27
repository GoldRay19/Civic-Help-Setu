/**
 * @file catalog.js
 * @description Strictly separated authoritative source records and editorial explanations
 * for the Forest Rights Claim Community Hearing and Decision Record Preparation Workspace (#6205).
 *
 * Provenance rules:
 * - AUTHORITATIVE_SOURCES holds structured source metadata only (jurisdiction, URL, dates,
 *   verification status, and supersession/correction links).
 * - EDITORIAL_EXPLANATIONS holds plain-language procedural explanations that reference
 *   source IDs explicitly. Never present an unverified or stale rule as current.
 * - Unverified state-specific gazette dates are left explicitly null or flagged for
 *   editorial review rather than fabricated.
 */

export const CATALOG_SCHEMA_VERSION = '1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-27';
export const DEFAULT_REVIEW_THRESHOLD_DAYS = 180;

export const NON_OFFICIAL_DISCLAIMER =
  'Educational & Local Preparation Workspace Only: This workspace explains Forest Rights Act, 2006 procedures using separated source records and plain-language notes. It is NOT an official Ministry of Tribal Affairs (MoTA), State Nodal Department, Gram Sabha, FRC, SDLC, or DLC portal, does NOT submit claims, does NOT verify eligibility, and does NOT provide legal advice.';

export const PRIVACY_GUARDRAIL_NOTICE =
  'Privacy & Community-Safety Safeguard: Never enter claimant names, Aadhaar, PAN, Voter ID, phone numbers, email addresses, bank details, GPS coordinates, compartment/beat numbers, or sacred-grove/sensitive locations. Record only masked reference codes, milestone dates, and non-sensitive procedural notes. Nothing entered here is uploaded to any server.';

export const CLAIM_STAGES = Object.freeze([
  {
    id: 'SUBMISSION',
    order: 1,
    label: 'Claim Submission',
    plainLabel: 'Step 1: Handing in the claim form & getting a receipt',
    whatItMeans:
      'A claim (Form A, B, or C) is presented to the Gram Sabha / Forest Rights Committee (FRC) and entered in the claim register with a dated acknowledgement.',
    whatItDoesNotMean:
      'Submission does NOT mean the right is verified, recommended, approved, or that a title (patta) has been granted.',
    statutoryActor: 'Claimant / Gram Sabha & FRC',
    sourceIds: ['src-fra-rules-2007', 'src-fra-rules-2012-amendment'],
  },
  {
    id: 'VERIFICATION',
    order: 2,
    label: 'Field & Evidence Verification',
    plainLabel: 'Step 2: Site visit and evidence check with prior notice',
    whatItMeans:
      'The FRC inspects the site with prior notice, prepares maps/findings, and examines admissible evidence categories under Rule 13 with participation of the claimant and concerned officials.',
    whatItDoesNotMean:
      'A site visit or evidence list check does NOT itself approve or reject a claim; the Gram Sabha must consider findings in an open meeting.',
    statutoryActor: 'FRC with Forest & Revenue officials (where required)',
    sourceIds: ['src-fra-rules-2007', 'src-fra-rules-2012-amendment'],
  },
  {
    id: 'RECOMMENDATION',
    order: 3,
    label: 'Gram Sabha Resolution & SDLC Recommendation',
    plainLabel: 'Step 3: Gram Sabha vote & sub-division review',
    whatItMeans:
      'The Gram Sabha passes a resolution on the claim and forwards it to the Sub-Divisional Level Committee (SDLC), which examines resolutions, hears petitions/appeals, and prepares the draft record.',
    whatItDoesNotMean:
      'A Gram Sabha resolution or SDLC forwarding note is NOT the final Record of Forest Rights. Any modification or rejection requires written reasons.',
    statutoryActor: 'Gram Sabha & SDLC',
    sourceIds: ['src-fra-act-2006', 'src-fra-rules-2012-amendment'],
  },
  {
    id: 'FINAL_DECISION',
    order: 4,
    label: 'Final Decision & Record Communication',
    plainLabel: 'Step 4: District committee final order & written copy',
    whatItMeans:
      'The District Level Committee (DLC) examines the record, decides appeals, grants final approval of the Record of Forest Rights, or issues a reasoned written order that can be formally communicated.',
    whatItDoesNotMean:
      'An unsigned draft note, verbal statement, or online portal pending status is NOT a final communicated decision.',
    statutoryActor: 'DLC (Final approving authority under the Act)',
    sourceIds: ['src-fra-act-2006', 'src-fra-rules-2012-amendment'],
  },
]);

export const JURISDICTIONS = Object.freeze([
  {
    id: 'national',
    name: 'National Framework (All States/UTs)',
    nodalDepartment: 'Ministry of Tribal Affairs (MoTA), Government of India',
    portalUrl: 'https://forestrights.tribal.gov.in',
    primarySourceIds: ['src-fra-act-2006', 'src-fra-rules-2007', 'src-fra-rules-2012-amendment'],
    stateRuleStatus: 'current',
    stateNote:
      'Baseline statutory framework under the Scheduled Tribes and Other Traditional Forest Dwellers (Recognition of Forest Rights) Act, 2006 and Rules (as amended in 2012). Verify state-specific circulars before filing.',
  },
  {
    id: 'maharashtra',
    name: 'Maharashtra',
    nodalDepartment: 'Tribal Development Department, Government of Maharashtra',
    portalUrl: 'https://tribal.maharashtra.gov.in',
    primarySourceIds: ['src-fra-act-2006', 'src-fra-rules-2012-amendment', 'src-state-mh-portal'],
    stateRuleStatus: 'current',
    stateNote:
      'Use national FRA Rules alongside current circulars published by the Tribal Development Department, Maharashtra and the local District Collectorate.',
  },
  {
    id: 'odisha',
    name: 'Odisha',
    nodalDepartment: 'ST & SC Development, Minorities & Backward Classes Welfare Department, Government of Odisha',
    portalUrl: 'https://stsc.odisha.gov.in',
    primarySourceIds: ['src-fra-act-2006', 'src-fra-rules-2012-amendment', 'src-state-od-portal', 'src-state-od-legacy-note'],
    stateRuleStatus: 'needs_review',
    stateNote:
      'Portal verified, but older state guidance note in this catalog is flagged as stale for editorial review against the latest Odisha nodal department circular.',
  },
  {
    id: 'chhattisgarh',
    name: 'Chhattisgarh',
    nodalDepartment: 'Tribal and Scheduled Caste Development Department, Government of Chhattisgarh',
    portalUrl: 'https://tribal.cg.gov.in',
    primarySourceIds: ['src-fra-act-2006', 'src-fra-rules-2012-amendment', 'src-state-cg-portal'],
    stateRuleStatus: 'current',
    stateNote:
      'Verify latest district-level hearing schedule and CFR mapping instructions with the state nodal department.',
  },
  {
    id: 'jharkhand',
    name: 'Jharkhand',
    nodalDepartment: 'Scheduled Tribe, Scheduled Caste, Minority & Backward Class Welfare Department, Government of Jharkhand',
    portalUrl: 'https://www.jharkhand.gov.in',
    primarySourceIds: ['src-fra-act-2006', 'src-fra-rules-2012-amendment', 'src-state-jh-portal', 'src-state-jh-superseded-circular'],
    stateRuleStatus: 'superseded_present',
    stateNote:
      'Contains an archived state reference explicitly marked superseded to demonstrate replacement-record tracking. Always verify the latest Jharkhand nodal circular.',
  },
  {
    id: 'madhya-pradesh',
    name: 'Madhya Pradesh',
    nodalDepartment: 'Tribal Affairs Department, Government of Madhya Pradesh',
    portalUrl: 'https://tribal.mp.gov.in',
    primarySourceIds: ['src-fra-act-2006', 'src-fra-rules-2012-amendment', 'src-state-mp-portal', 'src-state-mp-unavailable'],
    stateRuleStatus: 'unavailable_present',
    stateNote:
      'Local portal entry is present, and an optional state sub-circular source is marked unavailable so recovery guidance is exercised instead of guessing.',
  },
]);

/**
 * Separated Authoritative Source Records.
 * Every source explicitly carries jurisdiction, sourceUrl, effectiveDate, publicationDate,
 * lastVerifiedDate, status, and optional supersedes/supersededBy/correctedFrom links.
 */
export const AUTHORITATIVE_SOURCES = Object.freeze([
  {
    id: 'src-fra-act-2006',
    title: 'Scheduled Tribes and Other Traditional Forest Dwellers (Recognition of Forest Rights) Act, 2006 (Act No. 2 of 2007)',
    authority: 'Ministry of Tribal Affairs (MoTA), Government of India',
    jurisdiction: 'national',
    sourceType: 'statute',
    citation: 'Act No. 2 of 2007; Sections 3, 4, 5 & 6',
    sourceUrl: 'https://tribal.nic.in',
    publicationDate: '2006-12-29',
    effectiveDate: '2007-12-31',
    lastVerifiedDate: '2026-12-27',
    reviewCycleDays: 365,
    status: 'current',
    supersedes: null,
    supersededBy: null,
    correctedFrom: null,
    editorialWarning: null,
  },
  {
    id: 'src-fra-rules-2007',
    title: 'Scheduled Tribes and Other Traditional Forest Dwellers (Recognition of Forest Rights) Rules, 2007 (G.S.R. 1(E))',
    authority: 'Ministry of Tribal Affairs (MoTA), Government of India',
    jurisdiction: 'national',
    sourceType: 'rules',
    citation: 'G.S.R. 1(E); Rules 3, 4, 6, 8, 11, 12 & 13',
    sourceUrl: 'https://tribal.nic.in',
    publicationDate: '2008-01-01',
    effectiveDate: '2008-01-01',
    lastVerifiedDate: '2026-12-27',
    reviewCycleDays: 365,
    status: 'corrected',
    supersedes: null,
    supersededBy: 'src-fra-rules-2012-amendment',
    correctedFrom: null,
    editorialWarning:
      'Read together with the 2012 Amendment Rules (G.S.R. 669(E)), which updated claim verification procedures (Rule 12A), habitat rights (Rule 12B), and added Form C for CFR.',
  },
  {
    id: 'src-fra-rules-2012-amendment',
    title: 'Scheduled Tribes and Other Traditional Forest Dwellers (Recognition of Forest Rights) Amendment Rules, 2012 (G.S.R. 669(E))',
    authority: 'Ministry of Tribal Affairs (MoTA), Government of India',
    jurisdiction: 'national',
    sourceType: 'amendment_rules',
    citation: 'G.S.R. 669(E); Form C, Rules 12A, 12B & amended verification safeguards',
    sourceUrl: 'https://forestrights.tribal.gov.in',
    publicationDate: '2012-09-06',
    effectiveDate: '2012-09-06',
    lastVerifiedDate: '2026-12-27',
    reviewCycleDays: 365,
    status: 'current',
    supersedes: null,
    supersededBy: null,
    correctedFrom: 'src-fra-rules-2007',
    editorialWarning: null,
  },
  {
    id: 'src-state-mh-portal',
    title: 'Tribal Development Department, Government of Maharashtra — Official Portal',
    authority: 'Tribal Development Department, Government of Maharashtra',
    jurisdiction: 'maharashtra',
    sourceType: 'portal',
    citation: 'State Nodal Department Portal',
    sourceUrl: 'https://tribal.maharashtra.gov.in',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-27',
    reviewCycleDays: 180,
    status: 'current',
    supersedes: null,
    supersededBy: null,
    correctedFrom: null,
    editorialWarning:
      'Portal domain verified; local district circulars and hearing calendars must be checked directly with the department.',
  },
  {
    id: 'src-state-od-portal',
    title: 'ST & SC Development, Minorities & Backward Classes Welfare Department, Odisha — Official Portal',
    authority: 'Government of Odisha',
    jurisdiction: 'odisha',
    sourceType: 'portal',
    citation: 'State Nodal Department Portal',
    sourceUrl: 'https://stsc.odisha.gov.in',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-27',
    reviewCycleDays: 180,
    status: 'current',
    supersedes: null,
    supersededBy: null,
    correctedFrom: null,
    editorialWarning:
      'Portal domain verified; confirm current state-level templates and committee schedules directly from the department.',
  },
  {
    id: 'src-state-od-legacy-note',
    title: 'Odisha Legacy Procedural Summary — Editorial Review Pending',
    authority: 'Editorial Placeholder (Unverified Historical Reference)',
    jurisdiction: 'odisha',
    sourceType: 'state_guidance',
    citation: 'Pending verification against latest state circular',
    sourceUrl: 'https://stsc.odisha.gov.in',
    publicationDate: '2021-03-15',
    effectiveDate: null,
    lastVerifiedDate: '2025-04-01',
    reviewCycleDays: 180,
    status: 'stale',
    supersedes: null,
    supersededBy: null,
    correctedFrom: null,
    editorialWarning:
      'Outdated state summary: not verified within the 180-day review window. Do NOT rely on this entry as current procedure; verify the latest Odisha nodal department circular.',
  },
  {
    id: 'src-state-cg-portal',
    title: 'Tribal and Scheduled Caste Development Department, Chhattisgarh — Official Portal',
    authority: 'Government of Chhattisgarh',
    jurisdiction: 'chhattisgarh',
    sourceType: 'portal',
    citation: 'State Nodal Department Portal',
    sourceUrl: 'https://tribal.cg.gov.in',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-27',
    reviewCycleDays: 180,
    status: 'current',
    supersedes: null,
    supersededBy: null,
    correctedFrom: null,
    editorialWarning:
      'Portal domain verified; confirm current district hearing rules and CFR mapping guidance directly.',
  },
  {
    id: 'src-state-jh-portal',
    title: 'Government of Jharkhand — Official State Portal (with Forest Dept. link)',
    authority: 'Government of Jharkhand',
    jurisdiction: 'jharkhand',
    sourceType: 'portal',
    citation: 'State Nodal Portal & Forest Boundary Reference',
    sourceUrl: 'https://www.jharkhand.gov.in',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-27',
    reviewCycleDays: 180,
    status: 'current',
    supersedes: 'src-state-jh-superseded-circular',
    supersededBy: null,
    correctedFrom: null,
    editorialWarning:
      'Portal domain verified; check the Tribal Welfare / Welfare Department notifications for current claim filing procedures.',
  },
  {
    id: 'src-state-jh-superseded-circular',
    title: 'Archived Jharkhand Filing Format Reference (Superseded)',
    authority: 'Editorial Placeholder (Superseded Reference)',
    jurisdiction: 'jharkhand',
    sourceType: 'state_guidance',
    citation: 'Superseded by current portal & 2012 Amendment Rules',
    sourceUrl: 'https://www.jharkhand.gov.in',
    publicationDate: '2010-02-01',
    effectiveDate: '2010-02-01',
    lastVerifiedDate: '2024-06-15',
    reviewCycleDays: 180,
    status: 'superseded',
    supersedes: null,
    supersededBy: 'src-state-jh-portal',
    correctedFrom: null,
    editorialWarning:
      'Superseded record: replaced by the 2012 Amendment Rules and current state portal instructions. Kept only for audit traceability.',
  },
  {
    id: 'src-state-mp-portal',
    title: 'Tribal Affairs Department, Madhya Pradesh — Official Portal',
    authority: 'Government of Madhya Pradesh',
    jurisdiction: 'madhya-pradesh',
    sourceType: 'portal',
    citation: 'State Nodal Department Portal',
    sourceUrl: 'https://tribal.mp.gov.in',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-27',
    reviewCycleDays: 180,
    status: 'current',
    supersedes: null,
    supersededBy: null,
    correctedFrom: null,
    editorialWarning:
      'Portal domain verified; confirm local Van Mitra / district committee instructions directly.',
  },
  {
    id: 'src-state-mp-unavailable',
    title: 'Madhya Pradesh District Sub-Circular Index (Temporarily Unavailable)',
    authority: 'Editorial Placeholder (Source Unavailable)',
    jurisdiction: 'madhya-pradesh',
    sourceType: 'state_guidance',
    citation: 'Direct district circular URL not currently available',
    sourceUrl: null,
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: null,
    reviewCycleDays: 180,
    status: 'unavailable',
    supersedes: null,
    supersededBy: null,
    correctedFrom: null,
    editorialWarning:
      'Source unavailable: do not assume local submission instructions. Use the national statutory baseline and confirm with the Tribal Affairs Department or District Collector office.',
  },
]);

/**
 * Separated Editorial Explanations linked to authoritative source IDs.
 */
export const EDITORIAL_EXPLANATIONS = Object.freeze({
  nonInterchangeableWarning: {
    id: 'ed-non-interchangeable',
    heading: 'Individual and Community Claims Are Not Interchangeable',
    plainSummary:
      'Form A (IFR) covers an individual or family holding for living or farming. Form B (CR) covers shared rights like grazing, water bodies, or minor forest produce. Form C (CFR) covers the community’s right to protect, regenerate, conserve, and manage a traditional forest area. Filing the wrong form or treating one as replacing another can delay or weaken both claims.',
    sourceIds: ['src-fra-act-2006', 'src-fra-rules-2007', 'src-fra-rules-2012-amendment'],
  },
  acknowledgementGuidance: {
    id: 'ed-acknowledgement',
    heading: 'Why to Request a Dated Acknowledgement Receipt',
    plainSummary:
      'When submitting a claim form or supporting records to the Gram Sabha / FRC, request a dated receipt showing the claim register number, form type (A/B/C), count of attached documents, and receiving committee stamp. Keep your own log of dates and masked reference codes so follow-up does not depend on verbal assurances.',
    sourceIds: ['src-fra-rules-2007', 'src-fra-rules-2012-amendment'],
  },
  writtenReasonsSafeguard: {
    id: 'ed-written-reasons',
    heading: 'Written Reasons Before Rejection or Modification',
    plainSummary:
      'Under the 2012 Amendment Rules (Rule 12A), authorities cannot arbitrarily reject or modify a Gram Sabha recommendation without recording detailed reasons in writing and formally communicating them to the claimant so they can respond or appeal within the statutory window.',
    sourceIds: ['src-fra-rules-2012-amendment'],
  },
  appealWindowGuidance: {
    id: 'ed-appeal-window',
    heading: 'Statutory 60-Day Appeal Window',
    plainSummary:
      'Under Section 6(2) and Section 6(4) of the Act, any person aggrieved by a Gram Sabha resolution may petition the SDLC within 60 days, and any person aggrieved by an SDLC decision may appeal to the DLC within 60 days. Check the exact date printed on the written decision communication before counting deadlines.',
    sourceIds: ['src-fra-act-2006'],
  },
  evidenceFlexibilityGuidance: {
    id: 'ed-evidence-flexibility',
    heading: 'Multiple Evidence Categories (Rule 13)',
    plainSummary:
      'Rule 13 allows multiple categories of evidence (such as government records, physical attributes, community maps, oral statements of elders, and historical documents). Authorities cannot insist on a single rigid document type when other admissible evidence exists.',
    sourceIds: ['src-fra-rules-2007', 'src-fra-rules-2012-amendment'],
  },
});

export const CLAIM_PATHWAYS = Object.freeze([
  {
    id: 'IFR',
    formCode: 'Form A',
    title: 'Individual Forest Rights (IFR)',
    plainTitle: 'Family / individual plot for habitation or self-cultivation',
    statutoryRef: 'Section 3(1)(a), Rule 11(1)(a)',
    whoFiles: 'Individual member or family of a Forest Dwelling Scheduled Tribe (FDST) or Other Traditional Forest Dweller (OTFD).',
    whatItCovers: 'Holding and living on forest land under individual or common occupation for habitation or self-cultivation for livelihood.',
    whatItIsNot: 'NOT a community grazing/MFP claim (Form B) and NOT a village forest governance right (Form C).',
    hearingBody: 'Gram Sabha & FRC verification → SDLC review → DLC final decision.',
    keySafeguard: 'Record boundary markers separately in offline paper files; never upload personal parcel GPS or family names to this public browser tool.',
    sourceIds: ['src-fra-act-2006', 'src-fra-rules-2007'],
  },
  {
    id: 'CR',
    formCode: 'Form B',
    title: 'Community Rights (CR)',
    plainTitle: 'Shared village rights (nistar, MFP, grazing, water bodies, fishing)',
    statutoryRef: 'Section 3(1)(b)-(h), (l), Rule 11(1)(b)',
    whoFiles: 'Gram Sabha / community on behalf of right-holders (including pastoralist and seasonal users).',
    whatItCovers: 'Nistar, ownership/access to Minor Forest Produce (MFP), fishing/water bodies, grazing, and traditional seasonal access.',
    whatItIsNot: 'NOT an individual cultivation title (Form A) and does NOT by itself register a CFR management plan (Form C).',
    hearingBody: 'Gram Sabha resolution (with affected neighbours notified where relevant) → SDLC → DLC.',
    keySafeguard: 'Keep shared customary areas and seasonal routes generalized in notes to avoid exposing community-sensitive locations.',
    sourceIds: ['src-fra-act-2006', 'src-fra-rules-2007'],
  },
  {
    id: 'CFR',
    formCode: 'Form C',
    title: 'Community Forest Resource Rights (CFR)',
    plainTitle: 'Community right to protect, regenerate, conserve, and manage forest areas',
    statutoryRef: 'Section 3(1)(i), Section 5, Rule 12B (2012 Amendment)',
    whoFiles: 'Gram Sabha on behalf of the village community (and neighbouring Gram Sabhas where boundaries touch).',
    whatItCovers: 'Protecting, regenerating, conserving, and sustainably managing traditional community forest resources.',
    whatItIsNot: 'NOT an individual land patta (Form A). A village can hold IFR, CR, AND CFR simultaneously as separate claim files.',
    hearingBody: 'Open Gram Sabha & FRC verification (with boundary coordination across adjacent villages) → SDLC → DLC.',
    keySafeguard: 'Do not publish sacred-grove locations, wildlife-sensitive corridors, or exact compartment numbers in shared online notes.',
    sourceIds: ['src-fra-act-2006', 'src-fra-rules-2012-amendment'],
  },
]);

export const DOCUMENT_CHECKLISTS = Object.freeze([
  // IFR (Form A)
  {
    id: 'chk-ifr-form-a',
    pathway: 'IFR',
    required: true,
    title: 'Completed Form A (Individual Forest Rights claim form)',
    ruleRef: 'Rule 11(1)(a)',
    localGuidance: 'Confirm you are using the current form edition printed by your state nodal department.',
    sourceIds: ['src-fra-rules-2007'],
    sensitiveNote: 'Keep original signed copy offline; log only masked reference ID here.',
  },
  {
    id: 'chk-ifr-ack',
    pathway: 'IFR',
    required: true,
    title: 'Dated acknowledgement receipt with claim register number',
    ruleRef: 'Rule 11 / Local Claim Register Practice',
    localGuidance: 'Request a stamped receipt listing date received, form code, and attachment count.',
    sourceIds: ['src-fra-rules-2007', 'src-fra-rules-2012-amendment'],
    sensitiveNote: null,
  },
  {
    id: 'chk-ifr-evidence',
    pathway: 'IFR',
    required: true,
    title: 'At least two categories of admissible Rule 13 evidence',
    ruleRef: 'Rule 13(1)-(2)',
    localGuidance: 'Examples: public/revenue records, physical attributes, community elder statements, or historic documents. Authorities cannot insist on one rigid proof type.',
    sourceIds: ['src-fra-rules-2007', 'src-fra-rules-2012-amendment'],
    sensitiveNote: 'Do not upload scans of personal IDs or household documents here.',
  },
  {
    id: 'chk-ifr-frc-notice',
    pathway: 'IFR',
    required: true,
    title: 'Prior written notice & FRC field verification report',
    ruleRef: 'Rule 12 / Rule 12A',
    localGuidance: 'Verify that site inspection happened with notice to the claimant and concerned officials.',
    sourceIds: ['src-fra-rules-2007', 'src-fra-rules-2012-amendment'],
    sensitiveNote: 'Do not enter exact GPS coordinates or parcel numbers in online logs.',
  },
  {
    id: 'chk-ifr-gs-res',
    pathway: 'IFR',
    required: true,
    title: 'Copy of Gram Sabha resolution reference & meeting date',
    ruleRef: 'Section 6(1), Rule 12',
    localGuidance: 'Ensure quorum requirements and women’s participation notes are documented offline by the Gram Sabha.',
    sourceIds: ['src-fra-act-2006', 'src-fra-rules-2007'],
    sensitiveNote: null,
  },

  // CR (Form B)
  {
    id: 'chk-cr-form-b',
    pathway: 'CR',
    required: true,
    title: 'Completed Form B (Community Rights claim form)',
    ruleRef: 'Rule 11(1)(b)',
    localGuidance: 'List distinct community rights separately (e.g., nistar, MFP, grazing, water bodies) without bundling Form A claims.',
    sourceIds: ['src-fra-rules-2007'],
    sensitiveNote: 'Keep exact site locations offline.',
  },
  {
    id: 'chk-cr-ack',
    pathway: 'CR',
    required: true,
    title: 'Dated acknowledgement receipt from Gram Sabha / FRC register',
    ruleRef: 'Rule 11',
    localGuidance: 'Record the register serial number and count of supporting sheets.',
    sourceIds: ['src-fra-rules-2007'],
    sensitiveNote: null,
  },
  {
    id: 'chk-cr-evidence',
    pathway: 'CR',
    required: true,
    title: 'Community evidence under Rule 13(2) (customary use & elders’ notes)',
    ruleRef: 'Rule 13(2)',
    localGuidance: 'Include traditional practices, shared water/grazing history, or seasonal access records as applicable.',
    sourceIds: ['src-fra-rules-2007', 'src-fra-rules-2012-amendment'],
    sensitiveNote: 'Avoid naming sacred or sensitive locations in public drafts.',
  },
  {
    id: 'chk-cr-overlap-check',
    pathway: 'CR',
    required: false,
    title: 'Record of coordination with neighbouring habitations / pastoralists',
    ruleRef: 'Rule 12 / Overlap Safeguard',
    localGuidance: 'Where grazing, water, or seasonal routes cross boundaries, document joint notice dates without merging separate claim files.',
    sourceIds: ['src-fra-rules-2012-amendment'],
    sensitiveNote: null,
  },
  {
    id: 'chk-cr-gs-res',
    pathway: 'CR',
    required: true,
    title: 'Gram Sabha resolution adopting Form B claim',
    ruleRef: 'Section 6(1), Rule 12',
    localGuidance: 'Keep official signed minutes in the Gram Sabha register and log only the resolution reference number and date here.',
    sourceIds: ['src-fra-act-2006', 'src-fra-rules-2012-amendment'],
    sensitiveNote: null,
  },

  // CFR (Form C)
  {
    id: 'chk-cfr-form-c',
    pathway: 'CFR',
    required: true,
    title: 'Completed Form C (Community Forest Resource claim form)',
    ruleRef: 'Rule 11(1)(c) / 2012 Amendment (G.S.R. 669(E))',
    localGuidance: 'Use Form C introduced by the 2012 Amendment Rules — do not substitute Form A or an outdated pre-2012 template.',
    sourceIds: ['src-fra-rules-2012-amendment'],
    sensitiveNote: 'Store village boundary maps offline with authorized community custodians.',
  },
  {
    id: 'chk-cfr-map',
    pathway: 'CFR',
    required: true,
    title: 'Customary boundary map reference (prepared by Gram Sabha/FRC)',
    ruleRef: 'Rule 12A / Form C',
    localGuidance: 'Indicate whether boundary verification included adjacent Gram Sabhas where boundaries touch.',
    sourceIds: ['src-fra-rules-2012-amendment'],
    sensitiveNote: 'Never paste raw GPS polygons or compartment numbers into this workspace.',
  },
  {
    id: 'chk-cfr-evidence',
    pathway: 'CFR',
    required: true,
    title: 'Evidence of traditional protection, conservation, or management',
    ruleRef: 'Section 3(1)(i), Section 5, Rule 13(2)',
    localGuidance: 'Document community rules, traditional protection records, elders’ statements, or local biodiversity customs offline.',
    sourceIds: ['src-fra-act-2006', 'src-fra-rules-2012-amendment'],
    sensitiveNote: 'Protect ecologically or culturally sensitive sites from public exposure.',
  },
  {
    id: 'chk-cfr-adj-notice',
    pathway: 'CFR',
    required: false,
    title: 'Adjacent Gram Sabha / overlapping claims coordination log',
    ruleRef: 'Rule 12 / Rule 12A',
    localGuidance: 'Log dates when neighbouring villages were notified to prevent boundary disputes at SDLC/DLC stage.',
    sourceIds: ['src-fra-rules-2012-amendment'],
    sensitiveNote: null,
  },
  {
    id: 'chk-cfr-decision-log',
    pathway: 'CFR',
    required: true,
    title: 'Gram Sabha resolution & SDLC/DLC tracking dates',
    ruleRef: 'Section 6, Rule 12A & Rule 12B',
    localGuidance: 'Distinguish submission receipt, FRC verification, Gram Sabha resolution, SDLC forwarding, and DLC final record.',
    sourceIds: ['src-fra-act-2006', 'src-fra-rules-2012-amendment'],
    sensitiveNote: null,
  },
]);

export const COMMITTEES_SEQUENCE = Object.freeze([
  {
    id: 'comm-gs-frc',
    order: 1,
    name: 'Gram Sabha & Forest Rights Committee (FRC)',
    plainRole: 'Starts the process: receives claims, issues acknowledgements, inspects sites with prior notice, and passes open meeting resolutions.',
    decisionPower: 'Verifies and recommends (NOT final title approval).',
    keyInputs: 'Forms A/B/C, Rule 13 evidence, site verification findings.',
    keyOutputs: 'Acknowledgement receipt, field verification report, Gram Sabha resolution.',
    sourceIds: ['src-fra-act-2006', 'src-fra-rules-2007'],
  },
  {
    id: 'comm-sdlc',
    order: 2,
    name: 'Sub-Divisional Level Committee (SDLC)',
    plainRole: 'Reviews Gram Sabha resolutions, helps resolve missing documents or remands, hears petitions/appeals within 60 days, and prepares the draft record.',
    decisionPower: 'Examines, remands with written reasons if incomplete, and recommends to DLC.',
    keyInputs: 'Gram Sabha resolutions, FRC reports, 60-day petitions against Gram Sabha resolutions.',
    keyOutputs: 'Consolidated sub-division record, remand memo with written reasons (if any), SDLC order.',
    sourceIds: ['src-fra-act-2006', 'src-fra-rules-2012-amendment'],
  },
  {
    id: 'comm-dlc',
    order: 3,
    name: 'District Level Committee (DLC)',
    plainRole: 'Considers and approves the final Record of Forest Rights and decides appeals against SDLC decisions.',
    decisionPower: 'Final decision-making authority under the Act; must give written reasons for modifications/rejections.',
    keyInputs: 'SDLC draft records, 60-day appeals against SDLC decisions.',
    keyOutputs: 'Approved Record of Forest Rights or reasoned written order communicated to claimants/Gram Sabha.',
    sourceIds: ['src-fra-act-2006', 'src-fra-rules-2012-amendment'],
  },
  {
    id: 'comm-slmc',
    order: 4,
    name: 'State Level Monitoring Committee (SLMC)',
    plainRole: 'Monitors overall implementation across districts in the state (does NOT decide individual village claims).',
    decisionPower: 'Oversight and monitoring only.',
    keyInputs: 'District progress summaries and implementation issues.',
    keyOutputs: 'State-level monitoring reviews and guidance.',
    sourceIds: ['src-fra-act-2006'],
  },
]);

export const NOTICE_RESPONSE_SCENARIOS = Object.freeze([
  {
    id: 'notice-missing-evidence',
    label: 'Deficiency Notice: Missing or Incomplete Supporting Record',
    plainGuidance:
      'Check which exact item is listed as missing. Remember Rule 13 permits multiple evidence categories — authorities cannot demand only one rigid historical document. Submit a dated covering note referencing your masked claim ID and request a stamped receipt for the additional records.',
    doNotDo: 'Do not hand over original sole copies without taking a dated acknowledgement receipt.',
    sourceIds: ['src-fra-rules-2007', 'src-fra-rules-2012-amendment'],
  },
  {
    id: 'notice-remand',
    label: 'SDLC/DLC Remand to Gram Sabha',
    plainGuidance:
      'A remand is NOT a final rejection. Read the specific written reason recorded for remand, place the item on an open Gram Sabha agenda with prior notice, record verification steps cleanly, and forward the updated resolution with a new date and receipt.',
    doNotDo: 'Do not treat a remand memo as an automatically closed claim.',
    sourceIds: ['src-fra-rules-2012-amendment'],
  },
  {
    id: 'notice-modification-rejection',
    label: 'Written Communication of Modification or Rejection',
    plainGuidance:
      'Check whether detailed written reasons are attached (required under Rule 12A). Record the date you actually received the written communication, as the 60-day appeal window (Section 6(2) / 6(4)) runs from communication. Seek qualified legal aid or local community facilitation before drafting a formal appeal.',
    doNotDo: 'Do not rely on verbal statements in place of a written reasoned communication.',
    sourceIds: ['src-fra-act-2006', 'src-fra-rules-2012-amendment'],
  },
  {
    id: 'notice-boundary-overlap',
    label: 'Boundary Clarification or Adjacent Claim Notice',
    plainGuidance:
      'Treat overlapping IFR, CR, and CFR files as distinct statutory claims. Document the joint inspection date, affected boundary note (kept generalized in online records), and whether neighbouring Gram Sabhas received advance notice.',
    doNotDo: 'Do not merge separate household or village claims into one record without Gram Sabha consent and written minutes.',
    sourceIds: ['src-fra-rules-2012-amendment'],
  },
]);

export const OVERLAP_SCENARIOS = Object.freeze([
  {
    id: 'scn-ifr-inside-cfr',
    title: 'Sample Scenario: Individual Plot (IFR) Located Within a Proposed CFR Area',
    jurisdiction: 'national',
    claims: [
      { ref: 'REF-IFR-101', pathway: 'IFR', stage: 'VERIFICATION', scopeLabel: 'Household cultivation plot (redacted)' },
      { ref: 'REF-CFR-014', pathway: 'CFR', stage: 'SUBMISSION', scopeLabel: 'Village traditional forest area (redacted)' },
    ],
    overlapType: 'IFR_CFR_NESTED',
    note: 'A household IFR claim and a village CFR claim can coexist legally as separate files (Form A and Form C). Verify neither form is treated as cancelling the other.',
  },
  {
    id: 'scn-shared-cfr-boundary',
    title: 'Sample Scenario: Adjacent Gram Sabhas With Touching CFR Boundaries',
    jurisdiction: 'odisha',
    claims: [
      { ref: 'REF-CFR-204', pathway: 'CFR', stage: 'RECOMMENDATION', scopeLabel: 'Village A customary zone (redacted)' },
      { ref: 'REF-CFR-209', pathway: 'CFR', stage: 'VERIFICATION', scopeLabel: 'Village B customary zone (redacted)' },
    ],
    overlapType: 'CROSS_VILLAGE_BOUNDARY',
    note: 'Both Gram Sabhas should record mutual notice dates and boundary verification notes before SDLC forwards consolidated draft records.',
  },
  {
    id: 'scn-multiple-family-claims',
    title: 'Sample Scenario: Multiple Individual Claims & Pastoralist CR on Shared Seasonal Corridor',
    jurisdiction: 'maharashtra',
    claims: [
      { ref: 'REF-IFR-305', pathway: 'IFR', stage: 'SUBMISSION', scopeLabel: 'Cultivation claim 1 (redacted)' },
      { ref: 'REF-IFR-306', pathway: 'IFR', stage: 'FINAL_DECISION', scopeLabel: 'Cultivation claim 2 (redacted)' },
      { ref: 'REF-CR-088', pathway: 'CR', stage: 'VERIFICATION', scopeLabel: 'Seasonal grazing corridor (redacted)' },
    ],
    overlapType: 'MULTI_CLAIM_SEASONAL_CR',
    note: 'Do not assume one approved IFR claim settles neighbouring IFR claims or a seasonal CR claim. Track each claim ID, stage, and acknowledgement separately.',
  },
]);

export const DEFAULT_MEETING_TEMPLATE = Object.freeze({
  meetingType: 'gram_sabha_claim_hearing',
  meetingDate: '',
  jurisdictionId: 'national',
  pathway: 'IFR',
  maskedReferenceCode: '',
  noticeIssuedDate: '',
  attendeeCount: '',
  womenAttendanceNoted: false,
  quorumConfirmed: false,
  agendaSummary:
    '1. Confirm advance notice and quorum.\n2. Read claim form type (A/B/C) and register reference only.\n3. Review FRC field verification notes and Rule 13 evidence categories.\n4. Note any boundary coordination with adjacent habitations.\n5. Record resolution summary and acknowledgement step (keep names/maps in offline register only).',
  localAdaptationNotes: '',
  followUpAction: 'Issue dated acknowledgement receipt reference and schedule next committee check-in.',
});
