/**
 * @file catalog.js
 * @description Jurisdiction-aware dataset for the Government Service Delivery
 * Guarantee Deadline and Compensation Guide (#6949).
 *
 * Covers central, state, district, and local-body frameworks across India.
 * Every official source URL points to an HTTPS .gov.in or .nic.in portal.
 * Records that are outdated, conflicting, unavailable, or incomplete are
 * explicitly tagged so residents never mistake an administrative target or
 * an unverified amount for a guaranteed legal entitlement.
 */

export const GUIDE_META = Object.freeze({
  issueNumber: 6949,
  referenceDate: '2026-12-28',
  freshnessThresholdDays: 180,
  catalogVersion: '2026.12.1',
  routePath: '/learn/government-service-delivery-guarantee-deadline-compensation-guide',
});

export const JURISDICTION_TIERS = Object.freeze([
  {
    id: 'central',
    label: 'Central / Union Government',
    shortLabel: 'Central',
    frameworkType: 'Citizen Charter & CPGRAMS (Administrative)',
    statutoryGuarantee: 'No single uniform central RTPS Act covering all ministries',
    description:
      'Central ministries publish administrative Citizen Charters / Sevottam standards and handle delays through CPGRAMS. Certain statutory sectors (e.g., RTI Act 2005, specific telecom/banking ombudsmen) have their own separate laws and timelines.',
    authorityRole: 'Ministry Nodal Public Grievance Officer (PGO) / DARPG CPGRAMS',
    escalationNote:
      'Check whether your service is governed by a ministry Citizen Charter (administrative goal) or a specific central statute (e.g., RTI Act 2005).',
  },
  {
    id: 'state',
    label: 'State / UT Government',
    shortLabel: 'State / UT',
    frameworkType: 'State RTPS / Public Service Guarantee Act (Statutory where enacted)',
    statutoryGuarantee: 'Legally enforceable only for services notified in state schedules',
    description:
      'States enact their own Right to Public Services (RTPS/RTS) or Public Service Guarantee (PSG) Acts. Statutory deadlines, penalty caps, and whether penalties are paid to the citizen as compensation vary by state and notification.',
    authorityRole: 'State RTPS / RTS Commission & State Portal Department',
    escalationNote:
      'Always verify the latest state Gazette notification for the exact service schedule, holiday calculation rule, and appellate window.',
  },
  {
    id: 'district',
    label: 'District Administration',
    shortLabel: 'District',
    frameworkType: 'Field Implementation & Appellate Officers',
    statutoryGuarantee: 'Follows notified state RTPS/PSG schedules or central delegated rules',
    description:
      'Most citizen certificates, land mutations, pensions, and licences are executed by district/sub-division officers (Tehsildar, SDO, Block Development Officer, District Magistrate) acting as Designated Officer or First/Second Appellate Authority.',
    authorityRole: 'Designated Officer (DO) → First Appellate Authority (FAA) → Second Appellate Authority (SAA)',
    escalationNote:
      'Appeals under state RTPS Acts are usually filed strictly in order (DO → FAA → SAA/Commission), using the acknowledgement slip date as the anchor.',
  },
  {
    id: 'local_body',
    label: 'Local Body (Municipal / Panchayat)',
    shortLabel: 'Local Body',
    frameworkType: 'Municipal / Panchayati Raj Rules & State RTPS Inclusion',
    statutoryGuarantee: 'Applies only where the specific local-body service is notified',
    description:
      'Municipal Corporations, Municipalities, Cantonment Boards, and Gram Panchayats handle birth/death registration, trade licences, water/sewerage, property tax mutations, and civic permits. Some states notify these under RTPS; others rely on municipal citizen charters.',
    authorityRole: 'Municipal Commissioner / Ward Officer / Panchayat Secretary / Cantonment CEO',
    escalationNote:
      'Confirm whether the service is on your state RTPS notified list or falls under a separate municipal bye-law / non-enforceable citizen charter.',
  },
]);

