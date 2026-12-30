/**
 * Public Cemetery Land Record and Maintenance Request Guide (#7810)
 *
 * Auto-discovered by NSOC26GuideCatalogue at:
 *   /nsoc26-guides/public-cemetery-land-record-maintenance-guide
 *
 * Informational preparation guide only:
 * - Does not submit applications, transmit personal data, or validate plot title.
 * - Never includes fabricated phone numbers, emails, addresses, or SLA promises.
 */

export const REVIEWED_DATE = '2026-12-30';

export const RECORD_DISCLOSURE_MATRIX = Object.freeze([
  {
    id: 'land_parcel_boundary',
    category: 'Land & Survey Records',
    recordName: 'Underlying land parcel, survey / khasra / khata number & boundary classification',
    disclosure: 'may_be_public',
    disclosureLabel: 'May be public',
    whatMayBeShown: 'Parcel identifier, notified public burial-ground classification, land-owning department, and survey map extract where published on state land-record portals.',
    whatStaysPrivate: 'Any private leaseholder or individual donor personal details not already lawfully published.',
    accessRoute: 'State revenue / Bhulekh portal, Tehsildar / Patwari office, municipal GIS cell, or RTI application to the land-owning office.',
  },
  {
    id: 'facility_rules_fees',
    category: 'Operations & Service Standards',
    recordName: 'Facility timings, approved fee schedule, caretakers’ desk & maintenance budget',
    disclosure: 'may_be_public',
    disclosureLabel: 'May be public',
    whatMayBeShown: 'Published gate timings, official fee chart, ward/panchayat maintenance work orders, approved contract scope, and designated officer role.',
    whatStaysPrivate: 'Personal mobile numbers or home addresses of caretakers or maintenance workers.',
    accessRoute: 'Noticeboard at the ground, municipal/panchayat website, eGramSwaraj work plans, or RTI proactive-disclosure register.',
  },
  {
    id: 'maintenance_inspection_log',
    category: 'Maintenance & Safety',
    recordName: 'Maintenance work status, hazard inspection summaries & sanitation logs',
    disclosure: 'may_be_public',
    disclosureLabel: 'May be public',
    whatMayBeShown: 'Work category, public area/zone reference, complaint ticket counts, inspection completion status, and repair schedules.',
    whatStaysPrivate: 'Complainant names, phone numbers, residential addresses, and photos showing mourners or identifiable graves.',
    accessRoute: 'Local body grievance portal, ward/panchayat office register inspection, or RTI request for public works records.',
  },
  {
    id: 'burial_interment_register',
    category: 'Burial & Plot Registers',
    recordName: 'Burial / interment register & historical archive entries',
    disclosure: 'restricted_or_redacted',
    disclosureLabel: 'Restricted / redacted extract',
    whatMayBeShown: 'Where local bye-laws permit, limited index confirmation (year, register volume, or non-identifying plot/section availability).',
    whatStaysPrivate: 'Full personal details, cause of death, informant/family identity, and bulk copies of active registers containing living relatives’ data.',
    accessRoute: 'Formal written request to the record custodian (often requiring proof of relationship, lawful interest, or official authorisation).',
  },
  {
    id: 'plot_allotment_receipt',
    category: 'Burial & Plot Registers',
    recordName: 'Plot / niche allotment letters, renewal terms & payment receipts',
    disclosure: 'restricted_or_redacted',
    disclosureLabel: 'Restricted / family-only',
    whatMayBeShown: 'General fee rules, plot-reopening policy, and renewal eligibility criteria without naming families.',
    whatStaysPrivate: 'Individual allotment holders, receipt serials linked to named families, next-of-kin contacts, and signature records.',
    accessRoute: 'Applicant or authorised family member request directly with the managing cemetery office or board.',
  },
  {
    id: 'sensitive_family_data',
    category: 'Protected Personal Data',
    recordName: 'Cause of death, ID numbers, death-certificate serials, next-of-kin contacts & exact grave GPS',
    disclosure: 'non_public_sensitive',
    disclosureLabel: 'Not public — do not share',
    whatMayBeShown: 'None in public requests, hazard complaints, or public portals.',
    whatStaysPrivate: 'All deceased-person sensitive attributes, Aadhaar/PAN/phone/email, medical notes, and private family location details.',
    accessRoute: 'Protected under civil registration, privacy, and local record-access rules; share minimum data only through verified official channels.',
  },
]);

