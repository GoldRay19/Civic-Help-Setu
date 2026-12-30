// Domain rules and decision-support helpers for the Irrigation Water User Association (WUA)
// service and dispute guide. Pure client-side helpers: no submissions, payments, or legal rulings.

export const AUTHORITY_TIERS = Object.freeze([
  {
    id: 'outlet_committee',
    order: 1,
    rank: 2,
    label: 'Outlet / Chak / Pipe Committee',
    scope: 'Field channel & single outlet',
    role: 'Tracks daily field-channel turns, shares outlet rosters, coordinates routine cleaning, and logs initial missed-turn notes.',
  },
  {
    id: 'wua',
    order: 2,
    rank: 3,
    label: 'Water User Association (WUA) / Pani Panchayat',
    scope: 'Minor / sub-minor / notified command block',
    role: 'Maintains member roll, convenes general body meetings, collects authorised O&M levies with receipts, maintains handed-over channels, and resolves intra-WUA turn disputes.',
  },
  {
    id: 'distributary_committee',
    order: 3,
    rank: 4,
    label: 'Distributary Committee',
    scope: 'Multiple WUAs along a distributary',
    role: 'Coordinates water sharing among member WUAs, monitors distributary maintenance, and hears escalations between neighbouring WUAs.',
  },
  {
    id: 'project_committee',
    order: 4,
    rank: 5,
    label: 'Project / Apex Committee',
    scope: 'Whole irrigation project command',
    role: 'Advises on seasonal crop-water planning, project-wide rotation policy, and inter-distributary allocation conflicts.',
  },
  {
    id: 'section_officer',
    order: 5,
    rank: 6,
    label: 'Section Officer / Junior Engineer (JE) / Canal Inspector',
    scope: 'Departmental field section',
    role: 'Issues/verifies field-level roster notices, records outlet gauges, acts on unauthorised cuts or diversions, and serves as first departmental fallback when no active WUA exists.',
  },
  {
    id: 'sub_divisional_officer',
    order: 6,
    rank: 7,
    label: 'Sub-Divisional Officer (SDO) / Assistant Engineer (AE)',
    scope: 'Irrigation sub-division',
    role: 'Supervises section staff, approves minor operational notices, investigates tail-end shortfalls, and reviews unresolved outlet/WUA service gaps.',
  },
  {
    id: 'executive_engineer',
    order: 7,
    rank: 8,
    label: 'Executive Engineer (EE) / Canal Officer',
    scope: 'Irrigation division',
    role: 'Controls divisional release schedules, statutory water-rate enforcement, major maintenance tenders, WUA boundary/coverage disputes, and written escalations.',
  },
  {
    id: 'superintending_engineer',
    order: 8,
    rank: 9,
    label: 'Superintending Engineer (SE) / Chief Engineer / Revenue Collector',
    scope: 'Circle, basin, or district',
    role: 'Hears appeals from divisional orders, coordinates inter-departmental or law-and-order breaches with the District Collector/Magistrate, and oversees lapsed WUA reconstitution.',
  },
  {
    id: 'statutory_grievance',
    order: 9,
    rank: 10,
    label: 'State Water Regulatory Authority / Public Grievance Portal / RTI / CPGRAMS',
    scope: 'State or statutory oversight',
    role: 'External transparency and escalation routes for unanswered representations, record requests (RTI Act 2005), state service-guarantee timelines, or systemic failures.',
  },
]);

export const AUTHORITY_RANK_MAP = Object.freeze({
  unofficial: 1,
  outlet_committee: 2,
  wua: 3,
  distributary_committee: 4,
  project_committee: 5,
  section_officer: 6,
  sub_divisional_officer: 7,
  executive_engineer: 8,
  superintending_engineer: 9,
  state_department: 10,
});

export const NOTICE_AUTHORITY_LABELS = Object.freeze([
  { id: 'state_department', label: 'State Irrigation Dept / Chief Engineer Order' },
  { id: 'executive_engineer', label: 'Executive Engineer / Canal Officer Circular' },
  { id: 'sub_divisional_officer', label: 'Sub-Divisional Officer / AE Notice' },
  { id: 'section_officer', label: 'Section Officer / JE Roster Notice' },
  { id: 'distributary_committee', label: 'Distributary Committee Notice' },
  { id: 'wua', label: 'WUA / Pani Panchayat Board Notice' },
  { id: 'outlet_committee', label: 'Outlet / Chak Committee Note' },
  { id: 'unofficial', label: 'Unsigned / Unverified / Forwarded Message' },
]);

export const WUA_MEMBERSHIP_GUIDE = Object.freeze([
  {
    id: 'eligibility',
    title: 'Landholders, owners, and cultivator eligibility',
    detail:
      'Many state PIM Acts grant voting membership to recorded landholders/occupiers in the notified command area. Tenants, sharecroppers, and lessees may have water-user status without voting rights depending on state law—verify the state Act and bylaws.',
  },
  {
    id: 'roll',
    title: 'Member & voter roll verification',
    detail:
      'Ask to inspect the current landholder/outlet member list before elections or general body votes. Missing names, deceased holders, or unrecorded subdivisions should be corrected through the prescribed officer or revenue mutation record.',
  },
  {
    id: 'general-body',
    title: 'General body rights & notice rules',
    detail:
      'Check published rules for annual general body meetings, quorum, seasonal water-plan review, budget approval, and display of minutes at the village/WUA notice board.',
  },
  {
    id: 'elections',
    title: 'Managing committee term & election continuity',
    detail:
      'Confirm when the current committee was elected and when its term ends. When elections lapse without a notified administrator, record the gap and escalate operational requests to the Irrigation Department.',
  },
  {
    id: 'inclusivity',
    title: 'Tail-end & women representation checks',
    detail:
      'Several state frameworks reserve seats for tail-end reach representatives and women members in managing committees. Check the state rulebook to confirm current committee composition requirements.',
  },
]);