export const SERVICE_CATEGORIES = Object.freeze([
  {
    id: 'revenue_certificates',
    label: 'Income, Caste, Domicile or Residence Certificate',
    typicalTier: 'district',
    statutoryNote:
      'Commonly notified under state RTPS/PSG Acts. Exact notified working-day counts differ by state and certificate type.',
    holidayNote: 'Verify whether your state counts calendar days or working days excluding public holidays.',
  },
  {
    id: 'civic_records_licences',
    label: 'Birth/Death Record, Trade Licence or Property Mutation',
    typicalTier: 'local_body',
    statutoryNote:
      'Delivered by local bodies; statutory penalty/compensation applies only if your state has notified this specific municipal/panchayat service under its RTPS Act.',
    holidayNote: 'Old or un-digitised registers often carry separate delayed-registration magistrate procedures.',
  },
  {
    id: 'social_security_welfare',
    label: 'Pension, Ration Card or Welfare Benefit Approval',
    typicalTier: 'state',
    statutoryNote:
      'Timelines vary between approval under RTPS/PDS rules and disbursement schedules managed separately by treasury/PFMS.',
    holidayNote: 'Sanction delay and bank/DBT payment failure are separate issues with different escalation offices.',
  },
  {
    id: 'central_ministry_service',
    label: 'Central Ministry Service (Passport, EPFO, Tax, etc.)',
    typicalTier: 'central',
    statutoryNote:
      'Typically governed by ministry-specific Citizen Charters or sector statutes rather than state RTPS Acts.',
    holidayNote: 'CPGRAMS tracks grievance turnaround; it does not impose state RTPS officer penalties.',
  },
  {
    id: 'unverified_or_other',
    label: 'Other / Unlisted or Unnotified Service',
    typicalTier: 'state',
    statutoryNote:
      'Do not assume RTPS penalty or compensation applies until you verify the service name on the official state notified schedule.',
    holidayNote: 'Where unnotified, use general public grievance portals (CPGRAMS / state CM Helpline) or RTI for status.',
  },
]);

export const APPLICATION_STAGES = Object.freeze([
  {
    id: 'not_applied',
    label: 'Not yet applied (checking deadline & rules)',
    guidanceTag: 'Preparation',
    summary:
      'Review mandatory documents and confirm whether the service is notified under a statutory guarantee before submitting.',
  },
  {
    id: 'within_deadline',
    label: 'Applied — still within notified deadline',
    guidanceTag: 'Monitor',
    summary:
      'Wait for the notified window to close before filing a delay appeal. Keep your acknowledgement receipt and note the expected delivery date.',
  },
  {
    id: 'overdue_no_order',
    label: 'Past deadline — no service or written order received',
    guidanceTag: 'First Appeal Ready',
    summary:
      'Under most state RTPS/PSG Acts, a delayed application with no written deficiency or rejection order can be escalated to the First Appellate Authority (FAA).',
  },
  {
    id: 'rejected_or_deficiency',
    label: 'Rejected or returned with a deficiency memo',
    guidanceTag: 'Review / Appeal',
    summary:
      'Read the written reason carefully. If a deficiency memo was issued within time, respond to the defect first; if rejected without sufficient cause, statutory appeal may apply.',
  },
  {
    id: 'first_appeal_pending',
    label: 'First Appeal filed — delayed or unsatisfactory order',
    guidanceTag: 'Second Appeal / Commission',
    summary:
      'If the First Appellate Authority misses its decision window or does not resolve the wrongful delay/rejection, check the deadline for filing a Second Appeal or approaching the State RTS Commission.',
  },
  {
    id: 'penalty_or_compensation',
    label: 'Asking about officer penalty or citizen compensation',
    guidanceTag: 'Compensation Rules',
    summary:
      'Most Indian RTPS Acts authorize penalties against defaulting officers — only some provisions direct part or all of that sum as compensation to the applicant, and never automatically without an appellate order.',
  },
]);

