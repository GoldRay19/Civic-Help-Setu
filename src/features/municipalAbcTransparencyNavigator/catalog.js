/**
 * @file catalog.js
 * @description Structured statutory and official-source catalog for the
 * Municipal Animal Birth Control (ABC) Programme Transparency Navigator (#7328).
 *
 * Framework references:
 * - Prevention of Cruelty to Animals Act, 1960
 * - Animal Birth Control Rules, 2023 (notified 10 March 2023, superseding the 2001 Rules)
 *
 * Civic Help Setu is an independent informational platform. This catalog contains:
 * - Verified top-level official HTTPS .gov.in / .nic.in portal references only
 * - Clearly labelled illustrative_demo edge-case entries for [UNAVAILABLE] / [CONFLICT]
 * - Zero live sterilization counts, contractor phone numbers, tender values,
 *   fabricated fees/deadlines, feeder GPS coordinates, or personal data.
 */

export const GUIDE_META = Object.freeze({
  issueNumber: 7328,
  slug: 'municipal-animal-birth-control-transparency-navigator',
  title: 'Municipal Animal Birth Control Programme Transparency Navigator',
  referenceDate: '2026-12-29',
  staleThresholdDays: 180,
  disclaimer:
    'Civic Help Setu is an independent information and navigation aid only — NOT a government service, AWBI/DAHD portal, municipal grievance desk, emergency dispatch system, or veterinary/medical advice tool. It does not guarantee programme outcomes or show live sterilization counts.',
  safetyNotice:
    'Do NOT attempt to catch, restrain, relocate, inject, or treat stray animals yourself. Untrained handling risks serious injury and distress to both people and animals. Maintain a safe distance and contact only your authorised municipal veterinary unit or AWBI-recognised Animal Welfare Organisation (AWO). For human safety emergencies call 112; after any bite or scratch, seek prompt medical care at a clinic or hospital.',
});

export const AUTHORITY_TIERS = Object.freeze([
  {
    id: 'central',
    label: 'Central / National (AWBI & DAHD)',
    shortLabel: 'Central',
    authorityName: 'Animal Welfare Board of India (AWBI) & DAHD',
    roleSummary:
      'Frames Animal Birth Control Rules, 2023 under the PCA Act, 1960, issues Project Recognition certificates to AWOs/implementing agencies, and publishes national SOPs and monitoring frameworks. Does not run daily ward-level captures.',
    sourceUrl: 'https://awbi.gov.in/',
    lastVerifiedAt: '2026-12-29',
  },
  {
    id: 'state',
    label: 'State / UT (State AWB & Animal Husbandry Dept)',
    shortLabel: 'State / UT',
    authorityName: 'State Animal Welfare Board / Animal Husbandry Department',
    roleSummary:
      'Coordinates state-level advisories, monitoring committees, veterinary surgeon oversight, and compliance reviews across Urban Local Bodies (ULBs) and panchayats. Specific monitoring portals vary by state.',
    sourceUrl: 'https://dahd.nic.in/',
    lastVerifiedAt: '2026-12-29',
  },
  {
    id: 'district',
    label: 'District (District Administration / SPCA)',
    shortLabel: 'District',
    authorityName: 'District Administration & District SPCA / Monitoring Committee',
    roleSummary:
      'Supports inter-agency coordination between municipal bodies, veterinary departments, and District Society for Prevention of Cruelty to Animals (SPCA) units, including notice review and escalation support.',
    sourceUrl: 'https://services.india.gov.in/',
    lastVerifiedAt: '2026-12-29',
  },
  {
    id: 'local_body',
    label: 'Local Body / Municipality (ULB / Panchayat)',
    shortLabel: 'Local Body',
    authorityName: 'Municipal Corporation / Municipality / Panchayat Veterinary Cell',
    roleSummary:
      'Directly responsible under ABC Rules, 2023 for carrying out humane sterilisation and anti-rabies vaccination programmes jointly via authorised centres or AWBI-recognised AWOs, and for publishing local contact channels.',
    sourceUrl: 'https://mohua.gov.in/',
    lastVerifiedAt: '2026-12-29',
  },
]);