export const AUTHORITY_VARIANTS = Object.freeze({
  municipal: {
    id: 'municipal',
    label: 'Municipal (Urban Local Body)',
    shortLabel: 'Municipal',
    scopeLabel: 'Municipal Corporation, Municipal Council, or Nagar Panchayat',
    summary:
      'In urban areas, cemetery operations are usually overseen by the municipal health/sanitation or engineering department, while underlying land survey records may sit with the district revenue office, Cantonment Board, Waqf Board, or a registered trust.',
    primaryOffices: [
      {
        role: 'Record Custodian',
        office: 'Municipal Health / Birth & Death / Cemetery Register Desk',
        responsibility: 'Maintains burial/interment registers, issues permitted extracts, and processes clerical correction requests.',
      },
      {
        role: 'Land & Boundary Office',
        office: 'Municipal Estate / Town Planning Cell & District Revenue (Tehsildar / Survey)',
        responsibility: 'Holds land parcel maps, notified burial-ground status, and boundary demarcation records.',
      },
      {
        role: 'Maintenance & Hazard Desk',
        office: 'Municipal Public Works / Engineering / Sanitation / Parks Wing',
        responsibility: 'Handles broken walls, drainage, waterlogging, fallen trees, lighting, waste clearing, and pathway repairs.',
      },
      {
        role: 'Access & Accessibility Desk',
        office: 'Zonal Officer / Ward Superintendent / RPwD Access Nodal Desk',
        responsibility: 'Addresses locked gates, published hours, ramp/walkway barriers, signage, and wheelchair/emergency access.',
      },
    ],
    recordTypes: [
      'Municipal burial / interment register (bound volume or e-register)',
      'Plot / niche allotment & renewal policy register',
      'Official fee receipt counterfoil (masked ref only)',
      'Municipal GIS / ward asset & land-parcel register',
      'Public works / ward maintenance work-order log',
    ],
    grievanceLadder: [
      {
        step: 1,
        level: 'Ward / Zonal Cemetery Desk',
        channel: 'Submit enquiry, correction request, or hazard ticket via the official municipal portal or ward office and retain the acknowledgement number.',
      },
      {
        step: 2,
        level: 'Zonal Officer / Health or Engineering Head',
        channel: 'Escalate with the original reference date, public area label, and unresolved gap (do not resend private family IDs publicly).',
      },
      {
        step: 3,
        level: 'Municipal Commissioner / Central Civic Grievance Cell',
        channel: 'Use the city’s published citizen grievance portal (for example, MCD 311, MyBMC, or BBMP Sahaya) or state urban grievance system.',
      },
      {
        step: 4,
        level: 'District Magistrate / State Urban Development / RTI & CPGRAMS',
        channel: 'Request written status of public records or maintenance action via RTI or file an escalation on the state/central grievance portal.',
      },
    ],
    hazardNote: 'For urban hazards near arterial roads, stormwater drains, or electric poles, confirm whether the adjoining road/drain/utility belongs to PWD, Jal Board/drainage wing, or the power discom.',
  },
  panchayat: {
    id: 'panchayat',
    label: 'Gram Panchayat (Rural Local Body)',
    shortLabel: 'Panchayat',
    scopeLabel: 'Gram Panchayat, Block Development Office (BDO), and Village Revenue Office',
    summary:
      'In rural areas, common burial grounds (kabristan / cemetery / village commons) are often maintained by the Gram Panchayat using Panchayat/eGramSwaraj funds, while underlying land records (khasra/khatauni/ror) are kept by the village revenue official (Patwari / Lekhpal / VAO) and Tehsil.',
    primaryOffices: [
      {
        role: 'Record Custodian',
        office: 'Gram Panchayat Secretary (Gram Sachiv / Panchayat Officer) or Cemetery Committee',
        responsibility: 'Coordinates local burial registers (where maintained), resolution records, and community maintenance requests.',
      },
      {
        role: 'Land & Boundary Office',
        office: 'Village Revenue Officer (Patwari / Lekhpal / VAO) & Tehsildar / Circle Office',
        responsibility: 'Maintains village map (shajra), khasra/khatauni/ROR entries, common-land classification, and boundary demarcation.',
      },
      {
        role: 'Maintenance & Hazard Desk',
        office: 'Gram Panchayat Office & Block Development Office (BDO)',
        responsibility: 'Plans fencing, approach paths, drainage, water supply, clearing, and public works listed in Gram Panchayat Development Plans (GPDP).',
      },
      {
        role: 'Access & Oversight Desk',
        office: 'Block Panchayat Samiti / Sub-Divisional Magistrate (SDM) / Zila Parishad',
        responsibility: 'Addresses blocked approach roads, contested public access, Gram Sabha resolutions, and unresolved panchayat complaints.',
      },
    ],
    recordTypes: [
      'Gram Panchayat asset register & GPDP work records (eGramSwaraj)',
      'Village burial / committee register (note: some rural grounds have no digital register)',
      'Revenue khasra / khatauni / ROR land-parcel extract & village map',
      'Gram Sabha resolution on fencing, maintenance, or common-land access',
      'Civil Registration (Birth & Death) sub-registrar entry where separate',
    ],
    grievanceLadder: [
      {
        step: 1,
        level: 'Gram Panchayat Office / Panchayat Secretary',
        channel: 'Submit a dated written enquiry or maintenance request (keep a stamped/signed copy or portal reference).',
      },
      {
        step: 2,
        level: 'Block Development Officer (BDO) / Panchayat Samiti',
        channel: 'Escalate if the panchayat office does not respond, if records are missing, or if approach-road / boundary works need block-level sanction.',
      },
      {
        step: 3,
        level: 'Tehsildar / SDM / District Panchayati Raj Officer (DPRO)',
        channel: 'Raise land-record classification, demarcation, encroachment, or overlapping-custody issues with the revenue/district office.',
      },
      {
        step: 4,
        level: 'State Public Grievance Portal / RTI / CPGRAMS',
        channel: 'Use the state grievance portal (e.g., Jansunwai/CM helpline), file an RTI for public land/work records, or escalate via CPGRAMS.',
      },
    ],
    hazardNote: 'If a rural burial ground lacks a permanent register or boundary wall, record a dated public-area description and ask the BDO or Tehsil to confirm the official custodian before requesting repairs.',
  },
});