export const STATE_PROFILES = Object.freeze([
  {
    id: 'national_generic',
    name: 'National / Central Government Services',
    statuteName: 'Central Citizen Charters & CPGRAMS Framework (No uniform Central RTPS Act)',
    portalName: 'National Government Services Portal & CPGRAMS',
    portalUrl: 'https://pgportal.gov.in/',
    secondaryUrl: 'https://serviceonline.gov.in/',
    authority: 'DARPG (CPGRAMS) / Respective Union Ministry',
    geography: 'India (Union Government ministries & departments)',
    ruleVersion: '2026.1',
    lastVerifiedAt: '2026-12-20',
    freshnessState: 'verified',
    hasStatutoryRtps: false,
    dayCountingRule: 'Varies by ministry Citizen Charter (working vs. calendar days).',
    compensationModel:
      'No uniform statutory delay compensation across central ministries. Citizen Charters are administrative commitments; check sector-specific statutes (e.g., RTI Act 2005 penalty under Section 20 goes to the government, not the applicant).',
    appealLadder: [
      'Service-specific helpdesk or Citizen Charter nodal desk',
      'Ministry Public Grievance Officer via CPGRAMS',
      'Director of Public Grievances (where applicable)',
      'Independent statutory ombudsman / RTI route (if applicable)',
    ],
    uncertaintyFlag: null,
  },
  {
    id: 'maharashtra',
    name: 'Maharashtra',
    statuteName: 'Maharashtra Right to Public Services Act, 2015',
    portalName: 'Aaple Sarkar RTS Portal',
    portalUrl: 'https://aaplesarkar.mahaonline.gov.in/',
    secondaryUrl: 'https://aaplesarkar.maharashtra.gov.in/',
    authority: 'Maharashtra State Commission for Right to Public Services',
    geography: 'Maharashtra (Statewide — Revenue, Police, Municipal & Local Bodies where notified)',
    ruleVersion: '2026.1',
    lastVerifiedAt: '2026-12-20',
    freshnessState: 'verified',
    hasStatutoryRtps: true,
    dayCountingRule: 'Check notified service table on Aaple Sarkar (working days; holidays excluded where specified).',
    compensationModel:
      'Section 10 provides for penalty against a defaulting Designated Officer or FAA (statutorily cited range ₹500 to ₹5,000 per case where no sufficient cause exists). Confirm current amendment and whether compensation is directed to the applicant in the appellate order.',
    appealLadder: [
      'Designated Officer (notified service window)',
      'First Appellate Authority (FAA)',
      'Second Appellate Authority (SAA)',
      'Maharashtra State Commission for Right to Public Services',
    ],
    uncertaintyFlag:
      'Confirm whether a specific municipal or rural local-body service is listed in the latest notified RTS schedule before relying on statutory timelines.',
  },
  {
    id: 'karnataka',
    name: 'Karnataka',
    statuteName: 'Karnataka Sakala Services Act, 2011 (Guarantee of Services to Citizens)',
    portalName: 'Sakala Mission Portal',
    portalUrl: 'https://sakala.kar.nic.in/',
    secondaryUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    authority: 'Karnataka Sakala Mission (DPAR e-Governance)',
    geography: 'Karnataka (Statewide & notified Urban/Rural Local Bodies)',
    ruleVersion: '2026.2',
    lastVerifiedAt: '2026-12-18',
    freshnessState: 'verified',
    hasStatutoryRtps: true,
    dayCountingRule: 'Tracked by Sakala GSC number; working-day calculation per notified department schedule.',
    compensationModel:
      'Sakala provides for compensatory cost payable to the citizen for delay/wrongful rejection recovered from the defaulting official under notified slabs. Counter-provisions also address false/malicious complaints. Verify latest amendment slab caps directly on the Sakala portal.',
    appealLadder: [
      'Designated Officer (Sakala GSC acknowledgement)',
      'Competent Officer (First Appeal)',
      'Appellate Authority (Second Appeal)',
      'Karnataka Sakala Mission escalation / grievance review',
    ],
    uncertaintyFlag:
      'Amendment slab caps and specific department inclusion can change; verify exact current compensatory amount on the Sakala portal rather than assuming a fixed figure.',
  },
  {
    id: 'bihar',
    name: 'Bihar',
    statuteName: 'Bihar Right to Public Services (RTPS) Act, 2011',
    portalName: 'Bihar ServicePlus RTPS & Appeal Portal',
    portalUrl: 'https://serviceonline.bihar.gov.in/',
    secondaryUrl: 'https://rtpsappeal.bihar.gov.in/',
    authority: 'General Administration Department, Government of Bihar',
    geography: 'Bihar (Statewide — Circle/Block/Sub-Division/District services)',
    ruleVersion: '2026.1',
    lastVerifiedAt: '2026-12-15',
    freshnessState: 'verified',
    hasStatutoryRtps: true,
    dayCountingRule: 'ServicePlus acknowledgement shows the proposed delivery date based on notified working days.',
    compensationModel:
      'Section 7 authorizes lump-sum or per-day financial penalties recovered from defaulting public servants, with statutory provisions for compensating applicants where ordered by the Appellate Authority. Check the current notified Act text for exact limits.',
    appealLadder: [
      'Designated Public Servant (Circle/Block/District office)',
      'Appellate Authority (RTPS First Appeal via portal)',
      'Second Appellate Authority / Reviewing Authority',
      'Departmental disciplinary / Bihar Lok Shikayat Nivaran option',
    ],
    uncertaintyFlag:
      'Portal availability and appeal window details may differ between RTPS Act appeals and the separate Bihar Public Grievance Redressal Act (BPGRA).',
  },
  {
    id: 'madhya_pradesh',
    name: 'Madhya Pradesh',
    statuteName: 'MP Lok Sewaon Ke Pradan Ki Guarantee Adhiniyam, 2010',
    portalName: 'MP e-District (Lok Seva Management)',
    portalUrl: 'https://www.mpedistrict.gov.in/',
    secondaryUrl: 'https://cmhelpline.mp.gov.in/',
    authority: 'Public Service Management Department, Government of Madhya Pradesh',
    geography: 'Madhya Pradesh (Statewide — Lok Seva Kendras & notified departments)',
    ruleVersion: '2026.1',
    lastVerifiedAt: '2026-12-12',
    freshnessState: 'verified',
    hasStatutoryRtps: true,
    dayCountingRule: 'Notified working-day schedule printed on the Lok Seva Kendra receipt.',
    compensationModel:
      'Section 7 empowers appellate authorities to levy monetary penalties for delay or refusal without sufficient cause and to recommend departmental action. Verify the latest Gazette notification for current penalty limits and any compensation transfer clause.',
    appealLadder: [
      'Designated Officer (via Lok Seva Kendra / e-District)',
      'First Appeal Officer',
      'Second Appeal Authority',
      'Public Service Management / CM Helpline (181) follow-up',
    ],
    uncertaintyFlag:
      'Exact penalty slab amounts and compensation eligibility are marked incomplete until verified against the current MP Gazette schedule.',
  },
  {
    id: 'assam',
    name: 'Assam',
    statuteName: 'Assam Right to Public Services (ARTPS) Act, 2012',
    portalName: 'Assam RTPS / Sewa Setu Portal',
    portalUrl: 'https://rtps.assam.gov.in/',
    secondaryUrl: 'https://www.indiacode.nic.in/',
    authority: 'Assam Right to Public Service Commission (ARTPSC)',
    geography: 'Assam (Statewide — notified state & district services)',
    ruleVersion: '2026.1',
    lastVerifiedAt: '2026-12-21',
    freshnessState: 'verified',
    hasStatutoryRtps: true,
    dayCountingRule: 'Working days as notified in each ARTPS department order.',
    compensationModel:
      'Appellate authorities and the Commission may impose penalties on defaulting designated servants for unjustified delay/rejection. Confirm current recovery and citizen-compensation rules on Sewa Setu / ARTPSC notifications.',
    appealLadder: [
      'Designated Public Servant',
      'First Appellate Authority',
      'Assam Right to Public Service Commission (Second Appeal)',
    ],
    uncertaintyFlag:
      'Check whether autonomous council areas (e.g., Sixth Schedule districts) use separate local notifications.',
  },
  {
    id: 'uttar_pradesh',
    name: 'Uttar Pradesh',
    statuteName: 'Uttar Pradesh Janhit Guarantee Act, 2011',
    portalName: 'UP e-District & Jansunwai (IGRS)',
    portalUrl: 'https://edistrict.up.gov.in/',
    secondaryUrl: 'https://jansunwai.up.nic.in/',
    authority: 'Revenue & Administrative Reforms Department, Government of UP',
    geography: 'Uttar Pradesh (Statewide — Tehsil, District & notified departments)',
    ruleVersion: '2026.1',
    lastVerifiedAt: '2026-12-10',
    freshnessState: 'verified',
    hasStatutoryRtps: true,
    dayCountingRule: 'Notified working days under the UP Janhit Guarantee schedule.',
    compensationModel:
      'Authorizes penalties on defaulting officers for unjustified delays; verify current statute amendments on India Code / UP Gazette before citing specific rupee amounts or direct compensation payouts.',
    appealLadder: [
      'Designated Officer (Tehsil / e-District)',
      'First Appellate Officer',
      'Second Appellate Officer',
      'Jansunwai / IGRS grievance portal (administrative tracking)',
    ],
    uncertaintyFlag:
      'Jansunwai (IGRS) is a general grievance portal; filing only on IGRS does not replace a statutory appeal under the Janhit Guarantee Act.',
  },
  {
    id: 'delhi',
    name: 'Delhi (NCT)',
    statuteName: 'Delhi (Right of Citizen to Time Bound Delivery of Services) Act, 2011',
    portalName: 'e-District Delhi Portal',
    portalUrl: 'https://edistrict.delhigovt.nic.in/',
    secondaryUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    authority: 'Revenue Department, Government of NCT of Delhi',
    geography: 'NCT of Delhi (State/UT departments; MCD/NDMC/DCB have separate rules)',
    ruleVersion: '2025.4',
    lastVerifiedAt: '2026-04-02',
    freshnessState: 'outdated',
    hasStatutoryRtps: true,
    dayCountingRule: 'Notified SLA schedule on e-District Delhi (needs re-verification >180 days).',
    compensationModel:
      'Source record last verified over 180 days ago. Verify active penalty/compensation rules directly from current e-District Delhi and GNCTD Gazette notifications.',
    appealLadder: [
      'Designated Officer (SDM / Department)',
      'First Appellate Authority',
      'Second Appellate Authority / Public Grievance Commission (where applicable)',
    ],
    uncertaintyFlag:
      'OUTDATED SOURCE (>180 days): Do not rely solely on this snapshot. Municipal Corporation of Delhi (MCD), NDMC, and Delhi Cantonment Board services may have distinct portal timelines.',
  },
  {
    id: 'other_state_ut',
    name: 'Other State / Union Territory (Verify Locally)',
    statuteName: 'State/UT-specific RTPS Act or Administrative Citizen Charter',
    portalName: 'National Portal of India — States & UTs Directory',
    portalUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    secondaryUrl: 'https://serviceonline.gov.in/',
    authority: 'Respective State/UT Administrative Reforms Department',
    geography: 'Any other Indian State or Union Territory',
    ruleVersion: '2026.0-incomplete',
    lastVerifiedAt: '2026-12-01',
    freshnessState: 'incomplete',
    hasStatutoryRtps: false,
    dayCountingRule: 'Unknown / not pre-loaded. Check your state Gazette notification.',
    compensationModel:
      'Not all States/UTs have identical penalty or compensation laws. Confirm directly with your state official portal or India Code.',
    appealLadder: [
      'Local Designated Officer / citizen service centre receipt desk',
      'State First Appellate Authority (if RTPS Act enacted)',
      'State RTPS Commission / State Grievance Portal (CM Helpline)',
      'CPGRAMS (if a central scheme/department is involved)',
    ],
    uncertaintyFlag:
      'INCOMPLETE COVERAGE: State-specific rules, appeal windows, and compensation clauses are not pre-loaded for this selection.',
  },
]);

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'src-cpgrams',
    title: 'CPGRAMS — Centralised Public Grievance Redress and Monitoring System',
    authority: 'DARPG, Ministry of Personnel, Public Grievances and Pensions',
    tier: 'central',
    geography: 'All India (Central Ministries & State link-outs)',
    sourceUrl: 'https://pgportal.gov.in/',
    lastVerifiedAt: '2026-12-20',
    ruleVersion: '2026.1',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'Primary central grievance portal for Citizen Charter delays and Union Ministry services.',
  },
  {
    id: 'src-serviceplus',
    title: 'ServicePlus — Central e-Service Delivery Framework',
    authority: 'National Informatics Centre (NIC), MeitY',
    tier: 'central',
    geography: 'All India (Participating States & UTs)',
    sourceUrl: 'https://serviceonline.gov.in/',
    lastVerifiedAt: '2026-12-19',
    ruleVersion: '2026.1',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'Shared digital platform powering several state RTPS/e-service delivery portals.',
  },
  {
    id: 'src-india-code',
    title: 'India Code — Digital Repository of Central & State Acts',
    authority: 'Legislative Department, Ministry of Law and Justice',
    tier: 'central',
    geography: 'All India',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerifiedAt: '2026-12-18',
    ruleVersion: '2026.1',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'Authoritative place to inspect current text and amendments of state RTPS/PSG Acts.',
  },
  {
    id: 'src-rti-online',
    title: 'RTI Online Portal (Central Government)',
    authority: 'Department of Personnel and Training (DoPT)',
    tier: 'central',
    geography: 'All India (Central Public Authorities)',
    sourceUrl: 'https://rtionline.gov.in/',
    lastVerifiedAt: '2026-12-17',
    ruleVersion: '2026.1',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'Separate transparency law for requesting file-movement status; not a substitute for RTPS appeals.',
  },
  {
    id: 'src-mh-rts',
    title: 'Aaple Sarkar — Maharashtra Right to Public Services Portal',
    authority: 'Maharashtra State Commission for Right to Public Services',
    tier: 'state',
    geography: 'Maharashtra',
    sourceUrl: 'https://aaplesarkar.mahaonline.gov.in/',
    lastVerifiedAt: '2026-12-20',
    ruleVersion: '2026.1',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'Official portal for Maharashtra RTS notified services, timelines, and online appeals.',
  },
  {
    id: 'src-ka-sakala',
    title: 'Sakala Mission — Karnataka Guarantee of Services Portal',
    authority: 'Karnataka Sakala Mission (DPAR)',
    tier: 'state',
    geography: 'Karnataka',
    sourceUrl: 'https://sakala.kar.nic.in/',
    lastVerifiedAt: '2026-12-18',
    ruleVersion: '2026.2',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'Official GSC tracking, notified SLA standards, and appeal information under Sakala Act 2011.',
  },
  {
    id: 'src-br-rtps',
    title: 'Bihar ServicePlus RTPS Portal',
    authority: 'General Administration Department, Government of Bihar',
    tier: 'state',
    geography: 'Bihar',
    sourceUrl: 'https://serviceonline.bihar.gov.in/',
    lastVerifiedAt: '2026-12-15',
    ruleVersion: '2026.1',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'Online applications and expected delivery dates under Bihar RTPS Act 2011.',
  },
  {
    id: 'src-br-rtps-appeal',
    title: 'Bihar RTPS Appeal Portal',
    authority: 'General Administration Department, Government of Bihar',
    tier: 'district',
    geography: 'Bihar (Sub-Division & District Appellate Authorities)',
    sourceUrl: 'https://rtpsappeal.bihar.gov.in/',
    lastVerifiedAt: '2026-12-15',
    ruleVersion: '2026.1',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'Dedicated portal for filing statutory First and Second Appeals for delayed RTPS applications.',
  },
  {
    id: 'src-mp-edistrict',
    title: 'MP e-District — Lok Seva Management Portal',
    authority: 'Public Service Management Department, Madhya Pradesh',
    tier: 'district',
    geography: 'Madhya Pradesh (Lok Seva Kendras & Districts)',
    sourceUrl: 'https://www.mpedistrict.gov.in/',
    lastVerifiedAt: '2026-12-12',
    ruleVersion: '2026.1',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'District service delivery portal for MP Lok Sewa Guarantee Act notified services.',
  },
  {
    id: 'src-as-rtps',
    title: 'Assam RTPS / Sewa Setu Portal',
    authority: 'Assam Right to Public Service Commission',
    tier: 'state',
    geography: 'Assam',
    sourceUrl: 'https://rtps.assam.gov.in/',
    lastVerifiedAt: '2026-12-21',
    ruleVersion: '2026.1',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'Notified services, SLA timelines, and appeal guidance for Assam RTPS Act 2012.',
  },
  {
    id: 'src-up-jansunwai',
    title: 'UP Jansunwai (IGRS) Grievance Portal',
    authority: 'Government of Uttar Pradesh',
    tier: 'district',
    geography: 'Uttar Pradesh (District & Tehsil administrative tracking)',
    sourceUrl: 'https://jansunwai.up.nic.in/',
    lastVerifiedAt: '2026-12-10',
    ruleVersion: '2026.1',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'Administrative grievance portal (distinct from statutory Janhit Guarantee Act appeal).',
  },
  {
    id: 'src-dl-edistrict-outdated',
    title: 'e-District Delhi Time-Bound Services Snapshot',
    authority: 'Revenue Department, GNCTD',
    tier: 'state',
    geography: 'NCT of Delhi',
    sourceUrl: 'https://edistrict.delhigovt.nic.in/',
    lastVerifiedAt: '2026-04-02',
    ruleVersion: '2025.4',
    freshnessState: 'outdated',
    dataKind: 'illustrative_demo',
    summary: 'Example of an outdated record (>180 days since last verification). Re-verify live schedules directly.',
  },
  {
    id: 'src-conflict-charter-vs-rtps',
    title: 'Conflicting Timeline Example: Citizen Charter vs. Notified RTPS Schedule',
    authority: 'Illustrative Local Body / Department Notice',
    tier: 'local_body',
    geography: 'Municipal Corporations (varies by state notification)',
    sourceUrl: 'https://mohua.gov.in/',
    lastVerifiedAt: '2026-12-01',
    ruleVersion: 'demo-conflict-1',
    freshnessState: 'conflicting',
    dataKind: 'illustrative_demo',
    summary:
      'Example where an older web page lists a shorter Citizen Charter target while the Gazette-notified RTPS schedule sets a different statutory window. The Gazette notification governs enforceability.',
  },
  {
    id: 'src-unavailable-local-portal',
    title: 'Unavailable / Offline Local-Body Schedule Example',
    authority: 'Illustrative Gram Panchayat / Unconnected Municipal Portal',
    tier: 'local_body',
    geography: 'Offline / un-digitised local bodies',
    sourceUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    lastVerifiedAt: '2026-11-15',
    ruleVersion: 'demo-unavail-1',
    freshnessState: 'unavailable',
    dataKind: 'illustrative_demo',
    summary:
      'Represents local bodies where no live online SLA table is published. Verify directly on the office noticeboard or via the state portal.',
  },
  {
    id: 'src-incomplete-comp-clause',
    title: 'Incomplete Compensation Slab Example (Verify Gazette Text)',
    authority: 'State Administrative Reforms Departments (General)',
    tier: 'state',
    geography: 'States with pending amendment / unspecified payout rules',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerifiedAt: '2026-12-05',
    ruleVersion: 'demo-incomplete-1',
    freshnessState: 'incomplete',
    dataKind: 'illustrative_demo',
    summary:
      'Flags records where the Act mentions a penalty but does not specify an automatic citizen payout formula without checking current Gazette amendments.',
  },
]);