export const MAINTENANCE_MATRIX = Object.freeze([
  {
    asset: 'Field channels / guls / watercourses below outlet',
    primaryOwner: 'Farmers & Outlet Committee / WUA',
    departmentRole: 'Technical guidance if rehabilitation is sanctioned',
    verifyNote: 'Check local custom, chak rules, and command-area handover terms.',
  },
  {
    asset: 'Outlet pipe, turnout gate, or minor sluice (handed-over block)',
    primaryOwner: 'Shared — verify WUA MoU / handover order',
    departmentRole: 'Approves outlet size/discharge; handles structural replacement',
    verifyNote: 'Farmers must not alter outlet orifice dimensions unilaterally.',
  },
  {
    asset: 'Minor / sub-minor canal desilting and routine weed clearing',
    primaryOwner: 'WUA (where management is formally transferred)',
    departmentRole: 'Annual O&M grant reimbursement/audit & fallback if no WUA exists',
    verifyNote: 'Verify whether formal handover (transfer certificate) was executed.',
  },
  {
    asset: 'Distributary canal embankment, cross-regulators, and lining',
    primaryOwner: 'Irrigation / Water Resources Department (or Distributary Committee if transferred)',
    departmentRole: 'Engineering inspection, sanctioned repair estimates, and safety',
    verifyNote: 'Report seepage, piping, or major cracks immediately to JE/SDO/EE.',
  },
  {
    asset: 'Main canal, branch canal, reservoir headworks, and spillways',
    primaryOwner: 'State Water Resources / Irrigation Department',
    departmentRole: 'Full engineering, operation, flood safety, and release scheduling',
    verifyNote: 'WUAs do not control main-canal headworks or dam release decisions.',
  },
  {
    asset: 'Flow-measuring weir, gauge board, and discharge recorder',
    primaryOwner: 'Irrigation Department (joint reading with WUA)',
    departmentRole: 'Calibrates, maintains, and logs official discharge readings',
    verifyNote: 'Missing or broken gauges should be flagged in writing before rotation starts.',
  },
]);

export const FEE_CATEGORIES = Object.freeze([
  {
    id: 'water_rate',
    label: 'Statutory irrigation water rate / cess (abiana / water charge)',
    collector: 'State Revenue or Irrigation Department (or authorised WUA acting as collecting agent)',
    proofRequired: 'Official demand slip/assessment notice and numbered government treasury or authorised receipt',
  },
  {
    id: 'wua_om_levy',
    label: 'WUA operation & maintenance (O&M) levy / user fee',
    collector: 'Registered WUA official bank account only',
    proofRequired: 'Approved general body resolution, published per-acre/crop tariff, and numbered WUA receipt',
  },
  {
    id: 'membership_fee',
    label: 'One-time or periodic WUA membership fee',
    collector: 'Registered WUA under state bylaws',
    proofRequired: 'Statutory/bylaw fee citation and entry in the member register with receipt',
  },
  {
    id: 'repair_contribution',
    label: 'Emergency repair cash contribution or voluntary shramdan',
    collector: 'WUA / Outlet Committee following disclosed estimate',
    proofRequired: 'Itemised work estimate, general body/committee minute, and post-work expenditure note',
  },
  {
    id: 'penalty',
    label: 'Penalty or surcharge for unauthorised draw / delayed payment',
    collector: 'Competent Canal Officer / Revenue Authority (not arbitrary private cash collection)',
    proofRequired: 'Written show-cause notice, statutory rule citation, hearing/appeal note, and official challan',
  },
]);

export const DISPUTE_CHANNELS = Object.freeze([
  {
    step: 1,
    channel: 'WUA Managing Committee / Outlet Committee',
    bestFor: 'Turn swaps, field-channel clearing disputes, minor intra-WUA disagreements, member-roll queries',
    note: 'Obtain a dated written acknowledgement; skip to Step 3 if no active WUA exists or conflict involves committee officers.',
  },
  {
    step: 2,
    channel: 'Distributary Committee / Project Committee',
    bestFor: 'Inter-WUA sharing disputes, distributary roster friction, or WUA inaction across outlets',
    note: 'Available only in states/projects where middle/apex tiers are constituted and active.',
  },
  {
    step: 3,
    channel: 'Section Officer (JE) → Sub-Divisional Officer (AE) → Executive Engineer (EE)',
    bestFor: 'Conflicting notices, tail-end deprivation, lapsed WUA fallback, damaged gates/gauges, unauthorised diversions',
    note: 'Cite canal code, outlet number, notice reference/dates, and requested written response.',
  },
  {
    step: 4,
    channel: 'Superintending Engineer / Canal Officer Appeal / District Collector',
    bestFor: 'Unresolved divisional orders, statutory penalty appeals, law-and-order canal cuts, lapsed election reconstitution',
    note: 'Attach copies of prior written representations and official acknowledgements.',
  },
  {
    step: 5,
    channel: 'State Water Regulatory Authority / Ombudsman / Lokayukta (as applicable)',
    bestFor: 'Systemic entitlement/tariff disputes or maladministration within state statutory mandate',
    note: 'Verify state jurisdiction and limitation period before filing.',
  },
  {
    step: 6,
    channel: 'RTI Act 2005 / State Service Guarantee / CPGRAMS',
    bestFor: 'Obtaining certified copies of handover orders, voter rolls, release schedules, audit accounts, or tracking unanswered grievances',
    note: 'Use RTI for records (not redressal adjudication). Use state grievance portals first; CPGRAMS applies within its published scope.',
  },
]);