export const CORRECTION_WORKFLOWS = Object.freeze([
  {
    id: 'burial_register_correction',
    title: 'Burial / Interment Register Correction',
    authority: 'Municipal Health / Cemetery Register Desk, Gram Panchayat Custodian, or Managing Board',
    whenToUse: 'Misspelled entry, wrong burial date, incorrect plot/section reference, or omitted archival line.',
    steps: [
      'Identify the exact register year, volume/page reference (if known), and field needing correction.',
      'Ask the custodian which official correction form and proof of relationship or authority apply locally.',
      'Submit redacted/necessary supporting copies only through the official counter or verified portal — retain originals.',
      'Ask for a written acknowledgement, expected verification step, and confirmation of whether an updated certified extract will be issued.',
    ],
    note: 'Clerical corrections never adjudicate family inheritance, plot ownership, or legal title.',
  },
  {
    id: 'land_record_correction',
    title: 'Underlying Land / Survey Record Correction',
    authority: 'District Revenue Office (Tehsildar / Patwari / Survey Settlement) or Municipal Estate Cell',
    whenToUse: 'Missing burial-ground classification, incorrect survey/khasra area, boundary mismatch, or disputed managing-body name.',
    steps: [
      'Check the published land-record extract (e.g., state Bhulekh/ROR portal) to note the survey/parcel identifier.',
      'Confirm whether the parcel is vested in the municipality, Gram Panchayat, Waqf Board, Cantonment Board, or Revenue Department.',
      'File a formal demarcation or record-correction petition with the competent revenue officer or estate cell.',
      'Retain the petition diary number and request a written speaking order or survey notice before relying on updated boundaries.',
    ],
    note: 'Do not assume a cemetery caretaker can alter government revenue land records.',
  },
  {
    id: 'death_register_reconciliation',
    title: 'Death Certificate / Civil Registration Reconciliation',
    authority: 'Registrar of Births and Deaths (Municipal / Panchayat / CRS)',
    whenToUse: 'Burial register entry does not match the civil death certificate issued under the Registration of Births and Deaths Act.',
    steps: [
      'Confirm which registrar holds the statutory death entry (municipal registrar or rural sub-registrar).',
      'Separate the civil-registration correction process from the cemetery register correction process.',
      'Apply for clerical correction or delayed entry through the official registrar channel (never post certificate numbers publicly).',
      'Once issued, provide the official reference to the cemetery custodian if cross-updating the burial register is required.',
    ],
    note: 'A burial receipt alone is not automatically a statutory death certificate.',
  },
]);