export const PATHWAY_OPTIONS = Object.freeze([
  {
    id: 'verify_authorised_programme',
    label: 'Verify Authorised ABC Programme / AWO',
    shortLabel: 'Verify Authority',
    description:
      'Check whether an ABC centre or Animal Welfare Organisation (AWO) holds valid AWBI Project Recognition and an active municipal mandate.',
    primaryTier: 'local_body',
    feeNote:
      'No citizen fee applies to inspect publicly disclosed municipal notices or AWBI recognition lists. Confirm official RTI fee rules separately if filing an information request.',
    feeSourceUrl: 'https://www.indiacode.nic.in/',
    deadlineNote:
      'No live expiry lookup is integrated. Check the issue and validity dates directly on the AWBI Project Recognition certificate or municipal work order.',
    deadlineSourceUrl: 'https://awbi.gov.in/',
  },
  {
    id: 'report_service_gap',
    label: 'Report a Municipal Service Gap or Compliance Issue',
    shortLabel: 'Report Service Gap',
    description:
      'Organise non-personal evidence and route a service-gap complaint (missed ward coverage, unrecognised operator, expired notice, or alleged relocation/cruelty) to the right authority.',
    primaryTier: 'local_body',
    feeNote:
      'Citizen grievance submission on official municipal portals or CPGRAMS (for central AWBI/DAHD matters only) carries no portal filing fee. Do not pay intermediaries.',
    feeSourceUrl: 'https://pgportal.gov.in/',
    deadlineNote:
      'Local grievance acknowledgement timelines depend on each municipality’s citizen charter. Confirm the published SLA on your local body’s official portal.',
    deadlineSourceUrl: 'https://mohua.gov.in/',
  },
  {
    id: 'sterilisation_vaccination_oversight',
    label: 'Understand Sterilisation & Vaccination Oversight',
    shortLabel: 'Oversight Guide',
    description:
      'Review how lawful humane catching, surgical sterilisation, anti-rabies vaccination, ear-notching, post-operative holding, and same-location release are overseen under ABC Rules, 2023.',
    primaryTier: 'central',
    feeNote:
      'ABC sterilisation and anti-rabies vaccination for community dogs is a municipal public-health programme duty — citizens are not directed to fund or perform surgery themselves.',
    feeSourceUrl: 'https://dahd.nic.in/',
    deadlineNote:
      'Statutory surgical, holding, and post-operative protocols are set by ABC Rules, 2023 and AWBI SOPs. Do not treat local summaries as live operational schedules.',
    deadlineSourceUrl: 'https://awbi.gov.in/',
  },
  {
    id: 'rwa_community_coordination',
    label: 'RWA / Community Peaceful Coordination & Feeding',
    shortLabel: 'RWA Coordination',
    description:
      'Understand neutral coordination principles for Resident Welfare Associations (RWAs) and residents regarding designated feeding points and peaceful conflict reduction without exposing private locations.',
    primaryTier: 'local_body',
    feeNote:
      'No official fee applies to peaceful RWA-municipal coordination or reviewing ABC Rules, 2023 guidance.',
    feeSourceUrl: 'https://awbi.gov.in/',
    deadlineNote:
      'Any dispute resolution schedule depends on the local Animal Birth Control Monitoring Committee or municipal liaison officer. Confirm locally.',
    deadlineSourceUrl: 'https://www.indiacode.nic.in/',
  },
]);

export const CONCERN_CATEGORIES = Object.freeze([
  {
    id: 'missed_coverage',
    label: 'Missed sterilisation / vaccination coverage in a ward or zone',
    requiresUrgentSafetyRedirect: false,
    riskNote: 'Route to the local body veterinary cell with zone/ward label only (no exact street pins or feeder addresses).',
    recommendedSourceId: 'src-awbi-portal',
  },
  {
    id: 'unrecognised_operator',
    label: 'Unverified or unrecognised catching / ABC operator',
    requiresUrgentSafetyRedirect: false,
    riskNote: 'Under ABC Rules, 2023, implementing AWOs require AWBI Project Recognition. Ask the ULB in writing to confirm authorisation.',
    recommendedSourceId: 'src-awbi-portal',
  },
  {
    id: 'relocation_or_cruelty',
    label: 'Alleged illegal relocation or inhumane handling',
    requiresUrgentSafetyRedirect: true,
    riskNote:
      'ABC Rules, 2023 prohibit arbitrary relocation of stray dogs from their area. Never confront handlers physically — document safely from a distance and escalate through official ULB, District SPCA, State AWB, or 112 (if immediate human danger exists).',
    recommendedSourceId: 'src-india-code',
  },
  {
    id: 'vaccination_record_audit',
    label: 'Missing / outdated public vaccination or sterilisation disclosures',
    requiresUrgentSafetyRedirect: false,
    riskNote: 'Request aggregate ward/zone disclosures (not personal complainant records) from the municipal veterinary cell or via official transparency channels.',
    recommendedSourceId: 'src-dahd-portal',
  },
  {
    id: 'post_release_welfare',
    label: 'Post-operative or visibly sick/injured animal (safe-distance request)',
    requiresUrgentSafetyRedirect: true,
    riskNote:
      'Do NOT handle, transport, or medicate the animal yourself. Report through the official municipal veterinary helpline or AWBI-recognised shelter channel from a safe distance.',
    recommendedSourceId: 'src-errss-112',
  },
  {
    id: 'bite_or_rabies_exposure',
    label: 'Human bite, scratch, or rabies exposure concern',
    requiresUrgentSafetyRedirect: true,
    riskNote:
      'This navigator does NOT provide medical advice or emergency triage. For a human bite or scratch, seek prompt medical evaluation at a hospital/clinic immediately (and call 112 for urgent human emergencies). Separate public-health care from ABC compliance reporting.',
    recommendedSourceId: 'src-ncdc-rabies',
  },
]);