export const DOCUMENT_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'doc-ack-slip',
    label: 'Acknowledgement receipt or portal tracking slip (date of submission + notified delivery date)',
    appliesToStages: ['within_deadline', 'overdue_no_order', 'rejected_or_deficiency', 'first_appeal_pending', 'penalty_or_compensation'],
    required: true,
    privacyTip: 'Keep the original slip offline; never paste live application numbers into Civic Help Setu.',
  },
  {
    id: 'doc-app-copy',
    label: 'Copy of submitted application form and list of enclosed supporting documents',
    appliesToStages: ['within_deadline', 'overdue_no_order', 'rejected_or_deficiency', 'first_appeal_pending'],
    required: true,
    privacyTip: 'Verify you have redacted sensitive IDs before sharing copies publicly or seeking informal help.',
  },
  {
    id: 'doc-fee-receipt',
    label: 'Official payment/challan receipt (if any statutory fee applied)',
    appliesToStages: ['not_applied', 'within_deadline', 'overdue_no_order', 'first_appeal_pending'],
    required: false,
    privacyTip: 'Do not enter UPI IDs, bank account numbers, or card digits into this guide.',
  },
  {
    id: 'doc-deficiency-order',
    label: 'Written deficiency memo or rejection order (if issued by the Designated Officer)',
    appliesToStages: ['rejected_or_deficiency', 'first_appeal_pending', 'penalty_or_compensation'],
    required: true,
    privacyTip: 'Check the issue date on the memo to see whether it was sent before the deadline expired.',
  },
  {
    id: 'doc-prior-appeal',
    label: 'First Appeal acknowledgement and order copy (required before Second Appeal / Commission)',
    appliesToStages: ['first_appeal_pending', 'penalty_or_compensation'],
    required: true,
    privacyTip: 'Keep appeal orders privately for the official portal submission only.',
  },
  {
    id: 'doc-notified-schedule',
    label: 'Screenshot or citation of the official notified service schedule (rule version & date)',
    appliesToStages: ['not_applied', 'overdue_no_order', 'penalty_or_compensation'],
    required: false,
    privacyTip: 'Helps confirm whether the service is legally guaranteed or only a Citizen Charter goal.',
  },
  {
    id: 'doc-id-proof',
    label: 'Identity / address proof required by the specific department form (keep ready for official portal only)',
    appliesToStages: ['not_applied', 'rejected_or_deficiency'],
    required: true,
    privacyTip: 'Never upload Aadhaar, PAN, or scanned ID documents to Civic Help Setu.',
  },
]);