export const HAZARD_CATEGORIES = Object.freeze([
  { id: 'structural_wall_gate', label: 'Damaged boundary wall, railing, or unstable gate', urgency: 'High — isolate safe distance and report promptly' },
  { id: 'tree_branch_hazard', label: 'Leaning tree or fallen branches over public pathway', urgency: 'High — report to parks/horticulture & disaster desk' },
  { id: 'waterlogging_drain', label: 'Open drain, waterlogging, or broken culvert', urgency: 'High — note public zone only; do not enter drain' },
  { id: 'walkway_accessibility', label: 'Uneven pathway, broken ramp, or blocked wheelchair access', urgency: 'Medium — note barrier-free access impact' },
  { id: 'lighting_safety', label: 'Broken streetlights or unsafe unlit entry path', urgency: 'Medium — note approximate entry gate/zone' },
  { id: 'sanitation_waste', label: 'Waste accumulation, stagnant water, or broken water tap', urgency: 'Medium — describe public area without photographing mourners' },
  { id: 'access_lockout', label: 'Locked gate during published hours or blocked approach road', urgency: 'Medium — compare against posted public timings' },
]);

export const OVERLAP_RULES = Object.freeze([
  {
    id: 'caretaker_vs_revenue',
    label: 'Caretaker / local body differs from land-owning revenue office',
    authorities: ['Local managing body (Municipality / Gram Panchayat)', 'District Revenue / Tehsildar Land Records'],
    guidance: 'File maintenance/access issues with the managing body, and land-record/boundary/demarcation queries with Revenue. Ask both offices for written confirmation of custody.',
  },
  {
    id: 'waqf_or_trust',
    label: 'Notified Waqf kabristan, church, or public charitable trust involved',
    authorities: ['State Waqf Board / Trust Committee', 'Municipal / Panchayat civic-services desk'],
    guidance: 'Register custody and plot rules usually sit with the Waqf Board or trust; adjoining roads, drains, streetlights, and public sanitation often remain with the local body.',
  },
  {
    id: 'cantonment_overlap',
    label: 'Cantonment Board area borders a civil municipal ward',
    authorities: ['Cantonment Board / Defence Estates Office', 'Adjacent Municipal Corporation / Council'],
    guidance: 'Verify exact boundary notification on the Cantonment Board portal (cantt.gov.in) before filing to avoid cross-office closure without action.',
  },
  {
    id: 'peri_urban_transition',
    label: 'Peri-urban / newly merged village between Gram Panchayat and Municipality',
    authorities: ['Gram Panchayat / BDO', 'Incoming Municipal Council / Urban Local Body'],
    guidance: 'During boundary transitions, records may still sit with the outgoing panchayat or Tehsil. Request written handover confirmation specifying the current custodian.',
  },
  {
    id: 'external_road_drain',
    label: 'Approach road, culvert, or stormwater drain managed by another agency',
    authorities: ['Local body cemetery desk', 'PWD / Irrigation / Rural Works / Power Discom'],
    guidance: 'Log the external road/utility hazard separately with the owning department while keeping a linked reference with the cemetery office.',
  },
]);

