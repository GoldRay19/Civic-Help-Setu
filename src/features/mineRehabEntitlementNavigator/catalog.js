/**
 * @file catalog.js
 * @description Separated authoritative source records and editorial explanations for the
 * Public Mine Rehabilitation and Resettlement Entitlement Document Navigator (#6211).
 *
 * IMPORTANT PROVENANCE & SAFETY NOTICE:
 * - Official statutory/portal URLs point strictly to verified public Indian government
 *   domains (`dolr.gov.in`, `coal.gov.in`, `mines.gov.in`, `www.india.gov.in`).
 * - Project-specific plan codes, document IDs, clause numbers, and illustrative sample
 *   commitments are clearly marked `provenanceType: 'illustrative_demo'` so this learning
 *   tool never fabricates live government rules, contacts, awards, or case determinations.
 * - `SOURCE_DOCUMENTS` (official-layer metadata) and `EDITORIAL_EXPLANATIONS` (plain-language
 *   interpretations with review status) are intentionally stored as separate collections.
 */

export const CATALOG_METADATA = {
  datasetId: 'mine-rehab-entitlement-nav-v1',
  referenceDate: '2026-12-27',
  staleThresholdDays: 180,
  provenanceNote:
    'Illustrative demo dataset anchored to real statutory framework portals. Project-specific clause numbers, dates, and comparisons are educational examples — verify against the official gazette and District Collector/R&R Authority orders before taking action.',
  maintenanceOwner: 'Civic Help Setu Editorial Review Team (Manual Verification Required)',
};

export const PROJECTS = [
  {
    id: 'proj-koyla-north',
    name: 'Koyla North Open-Cast Expansion (Illustrative Demo)',
    mineralType: 'Coal',
    state: 'Jharkhand (Illustrative)',
    district: 'District A — Illustrative Block',
    currentJurisdiction: 'State R&R Directorate (transferred from District Collector in Phase II)',
    phases: [
      {
        id: 'phase-1',
        label: 'Phase I — Initial Land Acquisition & Survey',
        status: 'completed_superseded',
        jurisdiction: 'District Collector / Land Acquisition Officer',
        startDate: '2022-04-01',
        endDate: '2024-03-31',
      },
      {
        id: 'phase-2',
        label: 'Phase II — Expansion & Resettlement Colony',
        status: 'active',
        jurisdiction: 'State R&R Directorate & District R&R Committee',
        startDate: '2024-04-01',
        endDate: '2027-03-31',
        jurisdictionChangedFrom: 'District Collector / Land Acquisition Officer',
        jurisdictionChangeNote:
          'Illustrative change: Oversight shifted from District Collector office alone to State R&R Directorate following revised Phase II order.',
      },
    ],
  },
  {
    id: 'proj-bauxite-ridge',
    name: 'Bauxite Ridge Plateau Lease Renewal (Illustrative Demo)',
    mineralType: 'Bauxite',
    state: 'Odisha (Illustrative)',
    district: 'District B — Illustrative Sub-Division',
    currentJurisdiction: 'State Mining & R&R Tribunal Oversight',
    phases: [
      {
        id: 'phase-renewal',
        label: 'Phase II — Lease Renewal & Revised Livelihood Plan',
        status: 'active',
        jurisdiction: 'State Mining & R&R Tribunal Oversight',
        startDate: '2025-01-15',
        endDate: '2028-12-31',
      },
    ],
  },
  {
    id: 'proj-iron-closure',
    name: 'Iron Valley Mine Closure & Restoration (Illustrative Demo)',
    mineralType: 'Iron Ore',
    state: 'Chhattisgarh (Illustrative)',
    district: 'District C — Illustrative Tehsil',
    currentJurisdiction: 'Regional Mine Closure Monitoring Authority',
    phases: [
      {
        id: 'phase-closure',
        label: 'Phase III — Progressive Closure & Livelihood Restoration',
        status: 'active',
        jurisdiction: 'Regional Mine Closure Monitoring Authority',
        startDate: '2025-07-01',
        endDate: '2030-06-30',
        jurisdictionChangedFrom: 'District Mineral Foundation Cell',
        jurisdictionChangeNote:
          'Illustrative change: Post-closure monitoring transitioned from DMF Cell to Regional Mine Closure Monitoring Authority.',
      },
    ],
  },
];

/**
 * OFFICIAL SOURCE LAYER — metadata records only (kept strictly separate from editorial copy).
 * Every record declares jurisdiction, sourceUrl, effectiveDate, publicationDate,
 * lastVerifiedDate, clauseRef, and pageNumber.
 */