export const STATE_WUA_SOURCES = Object.freeze([
  {
    id: 'maharashtra',
    state: 'Maharashtra',
    actTitle: 'Maharashtra Management of Irrigation Systems by Farmers Act, 2005 & MWRRA framework',
    localWuaName: 'Water Users Association (Pani Vapar Sanstha)',
    department: 'Water Resources Department (WRD), Government of Maharashtra',
    portalUrl: 'https://wr.maharashtra.gov.in/',
    portalLabel: 'Maharashtra WRD Portal',
    verifiedInRepo: true,
    disputeAndNoticeNotes:
      'Verify project-level rotation schedules, WUA handover status, and outlet volumetric agreements with the WRD circle/sub-divisional office.',
  },
  {
    id: 'karnataka',
    state: 'Karnataka',
    actTitle: 'Karnataka Irrigation Act, 1965 & Participatory Irrigation Management amendments/rules',
    localWuaName: 'Water Users Co-operative Society (WUCS)',
    department: 'Water Resources Department, Government of Karnataka',
    portalUrl: 'https://waterresources.karnataka.gov.in/',
    portalLabel: 'Karnataka WRD Portal',
    verifiedInRepo: true,
    disputeAndNoticeNotes:
      'Confirm WUCS registration/audit status alongside the local Irrigation Section Officer and jurisdictional Irrigation Consultative Committee.',
  },
  {
    id: 'uttar-pradesh',
    state: 'Uttar Pradesh',
    actTitle: 'Uttar Pradesh Participatory Irrigation Management Act, 2009 & Canal Act/warabandi rules',
    localWuaName: 'Water Users Association (Outlet / Kulaba & Minor Samiti)',
    department: 'Irrigation & Water Resources Department, Uttar Pradesh',
    portalUrl: 'https://irrigation.up.gov.in/',
    portalLabel: 'Uttar Pradesh Irrigation Portal',
    verifiedInRepo: true,
    disputeAndNoticeNotes:
      'Cross-check warabandi rosters with the local canal patrol/JE office and escalate unresolved disputes to the Executive Engineer.',
  },
  {
    id: 'punjab',
    state: 'Punjab',
    actTitle: 'Northern India Canal & Drainage Act framework & state warabandi / watercourse rules',
    localWuaName: 'Outlet / Watercourse Committee (check current PIM notification)',
    department: 'Department of Water Resources, Government of Punjab',
    portalUrl: 'https://irrigation.punjab.gov.in/',
    portalLabel: 'Punjab Water Resources Portal',
    verifiedInRepo: true,
    disputeAndNoticeNotes:
      'Verify official warabandi turns (nikal/bharai) and watercourse maintenance orders directly with the Sub-Divisional/Divisional Canal Officer.',
  },
  {
    id: 'delhi',
    state: 'Delhi',
    actTitle: 'Local irrigation/drainage rules and departmental channel administration',
    localWuaName: 'Local channel / user coordination (confirm if notified)',
    department: 'Irrigation & Flood Control Department, Govt. of NCT of Delhi',
    portalUrl: 'https://irrigation.delhi.gov.in/',
    portalLabel: 'Delhi Irrigation & Flood Control Portal',
    verifiedInRepo: true,
    disputeAndNoticeNotes:
      'For rural channel maintenance or waterlogging affecting cultivation, verify channel ownership between Irrigation & Flood Control and local bodies.',
  },
  {
    id: 'andhra-pradesh',
    state: 'Andhra Pradesh',
    actTitle: 'Andhra Pradesh Farmers Management of Irrigation Systems (APFMIS) Act, 1997',
    localWuaName: 'Water Users Association (WUA) / Distributary / Project Committee',
    department: 'Water Resources Department, Government of Andhra Pradesh',
    portalUrl: 'https://services.india.gov.in/',
    portalLabel: 'National Services Portal (search AP Water Resources)',
    verifiedInRepo: false,
    disputeAndNoticeNotes:
      'Confirm territorial constituency (TC) roll, active managing committee elections, and lascar/section-officer records via the official AP state portal.',
  },
  {
    id: 'telangana',
    state: 'Telangana',
    actTitle: 'Adapted Farmers Management of Irrigation Systems (FMIS) framework & state notifications',
    localWuaName: 'Water Users Association / Irrigation Committee (verify current status)',
    department: 'Irrigation & Command Area Development Department, Telangana',
    portalUrl: 'https://services.india.gov.in/',
    portalLabel: 'National Services Portal (search Telangana Irrigation)',
    verifiedInRepo: false,
    disputeAndNoticeNotes:
      'Check whether tank/canal management is handled by an active WUA or an appointed departmental/committee official before filing.',
  },
  {
    id: 'gujarat',
    state: 'Gujarat',
    actTitle: 'Gujarat Water Users Participatory Irrigation Management Act, 2007',
    localWuaName: 'Irrigation Co-operative Society (Piyat Mandali)',
    department: 'Narmada, Water Resources, Water Supply & Kalpsar Department, Gujarat',
    portalUrl: 'https://www.india.gov.in/',
    portalLabel: 'National Portal of India (search Gujarat NWRWS)',
    verifiedInRepo: false,
    disputeAndNoticeNotes:
      'Check service-area agreement, volumetric/crop-based water rate tariff, and society handover status with the Canal Officer.',
  },
  {
    id: 'madhya-pradesh',
    state: 'Madhya Pradesh',
    actTitle: 'Madhya Pradesh Sinchai Prabandhan Me Krishakon Ki Bhagidari Adhiniyam, 1999',
    localWuaName: 'Water Users Association (Sinchai Samiti)',
    department: 'Water Resources Department, Government of Madhya Pradesh',
    portalUrl: 'https://www.india.gov.in/',
    portalLabel: 'National Portal of India (search MP WRD)',
    verifiedInRepo: false,
    disputeAndNoticeNotes:
      'Verify election term of the Sinchai Samiti, voter roll corrections, and official canal release circulars with the SDO/EE.',
  },
  {
    id: 'rajasthan',
    state: 'Rajasthan',
    actTitle: 'Rajasthan Farmers Participation in Management of Irrigation Systems Act, 2000',
    localWuaName: 'Water Users Association (Barabandi / Minor Samiti)',
    department: 'Water Resources Department, Government of Rajasthan',
    portalUrl: 'https://www.india.gov.in/',
    portalLabel: 'National Portal of India (search Rajasthan WRD)',
    verifiedInRepo: false,
    disputeAndNoticeNotes:
      'Verify published barabandi slip, Chak/Minor committee elections, and water-distribution appeals via the official Rajasthan portal.',
  },
  {
    id: 'odisha',
    state: 'Odisha',
    actTitle: 'Odisha Pani Panchayat Act, 2002 (and amendments/rules)',
    localWuaName: 'Pani Panchayat',
    department: 'Department of Water Resources, Government of Odisha',
    portalUrl: 'https://www.india.gov.in/',
    portalLabel: 'National Portal of India (search Odisha DoWR)',
    verifiedInRepo: false,
    disputeAndNoticeNotes:
      'Verify Pani Panchayat executive committee tenure, chak committee roll, and handover agreement for minor/sub-minor upkeep.',
  },
  {
    id: 'tamil-nadu',
    state: 'Tamil Nadu',
    actTitle: "Tamil Nadu Farmers' Management of Irrigation Systems Act, 2000",
    localWuaName: 'Water Users Association (WUA) / Distributary / Project Committee',
    department: 'Water Resources Department, Government of Tamil Nadu',
    portalUrl: 'https://www.india.gov.in/',
    portalLabel: 'National Portal of India (search Tamil Nadu WRD)',
    verifiedInRepo: false,
    disputeAndNoticeNotes:
      'Check voter roll listing, election notice status, and reservoir/canal release GOs through official Tamil Nadu WRD notices.',
  },
  {
    id: 'central',
    state: 'All India (Central reference)',
    actTitle: 'Command Area Development & Water Management (CADWM) / PIM Guidelines',
    localWuaName: 'National model framework (states legislate irrigation)',
    department: 'Ministry of Jal Shakti & Central Water Commission (CWC)',
    portalUrl: 'https://jalshakti.gov.in/',
    portalLabel: 'Ministry of Jal Shakti Portal',
    secondaryUrl: 'https://cwc.gov.in/',
    secondaryLabel: 'Central Water Commission',
    verifiedInRepo: true,
    disputeAndNoticeNotes:
      'Irrigation is primarily a State subject. Use central guidelines as background reference and CPGRAMS (pgportal.gov.in) only within its published scope.',
  },
]);