export const VERIFIED_CONTACTS = Object.freeze([
  {
    id: 'contact-mohua',
    name: 'Ministry of Housing and Urban Affairs (MoHUA)',
    variant: 'municipal',
    scope: 'national',
    role: 'Urban local-body policy & national civic-service reference',
    portalUrl: 'https://mohua.gov.in/',
    channelNote: 'Use official website for urban-body frameworks; local cemetery operations are handled by your state/city urban body.',
    helpline: null,
    verifiedDate: REVIEWED_DATE,
    verificationNote: 'Official .gov.in portal verified; local ward numbers vary by city.',
  },
  {
    id: 'contact-mcd',
    name: 'Municipal Corporation of Delhi (MCD)',
    variant: 'municipal',
    scope: 'example_ulb',
    role: 'Burial/cremation rules, ward sanitation & civic grievance intake (Delhi)',
    portalUrl: 'https://mcdonline.nic.in/portal',
    channelNote: 'Use the official MCD portal or MCD 311 grievance channel for municipal maintenance, sanitation, and records enquiries.',
    helpline: null,
    verifiedDate: REVIEWED_DATE,
    verificationNote: 'Official .nic.in portal verified; confirm your ward/zone office on the portal.',
  },
  {
    id: 'contact-mcgm',
    name: 'Brihanmumbai Municipal Corporation (BMC / MCGM)',
    variant: 'municipal',
    scope: 'example_ulb',
    role: 'Public burial ground records, ward maintenance & 24×7 civic complaints (Mumbai)',
    portalUrl: 'https://portal.mcgm.gov.in/',
    channelNote: 'Lodge civic maintenance complaints via MyBMC Central Complaint Registration System on the official portal or helpline 1916.',
    helpline: '1916',
    verifiedDate: REVIEWED_DATE,
    verificationNote: 'Official portal and 1916 civic helpline verified via mcgm.gov.in.',
  },
  {
    id: 'contact-bbmp',
    name: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
    variant: 'municipal',
    scope: 'example_ulb',
    role: 'Ward public amenities, burial ground notices & Sahaya grievance channel (Bengaluru)',
    portalUrl: 'https://bbmp.gov.in/',
    channelNote: 'File maintenance and access complaints via BBMP Sahaya on the official portal or helpline 1533 (confirm current routing on site).',
    helpline: '1533',
    verifiedDate: REVIEWED_DATE,
    verificationNote: 'Official .gov.in portal verified; confirm current zone contacts on bbmp.gov.in.',
  },
  {
    id: 'contact-mopr',
    name: 'Ministry of Panchayati Raj (MoPR)',
    variant: 'panchayat',
    scope: 'national',
    role: 'Rural local-body governance & Panchayati Raj resource portal',
    portalUrl: 'https://panchayat.gov.in/',
    channelNote: 'National rural governance portal; verify your state Panchayati Raj directory and Gram Panchayat office locally.',
    helpline: null,
    verifiedDate: REVIEWED_DATE,
    verificationNote: 'Official .gov.in portal verified; local village office details vary by district.',
  },
  {
    id: 'contact-egramswaraj',
    name: 'eGramSwaraj Portal',
    variant: 'panchayat',
    scope: 'national',
    role: 'Gram Panchayat asset registers, GPDP plans & public works transparency',
    portalUrl: 'https://egramswaraj.gov.in/',
    channelNote: 'Check publicly disclosed Gram Panchayat work plans, budgets, and asset registers for your village.',
    helpline: null,
    verifiedDate: REVIEWED_DATE,
    verificationNote: 'Official .gov.in portal verified; direct grievances go to the Panchayat/BDO or state portal.',
  },
  {
    id: 'contact-up-pr',
    name: 'UP Panchayati Raj Department',
    variant: 'panchayat',
    scope: 'example_state',
    role: 'State rural local-body directory & panchayat guidance (Uttar Pradesh example)',
    portalUrl: 'https://panchayatiraj.up.nic.in/',
    channelNote: 'Example state Panchayati Raj portal. Other states maintain their own official rural-development / panchayat portals.',
    helpline: null,
    verifiedDate: REVIEWED_DATE,
    verificationNote: 'Official .nic.in portal verified; confirm district/block office listings on site.',
  },
  {
    id: 'contact-up-jansunwai',
    name: 'UP Jansunwai — Samadhan Grievance Portal',
    variant: 'panchayat',
    scope: 'example_state',
    role: 'State-level public grievance filing & tracking (Uttar Pradesh example)',
    portalUrl: 'https://jansunwai.up.nic.in/',
    channelNote: 'Example state grievance portal for rural and urban local-body complaints.',
    helpline: null,
    verifiedDate: REVIEWED_DATE,
    verificationNote: 'Official .nic.in portal verified.',
  },
  {
    id: 'contact-up-bhulekh',
    name: 'UP Bhulekh (State Land Records Example)',
    variant: 'both',
    scope: 'land_records',
    role: 'Public land-record / khasra-khatauni lookup (Uttar Pradesh example)',
    portalUrl: 'https://upbhulekh.gov.in/',
    channelNote: 'Use your own state’s official Bhulekh / Bhoomi / Dharani / ROR portal to check underlying survey classification.',
    helpline: null,
    verifiedDate: REVIEWED_DATE,
    verificationNote: 'Official .gov.in portal verified.',
  },
  {
    id: 'contact-cantt',
    name: 'Cantonment Boards Portal (eChhawani / DGDE)',
    variant: 'both',
    scope: 'overlapping',
    role: 'Cemetery oversight and civic services inside notified Cantonment areas',
    portalUrl: 'https://cantt.gov.in/',
    channelNote: 'Check whether the ground lies within a Cantonment Board limit before filing with a civil municipality or panchayat.',
    helpline: null,
    verifiedDate: REVIEWED_DATE,
    verificationNote: 'Official .gov.in portal verified.',
  },
  {
    id: 'contact-waqf',
    name: 'Central Waqf Portal',
    variant: 'both',
    scope: 'overlapping',
    role: 'Oversight entry point for notified Waqf properties & kabristans',
    portalUrl: 'https://waqf.gov.in/',
    channelNote: 'Use for State Waqf Board linkage when a burial ground is a notified Waqf property.',
    helpline: null,
    verifiedDate: REVIEWED_DATE,
    verificationNote: 'Official .gov.in portal verified.',
  },
  {
    id: 'contact-cpgrams',
    name: 'CPGRAMS (Centralised Public Grievance Portal)',
    variant: 'both',
    scope: 'grievance',
    role: 'Online escalation portal for unresolved public-authority grievances',
    portalUrl: 'https://pgportal.gov.in/',
    channelNote: 'File grievances directly on the portal (do not send complaints as plain emails). Retain the registration number.',
    helpline: null,
    verifiedDate: REVIEWED_DATE,
    verificationNote: 'Official .gov.in portal verified; no general voice helpline for CPGRAMS.',
  },
  {
    id: 'contact-rti',
    name: 'RTI Online Portal',
    variant: 'both',
    scope: 'records',
    role: 'Right to Information filings for public land, works & policy disclosures',
    portalUrl: 'https://rtionline.gov.in/',
    channelNote: 'Covers central authorities; use your state’s official RTI portal for municipal bodies, Gram Panchayats, and revenue offices.',
    helpline: null,
    verifiedDate: REVIEWED_DATE,
    verificationNote: 'Official .gov.in portal verified.',
  },
  {
    id: 'contact-depwd',
    name: 'Department of Empowerment of Persons with Disabilities (DEPwD)',
    variant: 'both',
    scope: 'accessibility',
    role: 'RPwD Act & public-facility barrier-free accessibility standards',
    portalUrl: 'https://depwd.gov.in/',
    channelNote: 'Reference for accessible ramps, pathways, and inclusive public-ground entry expectations.',
    helpline: null,
    verifiedDate: REVIEWED_DATE,
    verificationNote: 'Official .gov.in portal verified.',
  },
  {
    id: 'contact-india-gov',
    name: 'State & UT Official Website Directory (india.gov.in)',
    variant: 'both',
    scope: 'directory',
    role: 'Find your state’s verified municipal, panchayat, revenue & RTI websites',
    portalUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    channelNote: 'Start here whenever your city, district, or state portal is not listed above.',
    helpline: null,
    verifiedDate: REVIEWED_DATE,
    verificationNote: 'Official .gov.in directory verified.',
  },
]);