export const JURISDICTION_PROFILES = Object.freeze([
  {
    id: 'national_central',
    name: 'Central / National (All India)',
    authority: 'Animal Welfare Board of India (AWBI) & DAHD',
    portalUrl: 'https://awbi.gov.in/',
    secondaryPortalUrl: 'https://dahd.nic.in/',
    ruleVersion: 'ABC Rules, 2023 (notified 10 March 2023; PCA Act, 1960)',
    lastVerifiedAt: '2026-12-29',
    freshnessState: 'verified',
    coverageNote:
      'Baseline national statutory framework. Local execution, ward schedules, and grievance SLAs must always be verified on the specific municipality’s official portal.',
    grievanceNote:
      'CPGRAMS (https://pgportal.gov.in/) applies only to Central Government matters (such as AWBI/DAHD oversight), not routine municipal capture requests.',
    sourceId: 'src-awbi-portal',
  },
  {
    id: 'maharashtra',
    name: 'Maharashtra',
    authority: 'Dept of Animal Husbandry, Maharashtra & Urban Local Bodies (e.g., BMC)',
    portalUrl: 'https://ahd.maharashtra.gov.in/',
    secondaryPortalUrl: 'https://portal.mcgm.gov.in/',
    ruleVersion: 'ABC Rules, 2023 + State/ULB compliance circulars',
    lastVerifiedAt: '2026-12-29',
    freshnessState: 'verified',
    coverageNote:
      'State Animal Husbandry issues veterinary directives; Urban Local Bodies (such as Brihanmumbai Municipal Corporation) run local ABC centres with AWBI-recognised partners. Verify city-specific circulars on your own ULB portal.',
    grievanceNote:
      'Submit ward-level service-gap issues to the concerned municipal corporation veterinary health department first before escalating to state oversight.',
    sourceId: 'src-mh-ahd',
  },
  {
    id: 'karnataka',
    name: 'Karnataka',
    authority: 'Dept of Animal Husbandry & Veterinary Services (AHVS) & ULBs (e.g., BBMP)',
    portalUrl: 'https://ahvs.kar.nic.in/',
    secondaryPortalUrl: 'https://bbmp.gov.in/',
    ruleVersion: 'ABC Rules, 2023 + State/ULB implementation notices',
    lastVerifiedAt: '2026-12-29',
    freshnessState: 'verified',
    coverageNote:
      'AHVS Karnataka publishes veterinary frameworks; municipal corporations (such as BBMP in Bengaluru) administer zone-level ABC and anti-rabies vaccination programmes. Confirm current zone schedules locally.',
    grievanceNote:
      'Keep municipal zone reference IDs separate from personal details when following up on missed coverage or contractor verification.',
    sourceId: 'src-ka-ahvs',
  },
  {
    id: 'tamil_nadu',
    name: 'Tamil Nadu',
    authority: 'Tamil Nadu Animal Welfare Board (TNAWB)',
    portalUrl: 'https://tnawb.tn.gov.in/',
    secondaryPortalUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    ruleVersion: 'ABC Rules, 2023 + TNAWB State ABC Monitoring Portal',
    lastVerifiedAt: '2026-12-29',
    freshnessState: 'verified',
    coverageNote:
      'TNAWB hosts an official state ABC monitoring reference portal for municipal coordination and oversight. Always confirm live operational availability directly on tnawb.tn.gov.in.',
    grievanceNote:
      'Use TNAWB and your local municipal corporation channels for state/local ABC compliance queries.',
    sourceId: 'src-tn-awb',
  },
  {
    id: 'kerala',
    name: 'Kerala',
    authority: 'Local Self Government Department (LSGD), Kerala',
    portalUrl: 'https://lsgd.kerala.gov.in/',
    secondaryPortalUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    ruleVersion: 'ABC Rules, 2023 + LSGD local-body implementation framework',
    lastVerifiedAt: '2026-12-29',
    freshnessState: 'verified',
    coverageNote:
      'LSGD coordinates intensified ABC implementation across urban local bodies and district/block panchayats in alignment with AWBI protocols. Confirm ward-level camps with your local body.',
    grievanceNote:
      'Route service-gap inquiries to the concerned local self-government veterinary office or district monitoring committee.',
    sourceId: 'src-kl-lsgd',
  },
  {
    id: 'delhi',
    name: 'NCT of Delhi',
    authority: 'Municipal Corporation of Delhi (MCD) & Development Dept, NCT of Delhi',
    portalUrl: 'https://mcdonline.nic.in/',
    secondaryPortalUrl: 'https://development.delhi.gov.in/',
    ruleVersion: 'ABC Rules, 2023 + Legacy zonal ABC centre notices',
    lastVerifiedAt: '2026-04-15',
    freshnessState: 'outdated',
    coverageNote:
      'Reference record is older than 180 days from the catalog verification date and is automatically flagged [OUTDATED]. Confirm current active ABC centres, hours, and partner AWOs directly with MCD.',
    grievanceNote:
      'Do not rely on archived zonal centre lists without re-checking MCD’s current official veterinary services notice.',
    sourceId: 'src-dl-mcd',
  },
  {
    id: 'uttar_pradesh',
    name: 'Uttar Pradesh',
    authority: 'UP Animal Husbandry Department & Local Nagar Nigams / ULBs',
    portalUrl: 'https://animalhusb.upsdc.gov.in/',
    secondaryPortalUrl: 'https://mohua.gov.in/',
    ruleVersion: 'ABC Rules, 2023 — verify state circular vs local Nagar Nigam tender notice',
    lastVerifiedAt: '2026-12-29',
    freshnessState: 'conflicting',
    coverageNote:
      'State-level advisories and individual Nagar Nigam notices may publish differing schedules, reporting formats, or partner lists. Flagged [CONFLICT] until you confirm the latest notice with your local ULB.',
    grievanceNote:
      'When state and municipal notices disagree, cite the exact notice date and issuing office when requesting written clarification.',
    sourceId: 'src-up-ahd',
  },
  {
    id: 'other_state',
    name: 'Other State / Union Territory (Confirm Locally)',
    authority: 'Concerned State/UT Animal Husbandry Dept & Municipal Body',
    portalUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    secondaryPortalUrl: 'https://services.india.gov.in/',
    ruleVersion: 'ABC Rules, 2023 (baseline) — State/ULB rules not loaded',
    lastVerifiedAt: '2026-12-29',
    freshnessState: 'incomplete',
    coverageNote:
      'State-specific ABC monitoring portal details are not yet recorded in this static catalog. Flagged [INCOMPLETE] — we never invent local fees, timelines, or helpline numbers. Locate your official State/UT portal via the National Portal of India.',
    grievanceNote:
      'Start with your State/UT Urban Development or Animal Husbandry website and your local municipal corporation grievance cell.',
    sourceId: 'src-india-portal',
  },
]);

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'src-awbi-portal',
    title: 'Animal Welfare Board of India (AWBI) — ABC Rules, Recognition & Guidelines',
    authority: 'Animal Welfare Board of India',
    sourceUrl: 'https://awbi.gov.in/',
    lastVerifiedAt: '2026-12-29',
    geography: 'All India',
    ruleVersion: 'ABC Rules, 2023 / AWBI Recognition Framework',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Central statutory body overseeing Project Recognition for AWOs/municipal ABC centres, SOPs, and national monitoring standards.',
  },
  {
    id: 'src-dahd-portal',
    title: 'Department of Animal Husbandry and Dairying (DAHD)',
    authority: 'Ministry of Fisheries, Animal Husbandry and Dairying',
    sourceUrl: 'https://dahd.nic.in/',
    lastVerifiedAt: '2026-12-29',
    geography: 'All India',
    ruleVersion: 'Central ABC Notification & Advisories',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Publishes national policies, advisories to states, and Animal Birth Control Rules, 2023 updates.',
  },
  {
    id: 'src-india-code',
    title: 'India Code — Prevention of Cruelty to Animals Act, 1960 & Rules',
    authority: 'Legislative Department, Ministry of Law and Justice',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerifiedAt: '2026-12-29',
    geography: 'All India',
    ruleVersion: 'PCA Act, 1960 (parent statute)',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Official statutory repository for verifying the parent Act and delegated rules.',
  },
  {
    id: 'src-mohua-portal',
    title: 'Ministry of Housing and Urban Affairs (MoHUA) — ULB Governance',
    authority: 'Ministry of Housing and Urban Affairs',
    sourceUrl: 'https://mohua.gov.in/',
    lastVerifiedAt: '2026-12-29',
    geography: 'All India (Urban Local Bodies)',
    ruleVersion: 'ULB Governance Framework',
    tier: 'local_body',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Central reference for urban local body responsibilities and municipal governance frameworks.',
  },
  {
    id: 'src-cpgrams',
    title: 'CPGRAMS — Central Public Grievance Redressal Portal',
    authority: 'DARPG, Government of India',
    sourceUrl: 'https://pgportal.gov.in/',
    lastVerifiedAt: '2026-12-29',
    geography: 'Central Government matters only',
    ruleVersion: 'Central Grievance Redressal Portal',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Use only for matters within Central Government jurisdiction (e.g., AWBI/DAHD oversight), not routine local ward captures.',
  },
  {
    id: 'src-services-india',
    title: 'National Government Services Portal',
    authority: 'Government of India (NIC)',
    sourceUrl: 'https://services.india.gov.in/',
    lastVerifiedAt: '2026-12-29',
    geography: 'All India',
    ruleVersion: 'National Services Directory',
    tier: 'district',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Official directory to locate district and state citizen services and public offices.',
  },
  {
    id: 'src-india-portal',
    title: 'National Portal of India — State & UT Official Websites Directory',
    authority: 'National Informatics Centre (NIC)',
    sourceUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    lastVerifiedAt: '2026-12-29',
    geography: 'All States & UTs',
    ruleVersion: 'State/UT Official Directory',
    tier: 'state',
    freshnessState: 'incomplete',
    dataKind: 'official_reference',
    note: 'Starting directory when a State/UT’s dedicated ABC monitoring portal is not yet catalogued here.',
  },
  {
    id: 'src-errss-112',
    title: 'Emergency Response Support System (112 India)',
    authority: 'Ministry of Home Affairs',
    sourceUrl: 'https://112.gov.in/',
    lastVerifiedAt: '2026-12-29',
    geography: 'All India',
    ruleVersion: 'Emergency Human Safety Response',
    tier: 'district',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'For urgent human safety emergencies only — not for routine ABC scheduling queries.',
  },
  {
    id: 'src-ncdc-rabies',
    title: 'NCDC — National Rabies Control Programme Reference',
    authority: 'National Centre for Disease Control (MoHFW)',
    sourceUrl: 'https://ncdc.mohfw.gov.in/',
    lastVerifiedAt: '2026-12-29',
    geography: 'All India',
    ruleVersion: 'NRCP Public Health Reference',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Public-health cross-reference only. Seek clinical medical evaluation after any bite or scratch; this tool offers zero medical advice.',
  },
  {
    id: 'src-mh-ahd',
    title: 'Maharashtra Department of Animal Husbandry',
    authority: 'Government of Maharashtra',
    sourceUrl: 'https://ahd.maharashtra.gov.in/',
    lastVerifiedAt: '2026-12-29',
    geography: 'Maharashtra',
    ruleVersion: 'State Animal Husbandry Portal',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'State veterinary authority portal for circulars and district animal husbandry coordination.',
  },
  {
    id: 'src-mh-bmc',
    title: 'Brihanmumbai Municipal Corporation (BMC / MCGM) Official Portal',
    authority: 'Brihanmumbai Municipal Corporation',
    sourceUrl: 'https://portal.mcgm.gov.in/',
    lastVerifiedAt: '2026-12-29',
    geography: 'Mumbai, Maharashtra',
    ruleVersion: 'Municipal Corporation Portal',
    tier: 'local_body',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Example major ULB portal; verify other Maharashtra cities on their own official corporation websites.',
  },
  {
    id: 'src-ka-ahvs',
    title: 'Karnataka Dept of Animal Husbandry and Veterinary Services',
    authority: 'Government of Karnataka',
    sourceUrl: 'https://ahvs.kar.nic.in/',
    lastVerifiedAt: '2026-12-29',
    geography: 'Karnataka',
    ruleVersion: 'State Veterinary Services Portal',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'State department portal supporting veterinary governance across Karnataka districts.',
  },
  {
    id: 'src-ka-bbmp',
    title: 'Bruhat Bengaluru Mahanagara Palike (BBMP) Official Portal',
    authority: 'BBMP, Karnataka',
    sourceUrl: 'https://bbmp.gov.in/',
    lastVerifiedAt: '2026-12-29',
    geography: 'Bengaluru, Karnataka',
    ruleVersion: 'Municipal Corporation Portal',
    tier: 'local_body',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Example Karnataka ULB portal; confirm live zonal ABC updates and tenders directly on bbmp.gov.in.',
  },
  {
    id: 'src-tn-awb',
    title: 'Tamil Nadu Animal Welfare Board (TNAWB) & ABC Portal',
    authority: 'Government of Tamil Nadu',
    sourceUrl: 'https://tnawb.tn.gov.in/',
    lastVerifiedAt: '2026-12-29',
    geography: 'Tamil Nadu',
    ruleVersion: 'State AWB & ABC Monitoring Portal',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Official state portal for Tamil Nadu ABC monitoring and coordination.',
  },
  {
    id: 'src-kl-lsgd',
    title: 'Local Self Government Department (LSGD), Kerala',
    authority: 'Government of Kerala',
    sourceUrl: 'https://lsgd.kerala.gov.in/',
    lastVerifiedAt: '2026-12-29',
    geography: 'Kerala',
    ruleVersion: 'LSGD Local-Body ABC Framework',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'State department overseeing urban local bodies and panchayat ABC implementation in Kerala.',
  },
  {
    id: 'src-dl-mcd',
    title: 'Municipal Corporation of Delhi (MCD) Online Portal',
    authority: 'Municipal Corporation of Delhi',
    sourceUrl: 'https://mcdonline.nic.in/',
    lastVerifiedAt: '2026-04-15',
    geography: 'NCT of Delhi',
    ruleVersion: 'Legacy MCD Zonal Notice Reference',
    tier: 'local_body',
    freshnessState: 'outdated',
    dataKind: 'official_reference',
    note: 'Last verified more than 180 days ago; automatically marked [OUTDATED] until current zonal centre details are re-verified.',
  },
  {
    id: 'src-dl-dev',
    title: 'Development Department, NCT of Delhi',
    authority: 'Government of NCT of Delhi',
    sourceUrl: 'https://development.delhi.gov.in/',
    lastVerifiedAt: '2026-04-15',
    geography: 'NCT of Delhi',
    ruleVersion: 'State Animal Welfare Coordination',
    tier: 'state',
    freshnessState: 'outdated',
    dataKind: 'official_reference',
    note: 'Older than 180 days — re-verify active Delhi SPCA/ABC notifications before citing.',
  },
  {
    id: 'src-up-ahd',
    title: 'Uttar Pradesh Animal Husbandry Department',
    authority: 'Government of Uttar Pradesh',
    sourceUrl: 'https://animalhusb.upsdc.gov.in/',
    lastVerifiedAt: '2026-12-29',
    geography: 'Uttar Pradesh',
    ruleVersion: 'State Advisory — verify against ULB Nagar Nigam notices',
    tier: 'state',
    freshnessState: 'conflicting',
    dataKind: 'official_reference',
    note: 'Flagged [CONFLICT] because state advisories and individual Nagar Nigam public notices can differ in schedule format and partner listings.',
  },
  {
    id: 'src-demo-unavailable',
    title: 'Illustrative Example: Ward-Level ABC Schedule PDF Temporarily Unreachable',
    authority: 'Illustrative Example (Not a Live Record)',
    sourceUrl: 'https://services.india.gov.in/',
    lastVerifiedAt: '2026-12-29',
    geography: 'Illustrative — Any Urban Local Body',
    ruleVersion: 'Demo edge-case record',
    tier: 'local_body',
    freshnessState: 'unavailable',
    dataKind: 'illustrative_demo',
    note: 'Demonstrates how this navigator transparently marks an unreachable municipal schedule rather than inventing dates or counts.',
  },
  {
    id: 'src-demo-conflict',
    title: 'Illustrative Example: Conflicting State Circular vs. Municipal Work Order Dates',
    authority: 'Illustrative Example (Not a Live Record)',
    sourceUrl: 'https://mohua.gov.in/',
    lastVerifiedAt: '2026-12-29',
    geography: 'Illustrative — Any State / ULB',
    ruleVersion: 'Demo edge-case record',
    tier: 'local_body',
    freshnessState: 'conflicting',
    dataKind: 'illustrative_demo',
    note: 'Demonstrates how conflicting authority notices stay flagged for written clarification instead of choosing one silently.',
  },
]);