export const SOURCE_DOCUMENTS = [
  {
    id: 'doc-kn-rr-v1',
    recordLayer: 'source',
    provenanceType: 'illustrative_demo',
    projectId: 'proj-koyla-north',
    phaseId: 'phase-1',
    title: 'Approved R&R Plan — Version 1.0 (Phase I Land Acquisition)',
    documentNumber: 'DEMO/RR/KN/2022/V1',
    version: 'v1.0',
    issuingAuthority: 'District Collector & Land Acquisition Office (Illustrative)',
    jurisdiction: 'District Collector / Land Acquisition Officer',
    sourceUrl: 'https://dolr.gov.in/',
    sourcePortalLabel: 'Department of Land Resources (DoLR)',
    publicationDate: '2022-03-10',
    effectiveDate: '2022-04-01',
    lastVerifiedDate: '2026-09-15',
    clauseRef: 'Section 3.2(a)',
    pageNumber: 14,
    status: 'superseded',
    supersededBy: 'doc-kn-rr-v2',
    availability: 'available',
    pathways: ['land_acquisition', 'displacement'],
    statutoryBasis: 'RFCTLARR Act 2013 & State R&R Framework (illustrative mapping)',
    officialExcerpt:
      'Illustrative excerpt: Phase I baseline schedule covering compensation notice display, award objection period, and temporary transit support prior to relocation.',
  },
  {
    id: 'doc-kn-rr-v2',
    recordLayer: 'source',
    provenanceType: 'illustrative_demo',
    projectId: 'proj-koyla-north',
    phaseId: 'phase-2',
    title: 'Approved Revised R&R Plan — Version 2.0 (Phase II Expansion)',
    documentNumber: 'DEMO/RR/KN/2024/V2',
    version: 'v2.0',
    issuingAuthority: 'State R&R Directorate (Illustrative)',
    jurisdiction: 'State R&R Directorate & District R&R Committee',
    sourceUrl: 'https://coal.gov.in/',
    sourcePortalLabel: 'Ministry of Coal — Public Portal',
    publicationDate: '2024-03-20',
    effectiveDate: '2024-04-01',
    lastVerifiedDate: '2026-12-10',
    clauseRef: 'Section 4.1(b)',
    pageNumber: 22,
    status: 'current',
    correctsDocId: 'doc-kn-rr-v1',
    availability: 'available',
    pathways: ['land_acquisition', 'displacement', 'livelihood'],
    statutoryBasis: 'Updated Phase II State R&R Order (illustrative mapping)',
    officialExcerpt:
      'Illustrative excerpt: Revises civic amenity completion milestones, expands displacement housing plot checklist, and introduces quarterly livelihood training reviews.',
  },
  {
    id: 'doc-kn-corrigendum',
    recordLayer: 'source',
    provenanceType: 'illustrative_demo',
    projectId: 'proj-koyla-north',
    phaseId: 'phase-2',
    title: 'Corrigendum Order — Resettlement Transit Allowance Schedule',
    documentNumber: 'DEMO/CORR/KN/2026/04',
    version: 'v2.1-corr',
    issuingAuthority: 'State R&R Directorate (Illustrative)',
    jurisdiction: 'State R&R Directorate & District R&R Committee',
    sourceUrl: 'https://dolr.gov.in/',
    sourcePortalLabel: 'Department of Land Resources (DoLR)',
    publicationDate: '2026-08-05',
    effectiveDate: '2026-07-01',
    lastVerifiedDate: '2026-12-12',
    clauseRef: 'Para 2(ii)',
    pageNumber: 3,
    status: 'corrected',
    correctsDocId: 'doc-kn-rr-v2',
    availability: 'available',
    pathways: ['displacement'],
    statutoryBasis: 'Retrospective Corrigendum Notice (illustrative mapping)',
    officialExcerpt:
      'Illustrative excerpt: Clarifies cut-off reference wording for transit allowance documentation without changing the statutory determination authority.',
  },
  {
    id: 'doc-kn-missing-annex',
    recordLayer: 'source',
    provenanceType: 'illustrative_demo',
    projectId: 'proj-koyla-north',
    phaseId: 'phase-2',
    title: 'Annexure IV — Resettlement Colony Plot Allocation Map (Pending Public Upload)',
    documentNumber: 'DEMO/ANNX/KN/2026/IV',
    version: 'v2.0-annex',
    issuingAuthority: 'District R&R Committee (Illustrative)',
    jurisdiction: 'State R&R Directorate & District R&R Committee',
    sourceUrl: '',
    sourcePortalLabel: 'Source PDF not publicly posted',
    publicationDate: '2026-02-14',
    effectiveDate: '2026-03-01',
    lastVerifiedDate: '2026-12-20',
    clauseRef: 'Annexure IV, Table 1',
    pageNumber: 1,
    status: 'unavailable',
    availability: 'missing',
    pathways: ['displacement'],
    statutoryBasis: 'Referenced in Phase II Plan v2.0 (illustrative)',
    officialExcerpt:
      'Source file is unavailable in public index. Editorial team must verify whether the district office has uploaded the signed annexure before publishing summaries.',
  },
  {
    id: 'doc-bx-renewal-v1',
    recordLayer: 'source',
    provenanceType: 'illustrative_demo',
    projectId: 'proj-bauxite-ridge',
    phaseId: 'phase-renewal',
    title: 'Lease Renewal Livelihood Restoration Addendum',
    documentNumber: 'DEMO/LR/BX/2025/V1',
    version: 'v1.0',
    issuingAuthority: 'State Mining Department (Illustrative)',
    jurisdiction: 'State Mining & R&R Tribunal Oversight',
    sourceUrl: 'https://mines.gov.in/',
    sourcePortalLabel: 'Ministry of Mines — Public Portal',
    publicationDate: '2025-01-10',
    effectiveDate: '2025-01-15',
    lastVerifiedDate: '2026-04-01',
    clauseRef: 'Clause 7.4',
    pageNumber: 18,
    status: 'current',
    availability: 'available',
    pathways: ['livelihood', 'land_acquisition'],
    statutoryBasis: 'State Mining Lease Renewal Conditions (illustrative mapping)',
    officialExcerpt:
      'Illustrative excerpt: Details skill-development participation records and seasonal livelihood continuity disclosures. Last verified over 180 days ago — flagged stale.',
  },
  {
    id: 'doc-bx-conflict-order',
    recordLayer: 'source',
    provenanceType: 'illustrative_demo',
    projectId: 'proj-bauxite-ridge',
    phaseId: 'phase-renewal',
    title: 'District Circular — Forest-Fringe Grazing Access Transition',
    documentNumber: 'DEMO/CIR/BX/2025/11',
    version: 'v1.1-conflict',
    issuingAuthority: 'District Revenue Office (Illustrative)',
    jurisdiction: 'District Collector / Sub-Divisional Magistrate',
    sourceUrl: 'https://www.india.gov.in/',
    sourcePortalLabel: 'National Portal of India',
    publicationDate: '2025-09-12',
    effectiveDate: '2025-10-01',
    lastVerifiedDate: '2026-11-30',
    clauseRef: 'Item 5',
    pageNumber: 2,
    status: 'conflicting',
    conflictNote:
      'Conflicts with Lease Renewal Addendum Clause 7.4 regarding authority jurisdiction over grazing-corridor verification. Do not rely on either figure until resolved by official clarification.',
    availability: 'available',
    pathways: ['livelihood'],
    statutoryBasis: 'District Transition Circular (illustrative)',
    officialExcerpt:
      'Illustrative excerpt: Names Sub-Divisional Magistrate for grazing verification whereas the state addendum assigns monitoring to the R&R Tribunal Oversight cell.',
  },
  {
    id: 'doc-iv-closure-v2',
    recordLayer: 'source',
    provenanceType: 'illustrative_demo',
    projectId: 'proj-iron-closure',
    phaseId: 'phase-closure',
    title: 'Progressive Mine Closure & Post-Mining Restoration Plan (v2)',
    documentNumber: 'DEMO/MCP/IV/2025/V2',
    version: 'v2.0',
    issuingAuthority: 'Regional Mine Closure Monitoring Authority (Illustrative)',
    jurisdiction: 'Regional Mine Closure Monitoring Authority',
    sourceUrl: 'https://mines.gov.in/',
    sourcePortalLabel: 'Ministry of Mines — Public Portal',
    publicationDate: '2025-06-20',
    effectiveDate: '2025-07-01',
    lastVerifiedDate: '2026-12-18',
    clauseRef: 'Section 9.3(c)',
    pageNumber: 41,
    status: 'current',
    availability: 'available',
    pathways: ['land_acquisition', 'livelihood'],
    statutoryBasis: 'Mine Closure Guidelines (illustrative mapping)',
    officialExcerpt:
      'Illustrative excerpt: Outlines land-reclamation milestone disclosures, topsoil restoration logs, and community consultation windows during progressive closure.',
  },
  {
    id: 'doc-iv-broken-order',
    recordLayer: 'source',
    provenanceType: 'illustrative_demo',
    projectId: 'proj-iron-closure',
    phaseId: 'phase-closure',
    title: 'Post-Closure Water & Soil Verification Order (Link Broken)',
    documentNumber: 'DEMO/ORD/IV/2026/09',
    version: 'v1.0',
    issuingAuthority: 'Regional Mine Closure Monitoring Authority (Illustrative)',
    jurisdiction: 'Regional Mine Closure Monitoring Authority',
    sourceUrl: 'http://insecure.example.invalid/closure-order.pdf',
    sourcePortalLabel: 'Broken / Non-HTTPS mirror flagged',
    publicationDate: '2026-05-01',
    effectiveDate: '2026-05-15',
    lastVerifiedDate: '2026-12-05',
    clauseRef: 'Clause 3.1',
    pageNumber: 6,
    status: 'unavailable',
    availability: 'broken_link',
    pathways: ['land_acquisition'],
    statutoryBasis: 'Unverified mirror reference (illustrative)',
    officialExcerpt:
      'Original mirror failed HTTPS and official-domain validation. Held back from resident guidance pending verified official `.gov.in` / `.nic.in` link.',
  },
];