export const AUTHORITY_ISSUE_TYPES = Object.freeze([
  { id: 'missed_turn', label: 'Missed or shortened canal rotation turn' },
  { id: 'conflicting_notices', label: 'Conflicting canal release or closure notices' },
  { id: 'membership_roll', label: 'WUA membership, voter roll, or election dispute' },
  { id: 'fee_disclosure', label: 'Fee, water rate, receipt, or audit disclosure issue' },
  { id: 'field_channel_maintenance', label: 'Field-channel / single-outlet upkeep' },
  { id: 'structural_damage', label: 'Broken sluice gate, gauge, lining, or canal breach' },
  { id: 'unauthorized_diversion', label: 'Unauthorised diversion, pumping, or canal cut' },
  { id: 'boundary_gap', label: 'Outlet missing from WUA map / overlapping jurisdiction' },
]);

export const SAMPLE_NOTICE_SCENARIOS = Object.freeze({
  conflicting_pair: {
    label: 'Conflicting release vs closure & discharge',
    notices: [
      {
        id: 'N-101',
        canalId: 'Minor-4 / Outlet-12',
        outletScope: 'Tail-end outlets 10–14',
        authorityLevel: 'executive_engineer',
        issuerName: 'Executive Engineer, Division II',
        status: 'open',
        startDate: '2026-11-10',
        endDate: '2026-11-15',
        discharge: '2.5 cusec',
        issuedDate: '2026-11-05',
        signed: true,
        cancelsNoticeId: '',
      },
      {
        id: 'N-102',
        canalId: 'Minor-4 / Outlet-12',
        outletScope: 'Tail-end outlets 10–14',
        authorityLevel: 'wua',
        issuerName: 'WUA Notice Board',
        status: 'closed',
        startDate: '2026-11-12',
        endDate: '2026-11-16',
        discharge: '0 cusec',
        issuedDate: '2026-11-08',
        signed: false,
        cancelsNoticeId: '',
      },
    ],
  },
  superseded_and_unsigned: {
    label: 'Older notice still posted without cancellation',
    notices: [
      {
        id: 'N-201',
        canalId: 'Distributary-7 / Outlet-3',
        outletScope: 'All outlets',
        authorityLevel: 'section_officer',
        issuerName: 'Section Officer (JE)',
        status: 'open',
        startDate: '2026-11-20',
        endDate: '2026-11-25',
        discharge: '3.2 cusec',
        issuedDate: '2026-11-01',
        signed: true,
        cancelsNoticeId: '',
      },
      {
        id: 'N-202',
        canalId: 'Distributary-7 / Outlet-3',
        outletScope: 'Outlet 3',
        authorityLevel: 'section_officer',
        issuerName: 'Section Officer (JE)',
        status: 'open',
        startDate: '2026-11-20',
        endDate: '2026-11-25',
        discharge: '2.0 cusec',
        issuedDate: '2026-11-12',
        signed: true,
        cancelsNoticeId: '',
      },
    ],
  },
  sequential_clean: {
    label: 'Non-conflicting sequential rotation',
    notices: [
      {
        id: 'N-301',
        canalId: 'Minor-2 / Outlet-5',
        outletScope: 'Outlet 5',
        authorityLevel: 'section_officer',
        issuerName: 'Section Officer (JE)',
        status: 'open',
        startDate: '2026-11-01',
        endDate: '2026-11-05',
        discharge: '1.8 cusec',
        issuedDate: '2026-10-28',
        signed: true,
        cancelsNoticeId: '',
      },
      {
        id: 'N-302',
        canalId: 'Minor-2 / Outlet-5',
        outletScope: 'Outlet 5',
        authorityLevel: 'section_officer',
        issuerName: 'Section Officer (JE)',
        status: 'open',
        startDate: '2026-11-08',
        endDate: '2026-11-12',
        discharge: '1.8 cusec',
        issuedDate: '2026-10-29',
        signed: true,
        cancelsNoticeId: '',
      },
    ],
  },
});