export const PROCESS_STAGES_GUIDE = Object.freeze([
  {
    id: 'stage-verify',
    order: 1,
    title: 'Confirm Service Coverage & Tier',
    detail:
      'Check whether the service is Central, State, District, or Local Body, and verify whether it appears in a legally notified RTPS/PSG schedule or only an administrative Citizen Charter.',
    statusBadge: '[VERIFY]',
  },
  {
    id: 'stage-submit',
    order: 2,
    title: 'Submit & Preserve Dated Acknowledgement',
    detail:
      'The statutory clock usually starts on the date a complete application is received and acknowledged (not an informal inquiry). Save the receipt showing the proposed delivery date.',
    statusBadge: '[CLOCK START]',
  },
  {
    id: 'stage-scrutiny',
    order: 3,
    title: 'Scrutiny / Deficiency Window',
    detail:
      'If documents are missing, the officer may issue a deficiency memo. Check whether your state pauses or resets the delivery clock during deficiency curing.',
    statusBadge: '[PAUSABLE]',
  },
  {
    id: 'stage-faa',
    order: 4,
    title: 'First Appeal (If Overdue or Wrongfully Rejected)',
    detail:
      'File with the designated First Appellate Authority inside the statutory appeal window (commonly 30 days from expiry/rejection, but verify your state Act). Request both service delivery and a reasoned delay finding.',
    statusBadge: '[APPEAL 1]',
  },
  {
    id: 'stage-saa',
    order: 5,
    title: 'Second Appeal / State Commission',
    detail:
      'If the First Appeal order is not complied with or misses its own deadline, escalate to the Second Appellate Authority or State Right to Public Service Commission.',
    statusBadge: '[APPEAL 2]',
  },
  {
    id: 'stage-penalty',
    order: 6,
    title: 'Penalty vs. Citizen Compensation Determination',
    detail:
      'Only the competent Appellate Authority or Commission can determine whether delay occurred "without sufficient cause", impose a statutory officer penalty, and order compensation where the state Act allows.',
    statusBadge: '[OFFICIAL ORDER]',
  },
]);