/**
 * EDITORIAL EXPLANATION LAYER — strictly separated from official source records.
 * Every item cites exact `sourceId`, `clauseRef`, and `pageNumber`, and tracks review status.
 */
export const EDITORIAL_EXPLANATIONS = [
  {
    id: 'exp-kn-land-v2',
    recordLayer: 'editorial',
    sourceId: 'doc-kn-rr-v2',
    pathway: 'land_acquisition',
    category: 'Compensation & Notice Verification',
    title: 'Reading Phase II land acquisition notices and objection windows',
    clauseRef: 'Section 4.1(b)',
    pageNumber: 22,
    reviewStatus: 'reviewed',
    lastReviewedDate: '2026-12-12',
    reviewerRole: 'Editorial Legal Literacy Reviewer',
    plainSummary:
      'Explains how communities can match published notice dates, survey schedule numbers, and objection windows against the approved Phase II plan. Individual compensation amounts require a project-specific official award order.',
    localizedSummaries: {
      hi: {
        reviewStatus: 'pending_review',
        text: 'सरल सारांश: अधिसूचना की तारीख, सर्वेक्षण संख्या और आपत्ति की अवधि को स्वीकृत चरण II योजना से मिलाएँ। व्यक्तिगत मुआवज़े के लिए आधिकारिक अवार्ड आदेश आवश्यक है।',
      },
      mr: {
        reviewStatus: 'needs_translation_review',
        text: 'सोपा सारांश: नोटीसची तारीख, सर्वेक्षण क्रमांक आणि हरकत नोंदवण्याची मुदत मंजूर टप्पा II योजनेशी तपासा. वैयक्तिक मोबदल्यासाठी अधिकृत आदेश आवश्यक आहे.',
      },
    },
    notLegalDeterminationNote:
      'Educational summary only — does not determine title validity, land valuation, or individual eligibility.',
  },
  {
    id: 'exp-kn-land-v1',
    recordLayer: 'editorial',
    sourceId: 'doc-kn-rr-v1',
    pathway: 'land_acquisition',
    category: 'Historical Phase I Baseline (Superseded)',
    title: 'Historical reference: Phase I compensation schedule',
    clauseRef: 'Section 3.2(a)',
    pageNumber: 14,
    reviewStatus: 'reviewed',
    lastReviewedDate: '2026-12-01',
    reviewerRole: 'Editorial Archive Reviewer',
    plainSummary:
      'Retained only to compare changes between Phase I and Phase II. Do not cite Phase I rules as current entitlements without checking the superseding Phase II order.',
    localizedSummaries: {
      hi: {
        reviewStatus: 'draft',
        text: 'ऐतिहासिक संदर्भ: केवल चरण I और चरण II के अंतर की तुलना के लिए रखा गया है।',
      },
      mr: {
        reviewStatus: 'draft',
        text: 'ऐतिहासिक संदर्भ: केवळ टप्पा I आणि टप्पा II मधील बदलांच्या तुलनेसाठी ठेवले आहे.',
      },
    },
    notLegalDeterminationNote:
      'Archived comparison summary — superseded by doc-kn-rr-v2.',
  },
  {
    id: 'exp-kn-disp-corr',
    recordLayer: 'editorial',
    sourceId: 'doc-kn-corrigendum',
    pathway: 'displacement',
    category: 'Transit Support & Relocation Checklist',
    title: 'Corrected transit allowance documentation sequence',
    clauseRef: 'Para 2(ii)',
    pageNumber: 3,
    reviewStatus: 'reviewed',
    lastReviewedDate: '2026-12-14',
    reviewerRole: 'Editorial Policy Reviewer',
    plainSummary:
      'Clarifies the updated cut-off date phrasing issued by corrigendum. Residents should note the corrigendum number and meeting dates rather than storing personal identity scans in this tool.',
    localizedSummaries: {
      hi: {
        reviewStatus: 'reviewed',
        text: 'संशोधित आदेश के अनुसार कट-ऑफ तिथि की भाषा स्पष्ट की गई है। केवल आदेश संख्या और बैठक की तिथियाँ नोट करें।',
      },
      mr: {
        reviewStatus: 'pending_review',
        text: 'दुरुस्ती आदेशानुसार कट-ऑफ तारखेचा उल्लेख स्पष्ट करण्यात आला आहे. फक्त आदेश क्रमांक आणि बैठकीच्या तारखा नोंदवा.',
      },
    },
    notLegalDeterminationNote:
      'Does not confirm household eligibility for transit support; verify with the State R&R Directorate.',
  },
  {
    id: 'exp-kn-disp-annex',
    recordLayer: 'editorial',
    sourceId: 'doc-kn-missing-annex',
    pathway: 'displacement',
    category: 'Resettlement Plot & Amenity Disclosures',
    title: 'Pending plot allocation map (source unavailable)',
    clauseRef: 'Annexure IV, Table 1',
    pageNumber: 1,
    reviewStatus: 'draft',
    lastReviewedDate: '2026-12-20',
    reviewerRole: 'Editorial Queue Monitor',
    plainSummary:
      'Summary paused because Annexure IV is missing from the public index. Request the signed public copy through the official disclosure desk and record your acknowledgement reference.',
    localizedSummaries: {
      hi: {
        reviewStatus: 'draft',
        text: 'अनुलग्नक IV सार्वजनिक सूचकांक में उपलब्ध नहीं है; आधिकारिक प्रति मिलने तक सारांश रुका है।',
      },
      mr: {
        reviewStatus: 'draft',
        text: 'परिशिष्ट IV सार्वजनिक निर्देशिकेत उपलब्ध नाही; अधिकृत प्रत मिळेपर्यंत सारांश थांबवला आहे.',
      },
    },
    notLegalDeterminationNote:
      'Incomplete source — editorial review required before relying on plot allocation details.',
  },
  {
    id: 'exp-kn-live-v2',
    recordLayer: 'editorial',
    sourceId: 'doc-kn-rr-v2',
    pathway: 'livelihood',
    category: 'Livelihood Training & Restoration Tracking',
    title: 'Tracking quarterly livelihood restoration milestones',
    clauseRef: 'Section 4.1(b)',
    pageNumber: 22,
    reviewStatus: 'reviewed',
    lastReviewedDate: '2026-12-10',
    reviewerRole: 'Editorial Policy Reviewer',
    plainSummary:
      'Helps communities list published skill-training batches, Gram Sabha consultation dates, and vendor/artisan restoration questions for official review meetings.',
    localizedSummaries: {
      hi: {
        reviewStatus: 'pending_review',
        text: 'कौशल प्रशिक्षण सत्र, ग्राम सभा बैठक की तारीख और आजीविका पुनर्वास से जुड़े सवालों को दर्ज करने में मदद करता है।',
      },
      mr: {
        reviewStatus: 'needs_translation_review',
        text: 'कौशल्य प्रशिक्षण सत्रे, ग्रामसभा बैठकीच्या तारखा आणि उपजीविका पुनर्वसन प्रश्न नोंदवण्यास मदत करते.',
      },
    },
    notLegalDeterminationNote:
      'Informational checklist only — training eligibility is set by the competent project authority.',
  },
  {
    id: 'exp-bx-live-stale',
    recordLayer: 'editorial',
    sourceId: 'doc-bx-renewal-v1',
    pathway: 'livelihood',
    category: 'Lease Renewal Livelihood Disclosures (Stale)',
    title: 'Seasonal livelihood continuity disclosures',
    clauseRef: 'Clause 7.4',
    pageNumber: 18,
    reviewStatus: 'pending_review',
    lastReviewedDate: '2026-04-01',
    reviewerRole: 'Editorial Review Needed',
    plainSummary:
      'Summarizes published monitoring commitments for seasonal livelihood continuity. Because last verification exceeded 180 days, confirm whether newer lease renewal circulars exist.',
    localizedSummaries: {
      hi: {
        reviewStatus: 'needs_translation_review',
        text: 'मौसमी आजीविका निरंतरता से जुड़े प्रकटीकरण। 180 दिनों से अधिक पुराना सत्यापन — नए आदेश की पुष्टि करें।',
      },
      mr: {
        reviewStatus: 'needs_translation_review',
        text: 'हंगामी उपजीविका सातत्याशी संबंधित नोंदी. 180 दिवसांपेक्षा जुनी पडताळणी — नवीन आदेश तपासा.',
      },
    },
    notLegalDeterminationNote:
      'Stale verification notice — do not treat as confirmed current status without official check.',
  },
  {
    id: 'exp-bx-live-conflict',
    recordLayer: 'editorial',
    sourceId: 'doc-bx-conflict-order',
    pathway: 'livelihood',
    category: 'Conflicting Jurisdiction Notice',
    title: 'Grazing access verification authority discrepancy',
    clauseRef: 'Item 5',
    pageNumber: 2,
    reviewStatus: 'pending_review',
    lastReviewedDate: '2026-11-30',
    reviewerRole: 'Editorial Dispute Triage',
    plainSummary:
      'Flags a jurisdiction mismatch between the district circular and the state addendum. Communities should ask in writing which authority currently certifies grazing-corridor access.',
    localizedSummaries: {
      hi: {
        reviewStatus: 'draft',
        text: 'जिला परिपत्र और राज्य परिशिष्ट के बीच क्षेत्राधिकार में विरोधाभास दर्ज किया गया है।',
      },
      mr: {
        reviewStatus: 'draft',
        text: 'जिल्हा परिपत्रक आणि राज्य परिशिष्ट यामध्ये अधिकारक्षेत्राचा विरोधाभास आढळला आहे.',
      },
    },
    notLegalDeterminationNote:
      'Active discrepancy — not resolved by this application.',
  },
  {
    id: 'exp-iv-land-closure',
    recordLayer: 'editorial',
    sourceId: 'doc-iv-closure-v2',
    pathway: 'land_acquisition',
    category: 'Post-Mining Land Restoration',
    title: 'Reclamation logs and progressive handover disclosures',
    clauseRef: 'Section 9.3(c)',
    pageNumber: 41,
    reviewStatus: 'reviewed',
    lastReviewedDate: '2026-12-18',
    reviewerRole: 'Editorial Environment & R&R Reviewer',
    plainSummary:
      'Outlines how to read published topsoil storage, slope stabilization, and land-return schedule logs alongside community consultation minutes during progressive mine closure.',
    localizedSummaries: {
      hi: {
        reviewStatus: 'pending_review',
        text: 'खदान बंद होने की प्रक्रिया में भूमि पुनर्स्थापन लॉग और सार्वजनिक परामर्श मिनट्स को पढ़ने का मार्गदर्शन।',
      },
      mr: {
        reviewStatus: 'pending_review',
        text: 'खाण बंद करण्याच्या प्रक्रियेत जमीन पुनर्स्थापना नोंदी आणि सार्वजनिक सल्लामसलत इतिवृत्त समजून घेण्यास मदत.',
      },
    },
    notLegalDeterminationNote:
      'Does not certify environmental safety or land title handover completeness.',
  },
];