export function normalizeText(value = '') {
  return String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function validateOfficialSourceUrl(value = '') {
  const source = String(value ?? '').trim();
  if (!source) {
    return { valid: true, empty: true, message: 'No custom source URL supplied.' };
  }
  try {
    const parsed = new URL(source);
    if (!['https:', 'http:'].includes(parsed.protocol) || parsed.username || parsed.password) {
      return {
        valid: false,
        empty: false,
        message: 'Use a public HTTP(S) URL without embedded credentials.',
      };
    }
    const isGovDomain = /\.(gov|nic)\.in$/i.test(parsed.hostname);
    return {
      valid: true,
      empty: false,
      isGovDomain,
      message: isGovDomain
        ? 'Valid official Indian government domain syntax; still verify publication date and currency.'
        : 'URL syntax is valid, but it does not end in .gov.in or .nic.in—verify it is an official authority source.',
    };
  } catch {
    return { valid: false, empty: false, message: 'Enter a valid public HTTP(S) URL.' };
  }
}

export function searchStateSources(query = '', stateFilter = 'All') {
  const needle = normalizeText(query);
  return STATE_WUA_SOURCES.filter((item) => {
    const matchesState = stateFilter === 'All' || item.state === stateFilter;
    if (!matchesState) return false;
    if (!needle) return true;
    const haystack = normalizeText(
      [item.state, item.actTitle, item.localWuaName, item.department, item.disputeAndNoticeNotes].join(' ')
    );
    return haystack.includes(needle);
  });
}

export function identifyResponsibleAuthority({
  issueType = 'missed_turn',
  scope = 'single_outlet',
  wuaStatus = 'active',
  daysUnresolved = 0,
} = {}) {
  const wuaUnavailable = wuaStatus !== 'active';
  const multiScope = scope === 'multi_wua' || scope === 'main_canal';
  const numericDays = Number(daysUnresolved) || 0;

  let primaryTier = 'wua';
  let departmentalFallback = 'section_officer';
  const escalationPath = ['wua', 'section_officer', 'sub_divisional_officer', 'executive_engineer'];
  let rationale =
    'Start in writing with the active WUA while logging dates and keeping a copy for departmental escalation.';

  if (issueType === 'structural_damage' || scope === 'main_canal') {
    primaryTier = 'executive_engineer';
    departmentalFallback = 'section_officer';
    escalationPath.splice(0, escalationPath.length, 'section_officer', 'sub_divisional_officer', 'executive_engineer', 'superintending_engineer');
    rationale =
      'Main/branch canal infrastructure, breaches, sluice repairs, and measuring gauges sit under the Irrigation Department regardless of WUA status.';
  } else if (issueType === 'boundary_gap') {
    primaryTier = 'executive_engineer';
    departmentalFallback = 'superintending_engineer';
    escalationPath.splice(0, escalationPath.length, 'sub_divisional_officer', 'executive_engineer', 'superintending_engineer', 'statutory_grievance');
    rationale =
      'Command-area boundaries, excluded tail-end outlets, and overlapping WUA jurisdiction must be confirmed by the Irrigation Division.';
  } else if (issueType === 'unauthorized_diversion') {
    primaryTier = 'section_officer';
    departmentalFallback = 'executive_engineer';
    escalationPath.splice(0, escalationPath.length, 'section_officer', 'sub_divisional_officer', 'executive_engineer', 'superintending_engineer');
    rationale =
      'Unauthorised cuts or diversions require Canal Officer / departmental enforcement (and District Magistrate coordination if needed).';
  } else if (issueType === 'conflicting_notices') {
    primaryTier = 'section_officer';
    departmentalFallback = 'executive_engineer';
    escalationPath.splice(0, escalationPath.length, 'section_officer', 'sub_divisional_officer', 'executive_engineer', 'statutory_grievance');
    rationale =
      'When notices conflict, seek written clarification from the issuing departmental officer (JE/SDO/EE) rather than relying on informal notices.';
  } else if (issueType === 'membership_roll') {
    primaryTier = wuaUnavailable ? 'executive_engineer' : 'wua';
    departmentalFallback = 'executive_engineer';
    escalationPath.splice(0, escalationPath.length, 'wua', 'executive_engineer', 'superintending_engineer', 'statutory_grievance');
    rationale = wuaUnavailable
      ? 'With an inactive or lapsed WUA, request voter-roll and election reconstitution details from the Irrigation Division / designated election authority.'
      : 'Request the notified member/voter roll from the WUA and escalate disputed entries or lapsed elections to the prescribed departmental/election officer.';
  } else if (issueType === 'fee_disclosure') {
    primaryTier = wuaUnavailable ? 'executive_engineer' : 'wua';
    departmentalFallback = 'executive_engineer';
    escalationPath.splice(0, escalationPath.length, 'wua', 'executive_engineer', 'statutory_grievance');
    rationale =
      'Ask the collector for the published tariff, general body resolution, and numbered receipt. Escalate unexplained or duplicate demands to the Executive Engineer or via RTI for audit records.';
  } else if (issueType === 'field_channel_maintenance' && !wuaUnavailable && !multiScope) {
    primaryTier = 'outlet_committee';
    departmentalFallback = 'section_officer';
    escalationPath.splice(0, escalationPath.length, 'outlet_committee', 'wua', 'section_officer', 'sub_divisional_officer');
    rationale =
      'Routine clearing below a single outlet generally sits with farmers, the Outlet Committee, and the WUA unless handover terms state otherwise.';
  } else if (multiScope) {
    primaryTier = 'distributary_committee';
    departmentalFallback = 'sub_divisional_officer';
    escalationPath.splice(0, escalationPath.length, 'distributary_committee', 'sub_divisional_officer', 'executive_engineer', 'superintending_engineer');
    rationale =
      'Issues crossing multiple WUAs require Distributary Committee coordination or direct Sub-Divisional/Divisional departmental review.';
  }

  if (wuaUnavailable && ['wua', 'outlet_committee', 'distributary_committee'].includes(primaryTier)) {
    primaryTier = scope === 'multi_wua' ? 'sub_divisional_officer' : 'section_officer';
    departmentalFallback = 'executive_engineer';
    rationale =
      'Because no active, elected WUA covers this outlet (coverage gap), route directly to the jurisdictional Irrigation Department office instead of waiting on a local committee.';
  }

  if (numericDays >= 30) {
    if (!escalationPath.includes('statutory_grievance')) escalationPath.push('statutory_grievance');
    if (primaryTier === 'wua' || primaryTier === 'outlet_committee') {
      primaryTier = 'executive_engineer';
    } else if (primaryTier === 'section_officer' || primaryTier === 'sub_divisional_officer') {
      primaryTier = 'superintending_engineer';
    }
    rationale += ' Issue has remained unresolved for 30+ days—escalate upward with prior written acknowledgements and consider RTI for pending action records.';
  } else if (numericDays >= 14 && ['wua', 'outlet_committee', 'section_officer'].includes(primaryTier)) {
    primaryTier = 'sub_divisional_officer';
    rationale += ' Issue has remained unresolved for 14+ days—escalate to the Sub-Divisional Officer (AE) with proof of the earlier request.';
  }

  const findTier = (id) => AUTHORITY_TIERS.find((tier) => tier.id === id) || AUTHORITY_TIERS[4];

  return {
    primary: findTier(primaryTier),
    departmentalFallback: findTier(departmentalFallback),
    bypassedWua: wuaUnavailable,
    escalationPath: escalationPath.map(findTier),
    rationale,
  };
}

export function assessAssociationCoverageGap({
  wuaExists = true,
  committeeActive = true,
  electionCurrent = true,
  outletIncluded = true,
  tailEndMapped = true,
  tenantRecognised = true,
  memberRollPublished = true,
  jurisdictionClear = true,
} = {}) {
  const gaps = [];

  if (!wuaExists) {
    gaps.push({
      id: 'no_wua',
      severity: 'high',
      title: 'No Water User Association constituted',
      impact: 'Farmers lack a local body to display schedules, coordinate turns, or hold maintenance funds.',
      fallbackAction: 'Route service, rotation, and maintenance requests directly to the Section Officer (JE) / Sub-Divisional Officer (AE).',
    });
  }
  if (wuaExists && !committeeActive) {
    gaps.push({
      id: 'inactive_committee',
      severity: 'high',
      title: 'WUA exists on paper but managing committee is inactive',
      impact: 'Meetings, grievance acknowledgement, and maintenance execution stall without accountable office-bearers.',
      fallbackAction: 'Ask the Executive Engineer to identify the interim departmental officer-in-charge or administrator.',
    });
  }
  if (wuaExists && !electionCurrent) {
    gaps.push({
      id: 'lapsed_election',
      severity: 'high',
      title: 'Managing committee elections overdue or lapsed',
      impact: 'Decisions on levies, work priorities, and member representation may lack current mandate.',
      fallbackAction: 'Seek election notification status and interim governance orders from the Irrigation Division / District Collector.',
    });
  }
  if (!outletIncluded) {
    gaps.push({
      id: 'outlet_excluded',
      severity: 'high',
      title: 'Outlet / chak excluded from WUA boundary map',
      impact: 'Water turns and O&M funds may bypass plots outside the notified association area.',
      fallbackAction: 'Request the certified command-area boundary map from the Executive Engineer (or via RTI) and demand direct departmental supply accountability.',
    });
  }
  if (!tailEndMapped) {
    gaps.push({
      id: 'tail_end_gap',
      severity: 'high',
      title: 'Tail-end reach not mapped or represented',
      impact: 'Upstream diversions go unrecorded and tail-end plots receive shortened or zero rotation turns.',
      fallbackAction: 'Document outlet codes, gauge status, and missed-turn dates and submit jointly to the Distributary Committee and SDO/EE.',
    });
  }
  if (!jurisdictionClear) {
    gaps.push({
      id: 'unclear_jurisdiction',
      severity: 'medium',
      title: 'Overlapping or unclear WUA / departmental jurisdiction',
      impact: 'Complaints bounce between neighbouring WUAs, Panchayat/local body, and Irrigation Department offices.',
      fallbackAction: 'Submit a single written jurisdiction-confirmation request to the Executive Engineer requesting the handover/boundary order.',
    });
  }
  if (!memberRollPublished) {
    gaps.push({
      id: 'missing_member_roll',
      severity: 'medium',
      title: 'Member or voter roll not published / inaccessible',
      impact: 'Farmers cannot verify voting eligibility, fee obligation, or fair committee representation.',
      fallbackAction: 'Request inspection/certified copy of the member roll from the WUA secretary or the prescribed officer under state rules / RTI.',
    });
  }
  if (!tenantRecognised) {
    gaps.push({
      id: 'tenant_gap',
      severity: 'medium',
      title: 'Tenant, sharecropper, or lessee recognition gap',
      impact: 'Active cultivators may be excluded from scheduling updates or dispute notices despite cultivating the plot.',
      fallbackAction: 'Confirm state PIM rules on tenant participation; request public canal rotation notices directly from the Section Officer regardless of voting membership.',
    });
  }

  const hasHigh = gaps.some((g) => g.severity === 'high');
  const status =
    gaps.length === 0
      ? 'No major WUA coverage gap flagged'
      : hasHigh
        ? 'Significant coverage gap — direct departmental escalation recommended'
        : 'Partial governance/access gap — seek written clarification';

  const recommendedAuthority = hasHigh
    ? 'Executive Engineer / Sub-Divisional Officer (Water Resources / Irrigation Dept)'
    : gaps.length > 0
      ? 'Active WUA with copy to Section Officer (JE)'
      : 'Active WUA / Outlet Committee (escalate to JE if unresolved)';

  return {
    hasGap: gaps.length > 0,
    hasHighSeverityGap: hasHigh,
    gapCount: gaps.length,
    status,
    gaps,
    recommendedAuthority,
  };
}

function parseDateMs(value) {
  if (!value || typeof value !== 'string') return NaN;
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return NaN;
  const ms = Date.parse(`${trimmed}T00:00:00Z`);
  return Number.isFinite(ms) ? ms : NaN;
}

function parseNumericFlow(value) {
  const match = String(value ?? '').trim().match(/(\d+(?:\.\d+)?)/);
  return match ? Number(match[1]) : NaN;
}

function scopesOverlap(scopeA, scopeB) {
  const a = normalizeText(scopeA);
  const b = normalizeText(scopeB);
  if (!a || !b) return true;
  if (a === b) return true;
  if (a.includes('all') || b.includes('all')) return true;
  if (a.includes(b) || b.includes(a)) return true;
  return false;
}

function windowsOverlap(aStart, aEnd, bStart, bEnd) {
  if (!Number.isFinite(aStart) || !Number.isFinite(aEnd) || !Number.isFinite(bStart) || !Number.isFinite(bEnd)) {
    return false;
  }
  return aStart <= bEnd && bStart <= aEnd;
}

export function detectConflictingScheduleNotices(notices = []) {
  const list = Array.isArray(notices) ? notices.filter(Boolean) : [];
  const conflicts = [];
  const warnings = [];

  for (const notice of list) {
    const id = notice.id || 'Unnamed notice';
    const startMs = parseDateMs(notice.startDate);
    const endMs = parseDateMs(notice.endDate);
    const issuedMs = parseDateMs(notice.issuedDate);

    if (!Number.isFinite(issuedMs)) {
      warnings.push({
        id: `missing-issue-date-${id}`,
        severity: 'medium',
        type: 'missing_issue_date',
        noticeIds: [id],
        message: `${id} is missing a valid issue date, so precedence against newer notices cannot be confirmed.`,
      });
    }
    if (!notice.signed || notice.authorityLevel === 'unofficial') {
      warnings.push({
        id: `unverified-source-${id}`,
        severity: 'medium',
        type: 'unverified_authority',
        noticeIds: [id],
        message: `${id} is unsigned or from an unverified source; verify it against a signed official departmental order.`,
      });
    }
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs < startMs) {
      conflicts.push({
        id: `invalid-window-${id}`,
        severity: 'medium',
        type: 'invalid_window',
        noticeIds: [id],
        message: `${id} has an end date (${notice.endDate}) earlier than its start date (${notice.startDate}).`,
      });
    }
  }

  for (let i = 0; i < list.length; i += 1) {
    for (let j = i + 1; j < list.length; j += 1) {
      const a = list[i];
      const b = list[j];
      const aId = a.id || `Notice-${i + 1}`;
      const bId = b.id || `Notice-${j + 1}`;

      const sameCanal =
        normalizeText(a.canalId) &&
        normalizeText(b.canalId) &&
        normalizeText(a.canalId) === normalizeText(b.canalId);
      if (!sameCanal) continue;
      if (!scopesOverlap(a.outletScope, b.outletScope)) continue;

      const aStart = parseDateMs(a.startDate);
      const aEnd = parseDateMs(a.endDate);
      const bStart = parseDateMs(b.startDate);
      const bEnd = parseDateMs(b.endDate);
      if (!windowsOverlap(aStart, aEnd, bStart, bEnd)) continue;

      const aCancelsB = normalizeText(a.cancelsNoticeId) === normalizeText(bId) && normalizeText(a.cancelsNoticeId) !== '';
      const bCancelsA = normalizeText(b.cancelsNoticeId) === normalizeText(aId) && normalizeText(b.cancelsNoticeId) !== '';
      const explicitlySuperseded = aCancelsB || bCancelsA;

      const aStatus = normalizeText(a.status);
      const bStatus = normalizeText(b.status);
      const isContradictoryStatus =
        (aStatus === 'open' && bStatus === 'closed') ||
        (aStatus === 'closed' && bStatus === 'open');

      if (isContradictoryStatus && !explicitlySuperseded) {
        conflicts.push({
          id: `status-${aId}-${bId}`,
          severity: 'high',
          type: 'status_conflict',
          noticeIds: [aId, bId],
          message: `${aId} marks ${a.canalId} as "${a.status}" while ${bId} marks an overlapping window as "${b.status}" without a formal cancellation reference.`,
        });
      }

      const aFlow = parseNumericFlow(a.discharge);
      const bFlow = parseNumericFlow(b.discharge);
      if (
        Number.isFinite(aFlow) &&
        Number.isFinite(bFlow) &&
        Math.abs(aFlow - bFlow) > 0.01 &&
        !isContradictoryStatus &&
        !explicitlySuperseded
      ) {
        conflicts.push({
          id: `discharge-${aId}-${bId}`,
          severity: 'medium',
          type: 'discharge_mismatch',
          noticeIds: [aId, bId],
          message: `${aId} lists discharge "${a.discharge}" while ${bId} lists "${b.discharge}" for overlapping dates on ${a.canalId}.`,
        });
      }

      const aRank = AUTHORITY_RANK_MAP[a.authorityLevel] || 0;
      const bRank = AUTHORITY_RANK_MAP[b.authorityLevel] || 0;
      if (aRank !== bRank && !explicitlySuperseded) {
        conflicts.push({
          id: `authority-${aId}-${bId}`,
          severity: 'high',
          type: 'authority_mismatch',
          noticeIds: [aId, bId],
          message: `Issuing-authority mismatch between ${aId} (${a.issuerName || a.authorityLevel}) and ${bId} (${b.issuerName || b.authorityLevel}) for overlapping windows without explicit supersession.`,
        });
      }

      const aIssued = parseDateMs(a.issuedDate);
      const bIssued = parseDateMs(b.issuedDate);
      if (Number.isFinite(aIssued) && Number.isFinite(bIssued) && aIssued !== bIssued && !explicitlySuperseded) {
        const older = aIssued < bIssued ? aId : bId;
        const newer = aIssued < bIssued ? bId : aId;
        conflicts.push({
          id: `superseded-${older}-${newer}`,
          severity: 'medium',
          type: 'superseded_without_cancellation',
          noticeIds: [older, newer],
          message: `Newer notice ${newer} overlaps older notice ${older} on ${a.canalId} but does not reference cancelling ${older}. Both notices remain visible.`,
        });
      }
    }
  }

  const rankedCandidates = [...list]
    .filter((n) => n.signed && n.authorityLevel !== 'unofficial')
    .sort((a, b) => {
      const rankDiff = (AUTHORITY_RANK_MAP[b.authorityLevel] || 0) - (AUTHORITY_RANK_MAP[a.authorityLevel] || 0);
      if (rankDiff !== 0) return rankDiff;
      const bIssued = parseDateMs(b.issuedDate);
      const aIssued = parseDateMs(a.issuedDate);
      return (Number.isFinite(bIssued) ? bIssued : 0) - (Number.isFinite(aIssued) ? aIssued : 0);
    });

  const controllingNotice = rankedCandidates[0] || null;
  const hasConflict = conflicts.length > 0;
  const hasHighConflict = conflicts.some((c) => c.severity === 'high');

  const summary = !list.length
    ? 'Add at least one canal notice to check.'
    : hasHighConflict
      ? `${conflicts.length} conflict(s) detected (high severity) — do not rely solely on a local board notice.`
      : hasConflict
        ? `${conflicts.length} conflict(s) detected — verify the controlling notice in writing.`
        : warnings.length > 0
          ? `No schedule overlap conflicts, but ${warnings.length} completeness warning(s) found.`
          : 'No conflicts detected across the entered notices.';

  return {
    hasConflict,
    hasHighConflict,
    conflicts,
    warnings,
    controllingNoticeHint: controllingNotice
      ? `Higher-ranked signed candidate pending written verification: ${controllingNotice.id || 'Notice'} (${controllingNotice.issuerName || controllingNotice.authorityLevel}). This tool does not make legal determinations.`
      : 'No signed official notice supplied yet; request a dated, signed circular from the Section Officer (JE) or Executive Engineer (EE).',
    summary,
  };
}