export const EVIDENCE_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'chk-confirm-ulb',
    pathways: ['verify_authorised_programme', 'report_service_gap', 'rwa_community_coordination'],
    title: 'Confirm responsible municipal body (ULB / Panchayat)',
    detail: 'Record only the official body name and broad ward/zone label from a .gov.in / .nic.in portal — never exact private addresses or feeder coordinates.',
    required: true,
    sourceUrl: 'https://mohua.gov.in/',
  },
  {
    id: 'chk-awbi-recognition',
    pathways: ['verify_authorised_programme', 'report_service_gap', 'sterilisation_vaccination_oversight'],
    title: 'Check AWBI Project Recognition status',
    detail: 'Under ABC Rules, 2023, any AWO executing an ABC programme must hold valid AWBI Project Recognition. Note the certificate reference and validity period if publicly posted.',
    required: true,
    sourceUrl: 'https://awbi.gov.in/',
  },
  {
    id: 'chk-public-notice-date',
    pathways: ['verify_authorised_programme', 'report_service_gap'],
    title: 'Capture publication date and issuing office of the latest notice/tender',
    detail: 'Helps detect outdated (>180 days) or superseded schedules when comparing state vs. municipal disclosures.',
    required: true,
    sourceUrl: 'https://dahd.nic.in/',
  },
  {
    id: 'chk-safe-distance',
    pathways: ['report_service_gap', 'sterilisation_vaccination_oversight', 'rwa_community_coordination'],
    title: 'Confirm zero untrained animal handling',
    detail: 'Verify that no resident is being instructed to catch, restrain, medicate, or relocate animals. Keep observations strictly non-invasive and at a safe distance.',
    required: true,
    sourceUrl: 'https://awbi.gov.in/',
  },
  {
    id: 'chk-no-relocation-check',
    pathways: ['report_service_gap', 'sterilisation_vaccination_oversight'],
    title: 'Check adherence to same-location release (no relocation)',
    detail: 'Document the broad zone/date if an unverified relocation is suspected, without confronting workers physically or naming individuals.',
    required: false,
    sourceUrl: 'https://www.indiacode.nic.in/',
  },
  {
    id: 'chk-ear-notch-protocol',
    pathways: ['sterilisation_vaccination_oversight'],
    title: 'Review lawful identification & anti-rabies vaccination protocols',
    detail: 'Understand official ABC Rules, 2023 ear-notching, surgical care, post-operative holding, and anti-rabies vaccination record standards published by AWBI.',
    required: true,
    sourceUrl: 'https://awbi.gov.in/',
  },
  {
    id: 'chk-aggregate-only',
    pathways: ['report_service_gap', 'sterilisation_vaccination_oversight', 'verify_authorised_programme'],
    title: 'Strip personal identifiers and sensitive locations',
    detail: 'Remove feeder names, complainant phone numbers, home addresses, Aadhaar/PAN, and GPS coordinates before sharing a service-gap summary.',
    required: true,
    sourceUrl: 'https://services.india.gov.in/',
  },
  {
    id: 'chk-rwa-designated-point',
    pathways: ['rwa_community_coordination'],
    title: 'Document neutral RWA coordination request (no private feeder list)',
    detail: 'Use ward-level municipal liaison channels to discuss designated feeding areas and sanitation without publishing names or exact doorstep locations.',
    required: true,
    sourceUrl: 'https://awbi.gov.in/',
  },
  {
    id: 'chk-written-acknowledgement',
    pathways: ['report_service_gap', 'verify_authorised_programme'],
    title: 'Save official grievance acknowledgement date (no personal secrets)',
    detail: 'Keep the date you filed with the ULB so you can plan non-binding follow-up checks. Do not enter live personal IDs or OTPs here.',
    required: false,
    sourceUrl: 'https://pgportal.gov.in/',
  },
]);