/**
 * Plan version comparison matrix — compares published commitments across approved plan versions.
 */
export const PLAN_VERSION_COMPARISONS = [
  {
    id: 'cmp-kn-amenities',
    projectId: 'proj-koyla-north',
    baseDocId: 'doc-kn-rr-v1',
    targetDocId: 'doc-kn-rr-v2',
    topic: 'Resettlement Colony Civic Amenity Disclosure',
    pathway: 'displacement',
    baseCommitment: 'Illustrative v1.0 (p.14, §3.2(a)): Annual summary table of planned roads, water, and school infrastructure.',
    targetCommitment: 'Illustrative v2.0 (p.22, §4.1(b)): Quarterly milestone tracker plus Gram Sabha sign-off status field.',
    changeType: 'expanded',
    jurisdictionChanged: true,
    note: 'Authority changed from District Collector alone to State R&R Directorate.',
  },
  {
    id: 'cmp-kn-transit',
    projectId: 'proj-koyla-north',
    baseDocId: 'doc-kn-rr-v1',
    targetDocId: 'doc-kn-corrigendum',
    topic: 'Transit Allowance Documentation Phrasing',
    pathway: 'displacement',
    baseCommitment: 'Illustrative v1.0 (p.14, §3.2(a)): Single reference date without corrigendum clarification.',
    targetCommitment: 'Illustrative v2.1-corr (p.3, Para 2(ii)): Retrospective phrasing clarification for documentation window.',
    changeType: 'corrected',
    jurisdictionChanged: true,
    note: 'Confirm exact cut-off wording against the official signed corrigendum PDF.',
  },
  {
    id: 'cmp-kn-livelihood',
    projectId: 'proj-koyla-north',
    baseDocId: 'doc-kn-rr-v1',
    targetDocId: 'doc-kn-rr-v2',
    topic: 'Livelihood Restoration Review Cadence',
    pathway: 'livelihood',
    baseCommitment: 'Illustrative v1.0: No quarterly livelihood batch publication schedule recorded in baseline.',
    targetCommitment: 'Illustrative v2.0 (p.22, §4.1(b)): Adds quarterly livelihood training review schedule.',
    changeType: 'expanded',
    jurisdictionChanged: true,
    note: 'Baseline did not include a dedicated livelihood cadence section.',
  },
  {
    id: 'cmp-bx-grazing',
    projectId: 'proj-bauxite-ridge',
    baseDocId: 'doc-bx-renewal-v1',
    targetDocId: 'doc-bx-conflict-order',
    topic: 'Grazing-Corridor Verification Authority',
    pathway: 'livelihood',
    baseCommitment: 'Illustrative Addendum v1.0 (p.18, Clause 7.4): Assigned to State Mining & R&R Tribunal Oversight.',
    targetCommitment: 'Illustrative Circular v1.1 (p.2, Item 5): Names Sub-Divisional Magistrate.',
    changeType: 'conflicting',
    jurisdictionChanged: true,
    note: 'Unresolved conflict — requires written clarification from the competent state department.',
  },
];