export const STATUS_EXPLANATIONS = Object.freeze([
  {
    code: 'verified',
    label: '[VERIFIED]',
    meaning: 'Official .gov.in/.nic.in reference reviewed within the last 180 days. Still check the live portal for recent Gazette amendments.',
  },
  {
    code: 'outdated',
    label: '[OUTDATED]',
    meaning: 'Last verified more than 180 days ago. Treat timelines and wording as needing fresh verification on the official portal.',
  },
  {
    code: 'conflicting',
    label: '[CONFLICT]',
    meaning: 'Two published references disagree (e.g., webpage Citizen Charter target vs. Gazette RTPS schedule). Confirm the Gazette notification directly.',
  },
  {
    code: 'unavailable',
    label: '[UNAVAILABLE]',
    meaning: 'No live digital schedule or online portal is currently reachable or published for this body. Check the office noticeboard or helpline.',
  },
  {
    code: 'incomplete',
    label: '[INCOMPLETE]',
    meaning: 'Key rule details (exact day count, appeal window, or compensation payout formula) are not pre-loaded or must be confirmed from current official notifications.',
  },
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  { id: 'outdated_url', label: 'Broken or outdated official portal URL' },
  { id: 'authority_change', label: 'Designated / Appellate authority changed' },
  { id: 'rule_version', label: 'New Gazette amendment / deadline / penalty slab' },
  { id: 'conflicting_guidance', label: 'Conflicting Citizen Charter vs. RTPS information' },
  { id: 'accessibility_issue', label: 'Keyboard, screen-reader, or mobile usability issue' },
  { id: 'privacy_concern', label: 'Privacy or sensitive-data warning gap' },
]);