export const OVERSIGHT_STAGES = Object.freeze([
  {
    id: 'stg-mandate',
    order: 1,
    title: '1. Mandate & AWBI Recognition',
    summary: 'Confirm that the municipality or contracted AWO has documented authority and current AWBI Project Recognition before operations.',
    safeguard: 'Unrecognised agencies should be flagged in writing to the ULB and State AWB.',
    sourceUrl: 'https://awbi.gov.in/',
  },
  {
    id: 'stg-humane-capture',
    order: 2,
    title: '2. Humane Capture by Trained Teams Only',
    summary: 'Only trained, authorised personnel using approved humane methods may capture community dogs for sterilisation/vaccination — never untrained residents.',
    safeguard: 'Do not interfere physically; record broad zone/date if concerns arise.',
    sourceUrl: 'https://www.indiacode.nic.in/',
  },
  {
    id: 'stg-sterilisation-arv',
    order: 3,
    title: '3. Veterinary Sterilisation, Vaccination & Ear-Notching',
    summary: 'Registered veterinary surgeons perform sterilisation, administer anti-rabies vaccination, and apply the standard identification ear-notch under ABC Rules, 2023.',
    safeguard: 'Public oversight relies on aggregate municipal records and inspection committees — not self-medication.',
    sourceUrl: 'https://dahd.nic.in/',
  },
  {
    id: 'stg-post-op',
    order: 4,
    title: '4. Post-Operative Care & Observation',
    summary: 'Dogs receive post-operative holding, care, and recovery monitoring at the authorised ABC centre prior to release.',
    safeguard: 'Exact facility holding capacities and occupancy are NOT live-integrated here.',
    sourceUrl: 'https://awbi.gov.in/',
  },
  {
    id: 'stg-release',
    order: 5,
    title: '5. Release Back at Same Locality (No Relocation)',
    summary: 'Recovered, sterilised, and vaccinated dogs are released back into the exact locality from which they were picked up, per ABC Rules, 2023.',
    safeguard: 'Arbitrary relocation is prohibited; escalate suspected relocation via official ULB / District SPCA / State AWB channels.',
    sourceUrl: 'https://www.indiacode.nic.in/',
  },
]);