/**
 * Official grievance & appeal channels.
 * Never fabricates phone numbers, email addresses, or case-officer names.
 */
export const GRIEVANCE_CHANNELS = [
  {
    id: 'grv-kn-1',
    projectId: 'proj-koyla-north',
    level: 'Tier 1 — Project / District Desk',
    authorityName: 'District R&R Committee Grievance Window (Illustrative)',
    jurisdiction: 'State R&R Directorate & District R&R Committee',
    publishedStatus: 'portal_reference_only',
    officialUrl: 'https://dolr.gov.in/',
    filingSteps: 'Submit written representation referencing public notice number and ask for a stamped acknowledgement date.',
    contactAvailability: 'Direct local email/phone not indexed here — verify current office desk on the official state portal.',
    lastVerifiedDate: '2026-12-10',
  },
  {
    id: 'grv-kn-2',
    projectId: 'proj-koyla-north',
    level: 'Tier 2 — Statutory Appeal / R&R Authority',
    authorityName: 'State R&R Authority / Appellate Desk (Illustrative)',
    jurisdiction: 'State R&R Directorate & District R&R Committee',
    publishedStatus: 'needs_verification',
    officialUrl: 'https://coal.gov.in/',
    filingSteps: 'Attach prior stamped acknowledgement reference and copy of the contested plan clause/page number.',
    contactAvailability: 'Contact details not published in this index. Manual editorial check required before citing helpline numbers.',
    lastVerifiedDate: '2026-09-01',
  },
  {
    id: 'grv-bx-1',
    projectId: 'proj-bauxite-ridge',
    level: 'Tier 1 — State Mining Grievance Portal',
    authorityName: 'State Mining & R&R Oversight Reference',
    jurisdiction: 'State Mining & R&R Tribunal Oversight',
    publishedStatus: 'portal_reference_only',
    officialUrl: 'https://mines.gov.in/',
    filingSteps: 'Record discrepancy between conflicting circular and addendum clause numbers; request written clarification.',
    contactAvailability: 'Use only official `.gov.in` portals; no phone/email numbers fabricated here.',
    lastVerifiedDate: '2026-11-28',
  },
  {
    id: 'grv-iv-1',
    projectId: 'proj-iron-closure',
    level: 'Tier 1 — Mine Closure Monitoring Cell',
    authorityName: 'Regional Mine Closure Monitoring Authority (Illustrative)',
    jurisdiction: 'Regional Mine Closure Monitoring Authority',
    publishedStatus: 'not_published',
    officialUrl: 'https://www.india.gov.in/',
    filingSteps: 'Ask the regional office to confirm the active post-closure grievance channel and log the dated reply reference.',
    contactAvailability: 'Local grievance contact schedule is currently unpublished in this navigator.',
    lastVerifiedDate: '2026-12-05',
  },
];