export const GLOSSARY_ITEMS = Object.freeze([
  {
    term: 'Designated Officer (DO)',
    definition: 'The public official officially notified to deliver a specific government service within the guaranteed time limit.',
  },
  {
    term: 'First Appellate Authority (FAA)',
    definition: 'The senior officer designated to hear an applicant’s first appeal when a notified service is delayed beyond its deadline or rejected.',
  },
  {
    term: 'Second Appellate Authority (SAA) / Commission',
    definition: 'The higher appellate body or statutory Right to Public Service Commission that reviews unresolved appeals and may impose penalties.',
  },
  {
    term: 'Citizen Charter vs. Statutory RTPS Act',
    definition: 'A Citizen Charter states an administrative service goal and is generally not legally enforceable by itself; a statutory RTPS/PSG Act backs notified timelines with legal appeal and penalty provisions.',
  },
  {
    term: 'Officer Penalty vs. Citizen Compensation',
    definition: 'A penalty is a fine levied on a defaulting official (often deposited to government revenue). Compensation is paid to the aggrieved applicant only where the specific state Act and appellate order direct it.',
  },
  {
    term: 'Working Days vs. Calendar Days',
    definition: 'Working days exclude Sundays and notified public holidays; calendar days count every day. Always confirm which convention your state schedule uses.',
  },
]);