export function assessFeeDisclosure({
  feeType = 'wua_om_levy',
  tariffPublished = false,
  resolutionPassed = false,
  officialReceiptIssued = false,
  payeeIsOfficialAccount = false,
  accountsDisclosed = false,
  noDuplicateStateBill = false,
  paymentDateRecorded = false,
} = {}) {
  const gaps = [];
  if (!tariffPublished) gaps.push('Request the published tariff, rate card, or statutory water-rate schedule.');
  if (feeType !== 'water_rate' && feeType !== 'penalty' && !resolutionPassed) {
    gaps.push('Ask for the dated WUA general body or managing committee resolution authorising this levy or contribution.');
  }
  if (!officialReceiptIssued) gaps.push('Insist on a numbered official receipt citing the fee purpose and canal/plot reference.');
  if (!payeeIsOfficialAccount) gaps.push('Verify payment goes only to the official government treasury or registered WUA bank account—not personal accounts.');
  if (!accountsDisclosed) gaps.push('Request annual income-expenditure / audit disclosure before approving discretionary repair levies.');
  if (!noDuplicateStateBill) gaps.push('Check that you are not billed twice for the same crop/season by both the department and the WUA.');
  if (!paymentDateRecorded) gaps.push('Record the payment date and receipt/challan reference securely.');

  return {
    compliant: gaps.length === 0,
    gaps,
    status:
      gaps.length === 0
        ? 'Disclosure checks look complete — keep copies of tariff and receipts'
        : `${gaps.length} disclosure gap(s) — verify in writing before paying`,
  };
}