export const STATUS_DECODER = Object.freeze([
  {
    code: 'verified',
    badge: '[VERIFIED]',
    meaning: 'Linked to a reviewed official HTTPS .gov.in / .nic.in portal within the 180-day freshness threshold. Still not a live operational feed.',
  },
  {
    code: 'outdated',
    badge: '[OUTDATED]',
    meaning: 'Last verified date is older than 180 days from the catalog reference date. Re-check directly with the issuing authority before acting.',
  },
  {
    code: 'conflicting',
    badge: '[CONFLICT]',
    meaning: 'State advisories and local municipal notices may disagree or lack alignment. Obtain written clarification from the issuing office.',
  },
  {
    code: 'incomplete',
    badge: '[INCOMPLETE]',
    meaning: 'Jurisdiction-specific records are not fully catalogued here. No fees, contacts, or schedules are invented.',
  },
  {
    code: 'unavailable',
    badge: '[UNAVAILABLE]',
    meaning: 'A published portal document or schedule cannot currently be confirmed as reachable. Check alternative official channels.',
  },
  {
    code: 'offline',
    badge: '[OFFLINE]',
    meaning: 'Your browser appears offline. All static guidance in this navigator remains readable, though external .gov.in links need internet access.',
  },
]);

export const ESCALATION_LADDER = Object.freeze([
  {
    step: 1,
    level: 'Municipal Corporation / ULB Veterinary Cell',
    whenToUse: 'First contact for ward coverage gaps, expired public schedules, contractor verification, or non-emergency service issues.',
    whatToShare: 'Broad ward/zone label, notice title/date, factual gap summary, and official acknowledgement date. Zero personal IDs or GPS feeder pins.',
    officialUrl: 'https://mohua.gov.in/',
  },
  {
    step: 2,
    level: 'Local ABC Monitoring Committee / District SPCA',
    whenToUse: 'Unresolved local service gaps, suspected unrecognised catching teams, or alleged relocation/inhumane handling concerns.',
    whatToShare: 'Copy of your municipal acknowledgement date, broad location, and specific ABC Rules, 2023 provision requiring review.',
    officialUrl: 'https://services.india.gov.in/',
  },
  {
    step: 3,
    level: 'State Animal Welfare Board / State Animal Husbandry Dept',
    whenToUse: 'Persistent municipal non-compliance, conflicting state vs. ULB circulars, or missing state-mandated disclosures.',
    whatToShare: 'Timeline of prior municipal filings and notice references (redacted of personal identifiers).',
    officialUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
  },
  {
    step: 4,
    level: 'Animal Welfare Board of India (AWBI) / CPGRAMS (Central Matters)',
    whenToUse: 'Verification or complaints regarding AWBI Project Recognition of an AWO, national guideline non-compliance, or central oversight.',
    whatToShare: 'Name of the ULB/AWO (public entity), prior escalation dates, and verified public document references. Use CPGRAMS strictly for central jurisdiction.',
    officialUrl: 'https://pgportal.gov.in/',
  },
  {
    step: 'Emergency',
    level: 'Human Safety Emergency (112) / Medical Care',
    whenToUse: 'Only for immediate danger to human safety (112) or human bites/scratches requiring urgent clinical care (hospital/clinic; NCDC reference).',
    whatToShare: 'Provide urgent location only to official emergency responders — never enter emergency locations in public logs.',
    officialUrl: 'https://112.gov.in/',
  },
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  { id: 'outdated_url', label: 'Broken or outdated official portal URL' },
  { id: 'authority_change', label: 'Change in responsible municipal / state authority' },
  { id: 'rule_version', label: 'Amended ABC rule, circular, or SOP version' },
  { id: 'conflicting_guidance', label: 'Conflicting state vs. municipal guidance' },
  { id: 'safety_concern', label: 'Safety wording or untrained-handling concern' },
  { id: 'accessibility_issue', label: 'Keyboard, screen-reader, or layout issue' },
  { id: 'privacy_concern', label: 'Privacy or sensitive-data exposure concern' },
]);