export default {
  id: 'public-cemetery-land-record-maintenance-guide',
  title: 'Public Cemetery Land Record and Maintenance Request Guide',
  summary:
    'Local-authority service guide for cemetery land and burial records, maintenance and hazard requests, access issues, correction workflows, and verified official grievance channels across municipal and Gram Panchayat variants.',
  focus:
    'Separates public land/maintenance disclosures from protected family records, flags incomplete records and overlapping management authorities, and screens hazard drafts for private family information.',
  jurisdictionNote:
    'Cemetery custody, burial-register access, fees, correction rules, and maintenance powers vary by State/UT, local body (municipal corporation, council, Gram Panchayat, Cantonment Board), and notified trust/Waqf status. This guide is informational only and does not claim land ownership, verify heirship, validate plot title, or submit requests.',
  pageComponent: 'PublicCemeteryLandRecordMaintenanceGuide',
  reviewedDate: REVIEWED_DATE,
  steps: [
    {
      title: 'Confirm local-body variant (Municipal or Gram Panchayat) and custody type',
      detail: 'Check whether the ground sits inside an urban ward, rural Gram Panchayat, Cantonment Board, or notified Waqf/trust property before contacting an office.',
    },
    {
      title: 'Separate public land/works records from restricted family burial entries',
      detail: 'Land survey numbers, timings, fee charts, and maintenance logs may be public; deceased details, cause of death, next-of-kin contacts, and certificate serials must stay private.',
    },
    {
      title: 'Check record completeness before filing an enquiry or correction',
      detail: 'Gather non-sensitive clues such as cemetery name, locality, approximate date or register year, and plot/section or survey reference. Note clearly if legacy registers are missing or unindexed.',
    },
    {
      title: 'Route overlapping authorities explicitly instead of guessing one office',
      detail: 'When caretaker, land-owner (Revenue), or external road/drain agencies differ, keep separate linked references and ask for written custody confirmation.',
    },
    {
      title: 'Report hazards and access barriers using safe public-area descriptions',
      detail: 'Stay clear of unstable walls, open drains, or falling branches. Avoid photographing mourners, private ceremonies, readable headstone details, or family contact data.',
    },
    {
      title: 'Track official acknowledgements and escalate through verified channels',
      detail: 'Retain the complaint/RTI reference, date, and designated office. Escalate unresolved matters along the municipal or panchayat grievance ladder.',
    },
  ],
  checklist: [
    { id: 'cem-check-1', label: 'Confirmed whether the cemetery is under a Municipal body, Gram Panchayat, Cantonment Board, or Waqf/trust' },
    { id: 'cem-check-2', label: 'Separated burial-register enquiry from underlying land-record / survey enquiry' },
    { id: 'cem-check-3', label: 'Checked which records may be public vs restricted to authorised family members' },
    { id: 'cem-check-4', label: 'Flagged any incomplete clues (missing plot/section, year, or legacy register status)' },
    { id: 'cem-check-5', label: 'Identified any overlapping authorities and noted written confirmation needed' },
    { id: 'cem-check-6', label: 'Removed deceased names, cause of death, IDs, phones, emails, and exact grave GPS from public drafts' },
    { id: 'cem-check-7', label: 'Verified the local portal URL is an official HTTPS government or authorised board site' },
    { id: 'cem-check-8', label: 'Recorded submission date, official acknowledgement number, and next escalation channel' },
  ],
  scenarios: [
    {
      title: 'Incomplete or legacy burial register',
      detail: 'If plot/section numbers or register years are missing, ask the custodian about bound archive volumes, alternate index books, or revenue land records, and retain a written "not found / unindexed" response.',
    },
    {
      title: 'Municipal caretaker vs. district revenue land record',
      detail: 'Municipal health or sanitation teams often manage upkeep while the Tehsildar/Revenue office holds parcel title and boundary maps. Keep both enquiries separate.',
    },
    {
      title: 'Peri-urban Gram Panchayat merged into a Municipality',
      detail: 'Confirm written custody handover between the outgoing Gram Panchayat/BDO and the incoming urban local body before repeating a correction or maintenance request.',
    },
    {
      title: 'Hazard affects mourners or wheelchair access',
      detail: 'Describe only the public zone (e.g., east entry ramp or boundary drain) and date/time observed. Never include names of mourners, deceased persons, or private contact details.',
    },
  ],
  sourceHints: [
    'Use only verified official HTTPS (.gov.in / .nic.in) portals or notified board notices.',
    'Do not upload ID documents, death certificates, or photographs of mourners into this preparation guide.',
    'Civic Help Setu never adjudicates land ownership, plot title, boundary disputes, or legal heirship.',
  ],
  variants: AUTHORITY_VARIANTS,
  recordDisclosureMatrix: RECORD_DISCLOSURE_MATRIX,
  correctionWorkflows: CORRECTION_WORKFLOWS,
  hazardCategories: HAZARD_CATEGORIES,
  overlapRules: OVERLAP_RULES,
  verifiedContacts: VERIFIED_CONTACTS,
};