export function assessDocumentChecklist(checklist = [], completedIds = []) {
  const total = Array.isArray(checklist) ? checklist.length : 0;
  const doneSet = new Set(completedIds);
  const completed = (checklist || []).filter((item) => doneSet.has(item.id)).length;
  const percent = total ? Math.round((completed / total) * 100) : 0;
  return { total, completed, percent };
}

export function buildWuaDisputeDraft({
  state = '',
  district = '',
  canalAndOutlet = '',
  wuaName = '',
  issueType = '',
  authorityTarget = '',
  noticeSummary = '',
  feeSummary = '',
  requestedAction = '',
  referenceId = '',
} = {}) {
  const clean = (value, fallback) => String(value ?? '').trim() || fallback;
  return [
    'Subject: Written request regarding irrigation canal / WUA service and notice verification',
    `To: ${clean(authorityTarget, '[Jurisdictional Section Officer / Executive Engineer / WUA Secretary]')}`,
    `State / District: ${clean(state, '[State]')} / ${clean(district, '[District]')}`,
    `Canal / Distributary / Outlet: ${clean(canalAndOutlet, '[Canal, Minor & Outlet/Chak code]')}`,
    `WUA / Pani Panchayat (if constituted): ${clean(wuaName, '[WUA name, or write: None / inactive]')}`,
    `Issue category: ${clean(issueType, '[Missed turn / Conflicting notice / Coverage gap / Maintenance / Fee disclosure]')}`,
    `Schedule notice / date observations: ${clean(noticeSummary, '[List notice IDs, issue dates, issuing authority, and observed gap/conflict]')}`,
    `Fee / receipt details (if applicable): ${clean(feeSummary, '[Tariff cited, receipt status, or N/A]')}`,
    `Action requested: ${clean(requestedAction, '[Written clarification of controlling notice, restored turn, boundary confirmation, or audit copy]')}`,
    `Prior acknowledgement / reference: ${clean(referenceId, '[None yet / prior reference number]')}`,
    '',
    'Please provide a dated written acknowledgement and confirm the responsible office, applicable rule/circular, and expected review step.',
    'Privacy reminder: Do not include Aadhaar, PAN, bank account numbers, OTPs, or private phone numbers in shared public logs.',
  ].join('\n');
}