/**
 * Community meeting summaries — strictly separating verified facts (source-linked)
 * from anonymized resident feedback (never personal case files or IDs).
 */
export const MEETING_SUMMARIES = [
  {
    id: 'mtg-kn-2026-11',
    projectId: 'proj-koyla-north',
    phaseId: 'phase-2',
    title: 'Quarterly Gram Sabha Consultation — Phase II Colony Milestones (Illustrative)',
    meetingDate: '2026-11-18',
    jurisdiction: 'State R&R Directorate & District R&R Committee',
    reviewStatus: 'reviewed',
    sourceDocId: 'doc-kn-rr-v2',
    verifiedFacts: [
      'Meeting notice was recorded under Phase II plan DEMO/RR/KN/2024/V2 (Section 4.1(b), p.22).',
      'Corrigendum DEMO/CORR/KN/2026/04 (Para 2(ii), p.3) was tabled for reference.',
      'Annexure IV plot allocation map was confirmed as pending public upload.',
    ],
    residentFeedback: [
      'Residents requested printed local-language copies of the corrigendum at the Panchayat notice board.',
      'Participants raised questions about seasonal water-access timelines near the resettlement site (unverified feedback — pending official reply).',
      'Elders asked for advance notice before scheduling livelihood training batches.',
    ],
  },
  {
    id: 'mtg-iv-2026-10',
    projectId: 'proj-iron-closure',
    phaseId: 'phase-closure',
    title: 'Progressive Closure Public Review Meeting (Illustrative)',
    meetingDate: '2026-10-24',
    jurisdiction: 'Regional Mine Closure Monitoring Authority',
    reviewStatus: 'pending_review',
    sourceDocId: 'doc-iv-closure-v2',
    verifiedFacts: [
      'Agenda referenced Progressive Closure Plan v2.0 (Section 9.3(c), p.41).',
      'Monitoring authority acknowledged transfer of jurisdiction from DMF Cell.',
    ],
    residentFeedback: [
      'Community representatives requested clearer disclosure of topsoil restoration logs before handover.',
      'Questions asked on post-closure maintenance responsibility (pending formal written minute confirmation).',
    ],
  },
];