export const GLOSSARY_TERMS = Object.freeze([
  {
    term: 'ABC (Animal Birth Control)',
    definition: 'A humane, scientific programme of sterilising and vaccinating stray/community dogs against rabies, implemented by local bodies under the ABC Rules, 2023.',
  },
  {
    term: 'AWBI (Animal Welfare Board of India)',
    definition: 'The central statutory advisory and regulatory body under the PCA Act, 1960 that issues Project Recognition certificates to AWOs and local bodies executing ABC programmes.',
  },
  {
    term: 'AWO (Animal Welfare Organisation)',
    definition: 'An animal welfare organisation partnered with or recognised to execute ABC activities. Must hold valid AWBI Project Recognition.',
  },
  {
    term: 'ARV (Anti-Rabies Vaccination)',
    definition: 'Vaccination administered to dogs against rabies alongside sterilisation as part of the joint ABC-ARV programme.',
  },
  {
    term: 'Ear-Notching',
    definition: 'A standard veterinary surgical mark applied under anaesthesia during sterilisation so already-sterilised community dogs are identifiable without recapture.',
  },
  {
    term: 'No-Relocation Rule',
    definition: 'Core ABC Rules, 2023 principle requiring sterilised and vaccinated community dogs to be released back to the exact locality from which they were collected.',
  },
  {
    term: 'ULB (Urban Local Body)',
    definition: 'A municipal corporation, municipality, or nagar panchayat legally responsible for local ABC implementation in urban areas.',
  },
  {
    term: 'RWA (Resident Welfare Association)',
    definition: 'A local residents’ or apartment owners’ association encouraged to coordinate peacefully with local bodies on designated feeding and waste hygiene.',
  },
]);