/**
 * Default checklist templates for evidence preparation & official meeting questions.
 * Explicitly excludes beneficiary identity documents and personal case files.
 */
export const CHECKLIST_TEMPLATES = [
  {
    id: 'chk-notice-date',
    pathway: 'land_acquisition',
    label: 'Recorded official notice number, issuing authority, and displayed date (no personal IDs).',
  },
  {
    id: 'chk-clause-page',
    pathway: 'land_acquisition',
    label: 'Matched the notice reference to exact source clause and document page number.',
  },
  {
    id: 'chk-jurisdiction',
    pathway: 'land_acquisition',
    label: 'Confirmed current authority jurisdiction (checked for Phase I → II/III transfers).',
  },
  {
    id: 'chk-meeting-date',
    pathway: 'displacement',
    label: 'Logged Gram Sabha / public consultation date and requested signed minutes reference.',
  },
  {
    id: 'chk-corrigendum',
    pathway: 'displacement',
    label: 'Checked whether any corrigendum or superseded plan alters the cited clause.',
  },
  {
    id: 'chk-missing-annex',
    pathway: 'displacement',
    label: 'Flagged any missing or unavailable annexures for editorial or public-disclosure follow-up.',
  },
  {
    id: 'chk-livelihood-schedule',
    pathway: 'livelihood',
    label: 'Recorded published training / livelihood consultation dates and hosting agency.',
  },
  {
    id: 'chk-ack-ref',
    pathway: 'livelihood',
    label: 'Saved masked acknowledgement reference (do NOT enter Aadhaar, PAN, bank, or phone numbers).',
  },
];

export const QUESTION_TEMPLATES = [
  {
    id: 'q-current-order',
    pathway: 'land_acquisition',
    text: 'Which approved plan version and gazette/order number currently govern our village/block?',
  },
  {
    id: 'q-jurisdiction',
    pathway: 'land_acquisition',
    text: 'Has authority jurisdiction changed between project phases, and which office now accepts objections?',
  },
  {
    id: 'q-missing-annex',
    pathway: 'displacement',
    text: 'When will missing annexures (such as plot maps or amenity completion logs) be published on an official portal?',
  },
  {
    id: 'q-transit-corr',
    pathway: 'displacement',
    text: 'Please provide a stamped copy of the latest corrigendum clarifying transit support wording.',
  },
  {
    id: 'q-livelihood-conflict',
    pathway: 'livelihood',
    text: 'Which office has final authority where district circulars and state lease addenda conflict?',
  },
  {
    id: 'q-minutes',
    pathway: 'livelihood',
    text: 'Where are signed consultation minutes published showing both official responses and resident questions?',
  },
];
