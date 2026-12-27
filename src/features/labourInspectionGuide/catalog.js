/**
 * @file catalog.js
 * @description Official jurisdiction rules, labour inspectorate routing profiles,
 * verified confidentiality & anonymity rules/limitations, safe evidence checklist,
 * official portal directory, and clearly labeled illustrative scenarios for
 * Issue #3306: Labour-Inspection Complaint Confidentiality and Follow-Up Guide.
 *
 * Legal baseline reflected as of December 2026:
 * - Four Labour Codes enforced effective 21 November 2025, with Central Rules notified
 *   on 8 May 2026 (Draft 30 Dec 2025):
 *   1. Occupational Safety, Health and Working Conditions (OSHWC) Code, 2020
 *      (Sections 2(1)(b), 34–35, 39(1)–(3), 121 — Inspector-cum-Facilitator & source secrecy)
 *   2. Code on Wages, 2019 (Sections 2(d), 45, 51–52 & Wages (Central) Rules, 2026 Rule 53)
 *   3. Industrial Relations Code, 2020 (Section 2(b) Central vs State Appropriate Government
 *      & contract-labour principal-employer proviso)
 *   4. Code on Social Security, 2020 (Sections 2(3), 56, 58, 122)
 * - Legacy cross-references retained where transitional state rules apply (Factories Act, 1948
 *   Sections 118 & 118A; Mines Act, 1952 / DGMS; Dock Workers safety / DGFASLI).
 * - Public grievance & RTI rules: RTI Act, 2005 Sec. 8(1)(g); DoPT OM No. 104/76/2011-AVD.I
 *   & CVC Circulars on anonymous/pseudonymous complaints; Whistle Blowers Protection Act, 2014
 *   (public servants only; not brought into force/notified); Companies Act, 2013 Sec. 177(9).
 *
 * Provenance policy:
 * - Official portal & rule records (`isIllustrativeDemo: false`) link ONLY to verified
 *   HTTPS authority domains in `ALLOWED_AUTHORITY_HOSTS`.
 * - Illustrative examples (`isIllustrativeDemo: true`) carry explicit `[Illustrative Demo]`
 *   prefixes and synthetic IDs solely for educational walkthroughs.
 */

export const CATALOG_REFERENCE_DATE = '2026-12-27';

export const MISSING_FIELD_LABEL =
  'Not confirmed in official summary — verify directly on the competent authority portal';

export const FRESHNESS_THRESHOLDS = Object.freeze({
  agingDays: 90,
  staleDays: 180,
});

export const ALLOWED_AUTHORITY_HOSTS = Object.freeze([
  'labour.gov.in',
  'clc.gov.in',
  'samadhan.labour.gov.in',
  'shramsuvidha.gov.in',
  'dgms.gov.in',
  'dgfasli.gov.in',
  'epfigms.gov.in',
  'epfindia.gov.in',
  'esic.gov.in',
  'esic.nic.in',
  'pencil.gov.in',
  'eshram.gov.in',
  'gms.eshram.gov.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'indiacode.nic.in',
  'egazette.gov.in',
  'pib.gov.in',
  'nalsa.gov.in',
  'cybercrime.gov.in',
  'labour.maharashtra.gov.in',
  'labour.karnataka.gov.in',
  'labour.tn.gov.in',
  'labour.delhi.gov.in',
  'uplabour.gov.in',
]);

export const NO_PROMISE_GUARDRAIL =
  'No Promise of Anonymity or Enforcement Outcome: Civic Help Setu is an educational preparation guide and local-only reference tracker. It does NOT submit complaints to government authorities, cannot determine binding jurisdiction, makes NO promise of anonymity (most official portals require OTP/contact verification and individual wage/dispute claims notify the employer), and makes NO promise that an inspection, penalty, or back-wage recovery will occur. Draft and save records only on a personal device and private network — never on employer-owned hardware, company email, or office Wi-Fi.';

export const URGENT_HELP_CALLOUT = Object.freeze({
  title: 'Immediate Danger, Child Labour Rescue, Free Legal Aid & Fee-Scam Warnings',
  numbers: [
    '112 (Emergency — immediate workplace danger, violence, or severe accident)',
    '1098 (Childline — urgent reporting for suspected child / hazardous adolescent labour)',
    '15100 (NALSA Free Legal Aid Helpline — retaliation, disputed claims, or legal representation)',
    '1930 (National Cyber Crime Helpline — report fake complaint-fee or OTP scams)',
  ],
  instruction:
    'Official Indian labour portals (SAMADHAN, EPFiGMS, PENCIL, e-Shram, CPGRAMS, and State Labour portals) do NOT charge worker filing fees via private agents. Never share Aadhaar biometrics, UAN passwords, or OTPs with intermediaries.',
});

export const PROVENANCE_TYPES = Object.freeze({
  OFFICIAL_PORTAL: 'official_portal',
  ILLUSTRATIVE_DEMO: 'illustrative_demo',
});

export const JURISDICTION_PROFILES = Object.freeze([
  {
    id: 'central_sphere',
    name: 'Central Sphere (Railways, Mines, Oilfields, Major Ports, Airlines, Telecom, Banks, Insurance, Central PSUs)',
    appropriateGovernment: 'Central Government',
    primaryAuthorityTitle: 'Chief Labour Commissioner (Central) / Regional & Assistant Labour Commissioners (Central)',
    safetyInspectorateTitle: 'Sector-specific Central Inspectorate (DGMS for mines; DGFASLI Dock Safety for major ports; Central OSHWC Inspector-cum-Facilitator)',
    primaryPortalLabel: 'SAMADHAN Portal (Central Sphere Claims & Complaints)',
    primaryPortalUrl: 'https://samadhan.labour.gov.in/',
    secondaryPortalLabel: 'Chief Labour Commissioner (Central)',
    secondaryPortalUrl: 'https://clc.gov.in/',
    rulesNote:
      'Defined under IR Code Sec. 2(b), Code on Wages Sec. 2(d), and OSHWC Code Sec. 2(1)(b). Central Rules notified 8 May 2026 apply. Note: CPSUs remain Central Sphere even if Central equity drops below 50% post-commencement.',
    isFallback: false,
  },
  {
    id: 'maharashtra',
    name: 'Maharashtra (State Sphere — Factories, Shops, Commercial Offices, IT/ITES, State PSUs)',
    appropriateGovernment: 'Government of Maharashtra',
    primaryAuthorityTitle: 'Maharashtra Labour Commissionerate (Shops & Establishments / Wages / IR) & DISH (Factories)',
    safetyInspectorateTitle: 'Directorate of Industrial Safety & Health (DISH) / State OSHWC Chief Inspector-cum-Facilitator',
    primaryPortalLabel: 'Maharashtra Labour Department Portal',
    primaryPortalUrl: 'https://labour.maharashtra.gov.in/',
    secondaryPortalLabel: 'CLC State Labour Departments Directory',
    secondaryPortalUrl: 'https://clc.gov.in/state-labour-departments/',
    rulesNote:
      'State Labour Commissionerate handles shops/commercial wages & conciliation; DISH handles factory safety inspections. Verify applicable Maharashtra rules on the official state portal.',
    isFallback: false,
  },
  {
    id: 'karnataka',
    name: 'Karnataka (State Sphere — Factories, Shops, Commercial Offices, IT/ITES, State PSUs)',
    appropriateGovernment: 'Government of Karnataka',
    primaryAuthorityTitle: 'Department of Labour, Karnataka (ALC / Labour Inspector / Conciliation Officer)',
    safetyInspectorateTitle: 'Department of Factories, Boilers, Industrial Safety & Health, Karnataka',
    primaryPortalLabel: 'Karnataka Labour Department Portal',
    primaryPortalUrl: 'https://labour.karnataka.gov.in/',
    secondaryPortalLabel: 'CLC State Labour Departments Directory',
    secondaryPortalUrl: 'https://clc.gov.in/state-labour-departments/',
    rulesNote:
      'Verify district Labour Officer vs Factories & Boilers division on the official Karnataka Labour portal before filing.',
    isFallback: false,
  },
  {
    id: 'tamil_nadu',
    name: 'Tamil Nadu (State Sphere — Factories, Shops, Commercial Offices, IT/ITES, State PSUs)',
    appropriateGovernment: 'Government of Tamil Nadu',
    primaryAuthorityTitle: 'Tamil Nadu Labour Department (Joint / Assistant Commissioner of Labour)',
    safetyInspectorateTitle: 'Directorate of Industrial Safety and Health (DISH), Tamil Nadu',
    primaryPortalLabel: 'Tamil Nadu Labour Department Portal',
    primaryPortalUrl: 'https://labour.tn.gov.in/',
    secondaryPortalLabel: 'CLC State Labour Departments Directory',
    secondaryPortalUrl: 'https://clc.gov.in/state-labour-departments/',
    rulesNote:
      'DISH covers factory safety/OSH inspections while the Labour Department handles Shops & Establishments, minimum wages, and industrial disputes.',
    isFallback: false,
  },
  {
    id: 'delhi',
    name: 'NCT of Delhi (State Sphere — Shops, Commercial Offices, Warehouses, Local Factories)',
    appropriateGovernment: 'Government of NCT of Delhi',
    primaryAuthorityTitle: 'Labour Department, Govt. of NCT of Delhi (District Labour Commissioner / Inspector)',
    safetyInspectorateTitle: 'Chief Inspector of Factories / Delhi OSHWC Inspectorate',
    primaryPortalLabel: 'Delhi Labour Department Portal',
    primaryPortalUrl: 'https://labour.delhi.gov.in/',
    secondaryPortalLabel: 'CLC State Labour Departments Directory',
    secondaryPortalUrl: 'https://clc.gov.in/state-labour-departments/',
    rulesNote:
      'For Central Govt / Central PSU / Bank / Airline / Metro-rail workplaces located in Delhi, check Central Sphere (CLC(C) / SAMADHAN) rather than NCT Labour Department.',
    isFallback: false,
  },
  {
    id: 'uttar_pradesh',
    name: 'Uttar Pradesh (State Sphere — Factories, Shops, Commercial Offices, State PSUs)',
    appropriateGovernment: 'Government of Uttar Pradesh',
    primaryAuthorityTitle: 'Labour Department, Uttar Pradesh (Regional DLC / ALC / Labour Enforcement Officer)',
    safetyInspectorateTitle: 'Directorate of Factories, Uttar Pradesh / State OSHWC Inspectorate',
    primaryPortalLabel: 'Uttar Pradesh Labour Department Portal',
    primaryPortalUrl: 'https://uplabour.gov.in/',
    secondaryPortalLabel: 'CLC State Labour Departments Directory',
    secondaryPortalUrl: 'https://clc.gov.in/state-labour-departments/',
    rulesNote:
      'Verify district regional labour office vs Directorate of Factories office on the official UP Labour portal.',
    isFallback: false,
  },
  {
    id: 'other_state_ut',
    name: 'Other State / Union Territory (Verify via Official CLC(C) State Directory)',
    appropriateGovernment: 'Respective State Government or UT Administration',
    primaryAuthorityTitle: 'State Labour Commissionerate / UT Labour Department (District ALC / Labour Inspector)',
    safetyInspectorateTitle: 'State Chief Inspector of Factories / DISH / Shops & Establishments Inspectorate',
    primaryPortalLabel: 'CLC(C) State Labour Departments Directory',
    primaryPortalUrl: 'https://clc.gov.in/state-labour-departments/',
    secondaryPortalLabel: 'MoLE State Government Labour Departments List',
    secondaryPortalUrl: 'https://www.labour.gov.in/state-government-labour-departments',
    rulesNote:
      'Never substitute another state’s portal or domain. Look up your exact State/UT official .gov.in or .nic.in labour department link from the CLC(C) or Ministry of Labour directory.',
    isFallback: true,
  },
  {
    id: 'unsure_sphere',
    name: 'Not Sure — Help Me Check Central vs State Sphere',
    appropriateGovernment: 'Requires Appropriate-Government Check Before Filing',
    primaryAuthorityTitle: 'Check Principal Establishment Sector & Ownership First (IR Code Sec. 2(b) / CoW Sec. 2(d))',
    safetyInspectorateTitle: 'Verify whether Central (CLC(C)/DGMS/DGFASLI) or State (DISH/State Labour Dept) holds jurisdiction',
    primaryPortalLabel: 'Chief Labour Commissioner (Central) — Jurisdiction & Offices',
    primaryPortalUrl: 'https://clc.gov.in/',
    secondaryPortalLabel: 'CLC(C) State Labour Departments Directory',
    secondaryPortalUrl: 'https://clc.gov.in/state-labour-departments/',
    rulesNote:
      'As a rule of thumb, State Labour Inspectorates do NOT inspect Central Sphere establishments (Railways, Mines, Major Ports, Banks, Insurance, Telecom, Airlines, CPSUs), and Central officers do not handle ordinary State-sphere private shops/factories. If unsure, consult NALSA (15100) or confirm on your payslip/appointment letter/LIN.',
    isFallback: true,
  },
]);

export const ESTABLISHMENT_TYPES = Object.freeze([
  {
    id: 'factory_manufacturing',
    label: 'Factory / Manufacturing Plant / Industrial or Hazardous Process Unit',
    shortRule:
      'Safety/hazardous conditions route to State Chief Inspector of Factories / DISH (or Central OSHWC/DGFASLI technical support for notified central units); wages/disputes route to State Labour Commissioner or CLC(C) if Central PSU.',
    forcesCentralSphere: false,
  },
  {
    id: 'shop_commercial_it',
    label: 'Shop, Commercial Office, Warehouse, Retail, Hospitality, or IT/ITES',
    shortRule:
      'State Shops & Establishments / State Labour Commissionerate for private establishments; Central Sphere (CLC(C)/SAMADHAN) if the employer is a Bank, Insurance Co., Telecom operator, Airline, or Central PSU.',
    forcesCentralSphere: false,
  },
  {
    id: 'mine_oilfield',
    label: 'Mine, Quarry, Mineral Extraction, or Oilfield',
    shortRule:
      'Always Central Sphere under Constitution & Labour Codes: safety & working conditions fall under Directorate General of Mines Safety (DGMS); wages/IR/contract labour fall under CLC(C) via SAMADHAN.',
    forcesCentralSphere: true,
  },
  {
    id: 'major_port_dock',
    label: 'Major Port or Dock Cargo / Ship-Repair Work',
    shortRule:
      'Central Sphere: dock safety inspections route to Inspector of Dock Safety / DGFASLI; wages, contract labour & IR route to CLC(C) via SAMADHAN.',
    forcesCentralSphere: true,
  },
  {
    id: 'building_construction',
    label: 'Building & Construction Site (BOCW / Infrastructure Project)',
    shortRule:
      'Routes to CLC(C) / SAMADHAN if executing Central Govt / Railway / Airport / Major Port / CPSU works; otherwise State Labour Department & State BOCW / OSHWC Inspectorate.',
    forcesCentralSphere: false,
  },
  {
    id: 'contract_outsourced',
    label: 'Contract / Outsourced Agency Worker Deployed at a Client Site',
    shortRule:
      'Critical proviso (IR Code Sec. 2(b) / OSHWC Code): Jurisdiction follows the PRINCIPAL EMPLOYER’S establishment sphere, not merely the staffing agency’s office address.',
    forcesCentralSphere: false,
  },
  {
    id: 'social_security_pf_esic',
    label: 'EPF / Pension / ESIC Deduction or Registration Default (Any Establishment)',
    shortRule:
      'Specialized statutory agencies handle PF & ESI compliance regardless of state/central sphere: EPFO (EPFiGMS) for Provident Fund/EPS/EDLI and ESIC for medical/cash benefits & ESI defaults.',
    forcesCentralSphere: false,
  },
  {
    id: 'child_adolescent_labour',
    label: 'Suspected Child (<14 yrs) or Hazardous Adolescent (14–18 yrs) Labour',
    shortRule:
      'Routes to District Nodal Officer via PENCIL Portal (`pencil.gov.in`) + District Labour Inspectorate + emergency rescue helplines 1098 / 112.',
    forcesCentralSphere: false,
  },
  {
    id: 'unorganised_migrant_gig',
    label: 'Unorganised / Inter-State Migrant / Domestic / Gig & Platform Work',
    shortRule:
      'Use e-Shram Grievance Management System (`gms.eshram.gov.in`), State Labour Commissionerate (for minimum wage / contractor violations), or NALSA 15100 for legal aid.',
    forcesCentralSphere: false,
  },
]);

export const COMPLAINT_GOALS = Object.freeze([
  {
    id: 'safety_general_inspection',
    label: 'Workplace Safety, Working Hours, Hazardous Conditions, or General Statutory Inspection',
  },
  {
    id: 'personal_monetary_claim',
    label: 'Personal Unpaid Wages, Overtime, Gratuity, Bonus, or Individual Termination Dispute',
  },
  {
    id: 'collective_union_filing',
    label: 'Collective / Multi-Worker Complaint or Claim Filed Through a Registered Trade Union',
  },
  {
    id: 'social_security_or_rescue',
    label: 'EPF / ESIC Statutory Non-Remittance OR Urgent Child-Labour Reporting',
  },
]);

export const CONFIDENTIALITY_CONFIRMATION_LEVELS = Object.freeze({
  CONFIRMED_PROTECTION: 'confirmed_protection',
  CONFIRMED_RESTRICTION: 'confirmed_restriction',
  CONFIRMED_LIMITATION: 'confirmed_limitation',
  CONFIRMED_NOT_APPLICABLE: 'confirmed_not_applicable',
  UNCONFIRMED_VERIFY: 'unconfirmed_verify',
});

export const CONFIDENTIALITY_RULE_PROVISIONS = Object.freeze([
  {
    id: 'oshwc-sec-39-3',
    title: 'OSHWC Code, 2020 Section 39(3) (and Legacy Factories Act Section 118A)',
    status: CONFIDENTIALITY_CONFIRMATION_LEVELS.CONFIRMED_PROTECTION,
    statusLabel: 'Confirmed Statutory Source Non-Disclosure (NOT True Anonymity)',
    statutoryRef: 'OSHWC Code, 2020 Sec. 39(3) & Sec. 121; Factories Act, 1948 Sec. 118A',
    summary:
      'Overrides the RTI Act, 2005: no Chief Inspector-cum-Facilitator or Inspector-cum-Facilitator may disclose the source of a complaint alleging contravention of the OSHWC Code without the complainant’s consent, nor disclose to the employer or representative during an inspection that the visit is pursuant to a complaint. Unauthorized disclosure by officials carries penalties under Sec. 121 (up to 3 months imprisonment and/or ₹1,00,000 fine).',
    limitationNote:
      'This shields your identity from the employer and RTI applicants ONLY when the authority knows who you are and handles an OSHWC compliance/safety inspection complaint. It does NOT guarantee that an employer cannot deduce who complained in a small team, nor does it apply when you file an individual monetary claim.',
    sourceLabel: 'India Code — Central Acts Repository',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'rti-sec-8-1-g',
    title: 'Right to Information Act, 2005 Section 8(1)(g)',
    status: CONFIDENTIALITY_CONFIRMATION_LEVELS.CONFIRMED_PROTECTION,
    statusLabel: 'Confirmed RTI Exemption for Confidential Sources & Physical Safety',
    statutoryRef: 'RTI Act, 2005 Sec. 8(1)(g)',
    summary:
      'Exempts public authorities from disclosing information that would endanger the life or physical safety of any person or identify the source of information or assistance given in confidence for law enforcement or security purposes.',
    limitationNote:
      'Protects against third-party RTI disclosure requests; does NOT prevent disclosure required by a competent court or during formal personal adjudication proceedings.',
    sourceLabel: 'RTI Online Portal (DoPT)',
    sourceUrl: 'https://rtionline.gov.in/',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'dopt-cvc-anonymous-bar',
    title: 'DoPT & CVC Policy on Anonymous / Pseudonymous Complaints & Portal OTP Rules',
    status: CONFIDENTIALITY_CONFIRMATION_LEVELS.CONFIRMED_RESTRICTION,
    statusLabel: 'Confirmed Restriction: Truly Anonymous / Pseudonymous Filings Generally Not Acted Upon',
    statutoryRef: 'DoPT OM No. 104/76/2011-AVD.I (18 Oct 2013 & reiterations); CPGRAMS / SAMADHAN Intake Rules',
    summary:
      'Under Central Government DoPT & CVC instructions, complaints lacking verifiable complainant name and contact details (anonymous) or using fictitious unverified identities (pseudonymous) are liable to be filed/closed without inquiry. Digital portals (SAMADHAN, CPGRAMS, EPFiGMS) require mobile OTP / email registration.',
    limitationNote:
      'Do not rely on sending an unverified anonymous letter expecting a guaranteed formal enforcement order. Distinguish "anonymous to the authority" (generally rejected/untracked) from "identified to the inspectorate with source confidentiality requested under OSHWC Sec. 39(3)".',
    sourceLabel: 'CPGRAMS Official Portal (DARPG)',
    sourceUrl: 'https://pgportal.gov.in/',
    lastVerifiedDate: '2026-12-22',
  },
  {
    id: 'cow-samadhan-employer-notice',
    title: 'Individual Wage, Overtime, Gratuity & Dismissal Claims (Code on Wages Sec. 45 / Rule 53 / SAMADHAN)',
    status: CONFIDENTIALITY_CONFIRMATION_LEVELS.CONFIRMED_LIMITATION,
    statusLabel: 'Confirmed Limitation: Employer Must Be Notified in Personal Recovery Claims',
    statutoryRef: 'Code on Wages, 2019 Sec. 45, 51 & Central Rule 53 (2026); IR Code Conciliation / SAMADHAN',
    summary:
      'When you file an individual claim for unpaid wages, illegal deductions, gratuity, bonus, or wrongful termination, the authority or Conciliation Officer issues summons/notices to the employer to respond, verify payroll records, or attend hearings. Code on Wages Sec. 51 lacks an OSHWC Sec. 39(3) RTI override for individual claim proceedings.',
    limitationNote:
      'Complete confidentiality from the employer is structurally impossible for personal back-wage or reinstatement disputes because the employer has a legal right to know whose dues are claimed.',
    sourceLabel: 'SAMADHAN Portal (MoLE)',
    sourceUrl: 'https://samadhan.labour.gov.in/',
    lastVerifiedDate: '2026-12-22',
  },
  {
    id: 'wbpa-2014-companies-sec-177',
    title: 'Whistle Blowers Protection Act, 2014 & Companies Act Sec. 177(9) Scope Warning',
    status: CONFIDENTIALITY_CONFIRMATION_LEVELS.CONFIRMED_NOT_APPLICABLE,
    statusLabel: 'Confirmed Non-Coverage for General Private-Sector Labour Complaints',
    statutoryRef: 'Whistle Blowers Protection Act, 2014 (Unnotified; Public Servants Only) & Companies Act, 2013 Sec. 177(9)',
    summary:
      'The Whistle Blowers Protection Act, 2014 applies solely to disclosures concerning public servants and has NOT been brought into force/notified by the Central Government. Companies Act Sec. 177(9) mandates internal vigil mechanisms only for listed and specified classes of companies — not external labour inspectorate enforcement.',
    limitationNote:
      'Never assume private-sector labour complaints carry Whistle Blowers Act immunity. Use internal corporate hotlines cautiously because internal HR/vigil teams work for the company, not a statutory inspectorate.',
    sourceLabel: 'Press Information Bureau (Official Releases)',
    sourceUrl: 'https://pib.gov.in/',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'state-portal-unconfirmed-anon',
    title: 'State Labour Portals & Local Helplines — Anonymous Intake Rules',
    status: CONFIDENTIALITY_CONFIRMATION_LEVELS.UNCONFIRMED_VERIFY,
    statusLabel: 'Not Confirmed by Default — Verify Directly on Your State Portal',
    statutoryRef: 'State-Specific Rules & Portal Intake Workflows',
    summary:
      'Most state labour portals require applicant phone/Aadhaar/registration details to generate a tracking ID. Whether a specific state helpline accepts non-identifying safety tips varies and is NOT confirmed in a uniform national rule outside OSHWC Sec. 39(3) source protection.',
    limitationNote:
      'Before typing identifying details into any portal form, read its privacy/consent prompt and verify whether you are submitting an OSHWC inspection tip or an identified wage claim.',
    sourceLabel: 'CLC(C) State Labour Departments Directory',
    sourceUrl: 'https://clc.gov.in/state-labour-departments/',
    lastVerifiedDate: '2026-12-20',
  },
]);

export const FILING_CHANNELS = Object.freeze([
  { id: 'oshwc_inspectorate', label: 'Factory / OSHWC Inspector-cum-Facilitator (Safety & Working Conditions)' },
  { id: 'samadhan_claim', label: 'SAMADHAN / Labour Commissioner (Personal Wage, Gratuity, Bonus, IR Claim)' },
  { id: 'trade_union_collective', label: 'Registered Trade Union Collective Filing (Multi-Worker / Establishment Issue)' },
  { id: 'epfigms_esic', label: 'EPFiGMS / ESIC Portal (PF, Pension, or ESI Contribution Default)' },
  { id: 'cpgrams', label: 'CPGRAMS (`pgportal.gov.in` — Administrative Redress / Escalation)' },
  { id: 'pencil_child_labour', label: 'PENCIL Portal (`pencil.gov.in`) / 1098 (Child or Hazardous Adolescent Labour)' },
]);

export const INSPECTORATE_AND_PORTAL_RECORDS = Object.freeze([
  {
    id: 'rec-samadhan',
    title: 'SAMADHAN Portal (MoLE / CLC(C))',
    category: 'central_claims_ir',
    jurisdictionScope: 'Central Sphere (and state-linked integrations where listed)',
    officialUrl: 'https://samadhan.labour.gov.in/',
    portalRole: 'File & track Industrial Disputes, Code on Wages claims, gratuity/maternity applications, and general complaints.',
    anonymousOptionRule: 'NOT anonymous — requires mobile/email registration and OTP; employer is notified in personal claims/conciliation.',
    trackingMechanism: 'Issues online Complaint / Dispute Reference ID trackable on SAMADHAN and UMANG.',
    lastVerifiedDate: '2026-12-22',
    isIllustrativeDemo: false,
  },
  {
    id: 'rec-clc-states',
    title: 'Chief Labour Commissioner (Central) & State Labour Departments Directory',
    category: 'jurisdiction_routing',
    jurisdictionScope: 'All States & UTs + Central Sphere Regional Offices',
    officialUrl: 'https://clc.gov.in/state-labour-departments/',
    portalRole: 'Verify Central Sphere RLC(C)/ALC(C) contacts or jump directly to your official State Labour Department domain.',
    anonymousOptionRule: 'Directory resource — check target state portal’s OTP/registration rules before filing.',
    trackingMechanism: 'Links to individual state portals; tracking depends on the specific state system.',
    lastVerifiedDate: '2026-12-22',
    isIllustrativeDemo: false,
  },
  {
    id: 'rec-shram-suvidha',
    title: 'Shram Suvidha Portal (Unified Labour & Inspection Portal)',
    category: 'inspection_scheme',
    jurisdictionScope: 'Central & Participating State Labour Inspectorates (LIN & Randomized Web Inspections)',
    officialUrl: 'https://shramsuvidha.gov.in/',
    portalRole: 'Establishment Labour Identification Number (LIN), unified returns, and web-based randomized inspection workflows.',
    anonymousOptionRule: 'Compliance/inspection management platform — not an anonymous public tip dropbox.',
    trackingMechanism: 'Inspection reports & LIN compliance status tracked by registered stakeholders/inspectors.',
    lastVerifiedDate: '2026-12-20',
    isIllustrativeDemo: false,
  },
  {
    id: 'rec-dgms',
    title: 'Directorate General of Mines Safety (DGMS)',
    category: 'sector_safety',
    jurisdictionScope: 'Central Sphere — All Mines, Quarries & Oilfields across India',
    officialUrl: 'https://www.dgms.gov.in/',
    portalRole: 'Occupational safety, accident reporting, and mine inspection jurisdiction across coal, metal, and oil mines.',
    anonymousOptionRule: 'OSHWC Sec. 39(3) source confidentiality applies to safety complaints; specific portal/regional intake instructions must be checked on dgms.gov.in.',
    trackingMechanism: MISSING_FIELD_LABEL,
    lastVerifiedDate: '2026-12-22',
    isIllustrativeDemo: false,
  },
  {
    id: 'rec-dgfasli',
    title: 'Directorate General Factory Advice Service & Labour Institutes (DGFASLI / DGOSH)',
    category: 'sector_safety',
    jurisdictionScope: 'Central Sphere Dock Safety & National Factory OSH Policy / Technical Guidance',
    officialUrl: 'https://dgfasli.gov.in/',
    portalRole: 'Dock safety inspection enforcement at major ports and technical OSH coordination with State Chief Inspectors of Factories (DISH).',
    anonymousOptionRule: 'OSHWC Sec. 39(3) / legacy Dock & Factories safety source non-disclosure rules apply; portal does not promise anonymous online filing.',
    trackingMechanism: MISSING_FIELD_LABEL,
    lastVerifiedDate: '2026-12-22',
    isIllustrativeDemo: false,
  },
  {
    id: 'rec-epfigms',
    title: 'EPFiGMS (Employees’ Provident Fund Grievance Portal)',
    category: 'social_security',
    jurisdictionScope: 'All EPF-Covered Establishments Nationwide',
    officialUrl: 'https://epfigms.gov.in/',
    portalRole: 'Register & track grievances for unpaid PF deductions, KYC/UAN mismatches, transfer/withdrawal delays, and pension issues.',
    anonymousOptionRule: 'NOT anonymous — tracks via UAN / PPO / establishment details and mobile/email OTP.',
    trackingMechanism: 'Generates EPFiGMS Registration Number with online "View Status" & reminder features.',
    lastVerifiedDate: '2026-12-22',
    isIllustrativeDemo: false,
  },
  {
    id: 'rec-esic',
    title: 'Employees’ State Insurance Corporation (ESIC)',
    category: 'social_security',
    jurisdictionScope: 'All ESIC-Covered Establishments Nationwide',
    officialUrl: 'https://www.esic.gov.in/',
    portalRole: 'Verify ESI insurance number/contributions or escalate denial of medical/sickness/maternity benefits (alongside CPGRAMS).',
    anonymousOptionRule: 'NOT anonymous — requires Insured Person (IP) details or CPGRAMS login.',
    trackingMechanism: 'Tracks via ESIC grievance desk / CPGRAMS Registration Number.',
    lastVerifiedDate: '2026-12-22',
    isIllustrativeDemo: false,
  },
  {
    id: 'rec-pencil',
    title: 'PENCIL Portal (No Child Labour Enforcement & Complaint Corner)',
    category: 'child_labour',
    jurisdictionScope: 'All Districts Nationwide (District Nodal Officers)',
    officialUrl: 'https://pencil.gov.in/',
    portalRole: 'Report suspected child (<14) or hazardous adolescent (14–18) labour directly to the District Nodal Officer (DNO).',
    anonymousOptionRule: 'Requires contact/incident details to prevent spam and route to DNO; for urgent rescue call 1098 / 112 (absolute anonymity still cannot be promised if witness evidence is required).',
    trackingMechanism: 'Generates a Complaint Reference Number trackable online on PENCIL.',
    lastVerifiedDate: '2026-12-22',
    isIllustrativeDemo: false,
  },
  {
    id: 'rec-eshram-gms',
    title: 'e-Shram Grievance Management System (Unorganised & Migrant Workers)',
    category: 'unorganised_migrant',
    jurisdictionScope: 'Unorganised, Migrant, Domestic & Platform Workers Nationwide',
    officialUrl: 'https://gms.eshram.gov.in/',
    portalRole: 'Lodge and track e-Shram registration, scheme, or unorganised-worker grievances.',
    anonymousOptionRule: 'NOT anonymous — requires UAN / mobile registration.',
    trackingMechanism: 'Generates e-Shram grievance token number trackable online.',
    lastVerifiedDate: '2026-12-22',
    isIllustrativeDemo: false,
  },
  {
    id: 'rec-cpgrams',
    title: 'CPGRAMS (Centralized Public Grievance Redress & Monitoring System)',
    category: 'follow_up_escalation',
    jurisdictionScope: 'Central Ministries (MoLE, EPFO, ESIC, CLC(C)) & Linked State Grievance Cells',
    officialUrl: 'https://pgportal.gov.in/',
    portalRole: 'Follow up prolonged inaction on central labour/PF/ESI complaints or lodge non-monetary administrative complaints.',
    anonymousOptionRule: 'NOT anonymous — requires registration with mobile/email OTP; DoPT rules bar action on anonymous/unverified complaints.',
    trackingMechanism: 'Generates Registration Number (e.g., MOLBR/E/...) trackable online with appeal option if closed unsatisfactorily.',
    lastVerifiedDate: '2026-12-22',
    isIllustrativeDemo: false,
  },
  {
    id: 'rec-nalsa',
    title: 'NALSA Free Legal Aid & District Legal Services Authorities (DLSA)',
    category: 'legal_aid',
    jurisdictionScope: 'All Districts Nationwide (Helpline 15100)',
    officialUrl: 'https://nalsa.gov.in/',
    portalRole: 'Free legal advice and representation for eligible workers, retaliation protection advice, and labour-court assistance.',
    anonymousOptionRule: 'Confidential legal consultation norms apply during advice intake; formal filings require claimant identification.',
    trackingMechanism: 'DLSA application receipt / Helpline 15100 reference.',
    lastVerifiedDate: '2026-12-22',
    isIllustrativeDemo: false,
  },
  {
    id: 'demo-oshwc-safety',
    title: '[Illustrative Demo] Factory Ventilation & Locked-Exit Safety Complaint (OSHWC Sec. 39(3))',
    category: 'sector_safety',
    jurisdictionScope: '[Illustrative Demo] Private State-Sphere Manufacturing Unit (120 workers)',
    officialUrl: 'https://clc.gov.in/state-labour-departments/',
    portalRole: '[Illustrative Demo] Worker files safety inspection complaint with State DISH / Chief Inspector-cum-Facilitator and withholds consent for source disclosure.',
    anonymousOptionRule: '[Illustrative Demo] Authority registers worker contact privately; OSHWC Sec. 39(3) bars disclosing source or complaint trigger during site visit, though small-team inference risk remains.',
    trackingMechanism: '[Illustrative Demo] Synthetic tracker ID DEMO-DISH-2026-0042 saved locally on personal phone.',
    lastVerifiedDate: '2026-12-20',
    isIllustrativeDemo: true,
  },
  {
    id: 'demo-contract-wage',
    title: '[Illustrative Demo] Outsourced Housekeeping Staff Minimum-Wage Shortfall at Central Bank Branch',
    category: 'central_claims_ir',
    jurisdictionScope: '[Illustrative Demo] Contract worker deployed at Central Sphere Bank -> CLC(C) / SAMADHAN',
    officialUrl: 'https://samadhan.labour.gov.in/',
    portalRole: '[Illustrative Demo] Even though staffing agency is private, Principal Employer is a Central Sphere Bank, so claim routes to RLC(C) / SAMADHAN (or jointly via union).',
    anonymousOptionRule: '[Illustrative Demo] Identity CANNOT be kept confidential from employer/contractor for individual back-wage orders because notices are served for hearing.',
    trackingMechanism: '[Illustrative Demo] Synthetic tracker ID DEMO-SAM-2026-0001 with follow-up dates.',
    lastVerifiedDate: '2026-12-20',
    isIllustrativeDemo: true,
  },
]);

export const EVIDENCE_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'ev-legal-name-address',
    stage: '1. Establishment & Jurisdiction Verification',
    label: 'Confirm the employer’s registered legal entity name, unit address, and (for outsourced staff) Principal Employer name',
    safetyRule: 'Check appointment letter, payslip header, or statutory workplace notice board — never rely only on a storefront brand name.',
    statutoryRef: 'IR Code Sec. 2(b) / CoW Sec. 50',
  },
  {
    id: 'ev-sphere-check',
    stage: '1. Establishment & Jurisdiction Verification',
    label: 'Determine State vs Central Sphere and verify whether OSH safety (DISH/DGMS/DGFASLI) or wages/IR (Labour Commissioner/CLC) applies',
    safetyRule: 'Filing with the wrong sphere (e.g., State office for a Mine or Bank) causes jurisdictional rejection or transfer delays.',
    statutoryRef: 'OSHWC Sec. 2(1)(b) / CoW Sec. 2(d)',
  },
  {
    id: 'ev-lin-pf-code',
    stage: '1. Establishment & Jurisdiction Verification',
    label: 'Note Labour Identification Number (LIN), PF Establishment Code, or ESIC Code if printed on your own payslip or public notice board',
    safetyRule: 'Only copy numbers displayed to workers or on your own documents; do NOT access restricted HR or finance folders.',
    statutoryRef: 'Shram Suvidha / EPF & ESIC Rules',
  },
  {
    id: 'ev-personal-employment-docs',
    stage: '2. Safe, Lawful Personal Evidence Collection',
    label: 'Collect your own lawful employment records (appointment letter, ID card, payslips, bank salary credits, UAN/ESIC passbook)',
    safetyRule: 'Keep copies on a personal phone/cloud outside employer devices. Never take third-party coworkers’ Aadhaar, bank, or medical files without consent.',
    statutoryRef: 'Code on Wages Sec. 45 / Evidence Basics',
  },
  {
    id: 'ev-dated-hazard-log',
    stage: '2. Safe, Lawful Personal Evidence Collection',
    label: 'Maintain a personal dated diary of hours, safety hazards, blocked exits, or wage deductions (dates, shift times, location, witnesses willing to corroborate)',
    safetyRule: 'Write factual notes privately at home. Do NOT copy proprietary formulas, client lists, source code, or non-public financial records.',
    statutoryRef: 'OSHWC Code Sec. 39 / Sec. 35',
  },
  {
    id: 'ev-redact-third-party-pii',
    stage: '2. Safe, Lawful Personal Evidence Collection',
    label: 'Redact unrelated coworkers’ phone numbers, emails, Aadhaar, PAN, and client names before attaching shared rosters or emails',
    safetyRule: 'Redacting third-party PII protects fellow workers from retaliation and prevents accidental data-privacy violations.',
    statutoryRef: 'Data Minimization & Worker Safety',
  },
  {
    id: 'ev-personal-device-network',
    stage: '3. Safe Portal Submission & Confidentiality Confirmation',
    label: 'Draft and submit complaints strictly from your personal device, personal email, and private mobile data — never office laptop or office Wi-Fi',
    safetyRule: 'Employer-managed devices and networks can log keystrokes, browser URLs, or uploaded attachments.',
    statutoryRef: 'Operational Security Best Practice',
  },
  {
    id: 'ev-verify-gov-domain',
    stage: '3. Safe Portal Submission & Confidentiality Confirmation',
    label: 'Verify the exact official HTTPS `.gov.in` or `.nic.in` domain before entering mobile OTP or complaint details',
    safetyRule: 'Official portals never ask for payment via UPI or ask you to install screen-sharing apps.',
    statutoryRef: 'Cyber Safety / Helpline 1930',
  },
  {
    id: 'ev-confidentiality-boundary',
    stage: '3. Safe Portal Submission & Confidentiality Confirmation',
    label: 'Confirm whether your filing triggers an OSHWC safety inspection (invoke Sec. 39(3) non-disclosure) or an individual wage claim (employer will be notified)',
    safetyRule: 'Record explicitly in your OSHWC complaint that you do NOT consent to source disclosure under Section 39(3), while understanding inference risks remain.',
    statutoryRef: 'OSHWC Code Sec. 39(3) / CoW Sec. 45',
  },
  {
    id: 'ev-save-reference-receipt',
    stage: '4. Reference Tracking, Retaliation Log & Follow-Up',
    label: 'Save the portal Reference / Docket / Registration Number, submission date, and screenshot/PDF receipt privately outside work',
    safetyRule: 'Do not store only an SMS if your phone SIM is employer-issued; back up the docket number in your personal records.',
    statutoryRef: 'SAMADHAN / CPGRAMS / PENCIL Tracking',
  },
  {
    id: 'ev-retaliation-chronology',
    stage: '4. Reference Tracking, Retaliation Log & Follow-Up',
    label: 'If adverse action occurs (sudden shift change, suspension, threats), record a neutral chronology and contact NALSA (15100) or your union promptly',
    safetyRule: 'Preserve written transfer/show-cause emails without violating workplace IT rules; seek legal advice before signing coerced resignations.',
    statutoryRef: 'IR Code Unfair Labour Practices / NALSA 15100',
  },
  {
    id: 'ev-safe-followup-channel',
    stage: '4. Reference Tracking, Retaliation Log & Follow-Up',
    label: 'Use official portal status check or CPGRAMS/RTI carefully for delayed cases — avoid publishing confidential complainant details in public RTI requests',
    safetyRule: 'Remember: RTI Act Sec. 8(1)(g) & OSHWC Sec. 39(3) shield complainant identity, so ask only for procedural action-taken status on your own docket.',
    statutoryRef: 'CPGRAMS / RTI Sec. 8(1)(g)',
  },
]);

export const EVIDENCE_BOUNDARY_MATRIX = Object.freeze([
  {
    id: 'safe-personal-docs',
    safeToCollect: 'Your own appointment letter, ID card, payslips, bank salary statements, EPF/UAN passbook, ESIC card, shift roster showing your hours.',
    avoidCollecting: 'Coworkers’ unredacted Aadhaar/PAN/bank numbers or private HR personnel files belonging to other staff.',
    reason: 'Personal employment records prove your status and wage shortfall lawfully without exposing colleagues or breaching privacy.',
  },
  {
    id: 'safe-public-notices',
    safeToCollect: 'Photos/notes of statutory workplace notice boards (minimum wage display, contractor license, safety exits) or your own written hazard reports to supervisors.',
    avoidCollecting: 'Proprietary trade secrets, client/patient databases, confidential financial ledgers, or entering restricted server/vault rooms.',
    reason: 'Taking proprietary business secrets or unauthorized data can expose workers to criminal/civil counter-claims unrelated to labour rights.',
  },
  {
    id: 'safe-personal-devices',
    safeToCollect: 'Personal handwritten/typed hazard diary created off-duty on your personal phone, referencing official portal receipt numbers.',
    avoidCollecting: 'Forwarding internal company attachments to personal email from a monitored corporate inbox or drafting complaints on a company laptop.',
    reason: 'Corporate DLP, email audit logs, and office Wi-Fi proxies routinely flag external forwarding and web submissions.',
  },
]);

export const TRACKER_PORTALS = Object.freeze([
  { id: 'samadhan', label: 'SAMADHAN Portal (samadhan.labour.gov.in)' },
  { id: 'state_labour', label: 'State Labour Department / DISH Portal' },
  { id: 'dgms', label: 'DGMS (Mines Safety — dgms.gov.in)' },
  { id: 'dgfasli', label: 'DGFASLI / Dock Safety (dgfasli.gov.in)' },
  { id: 'epfigms', label: 'EPFiGMS (epfigms.gov.in)' },
  { id: 'esic', label: 'ESIC Grievance / Portal (esic.gov.in)' },
  { id: 'pencil', label: 'PENCIL Child Labour Portal (pencil.gov.in)' },
  { id: 'eshram', label: 'e-Shram GMS (gms.eshram.gov.in)' },
  { id: 'cpgrams', label: 'CPGRAMS (pgportal.gov.in)' },
]);

export const TRACKER_STATUS_OPTIONS = Object.freeze([
  { id: 'prepared_local', label: 'Prepared locally (not yet submitted)' },
  { id: 'submitted_portal', label: 'Submitted on official portal (awaiting assignment)' },
  { id: 'inspection_or_hearing_scheduled', label: 'Inspection / Inquiry / Conciliation scheduled' },
  { id: 'followup_sent', label: 'Follow-up check or CPGRAMS reminder sent' },
  { id: 'resolved_closed', label: 'Closed / Disputed order received' },
]);

export const CONFIDENTIALITY_MODE_OPTIONS = Object.freeze([
  {
    id: 'source_non_disclosure_requested',
    label: 'Source non-disclosure requested (OSHWC Sec. 39(3) / safety inspection — inference risk remains)',
  },
  {
    id: 'identified_claim_employer_notified',
    label: 'Identified individual claim (employer notified for wages / gratuity / dismissal)',
  },
  {
    id: 'collective_union_filing',
    label: 'Collective / Registered Trade Union filing',
  },
  {
    id: 'portal_default_unknown',
    label: 'Portal standard registration / confidentiality status unconfirmed',
  },
]);

export const ILLUSTRATIVE_DEMO_TRACKER_ENTRY = Object.freeze({
  id: 'demo-tracker-1',
  isIllustrativeDemo: true,
  referenceNumber: 'DEMO-SAM-2026-0001',
  portalId: 'samadhan',
  establishmentLabel: '[Illustrative Demo] ABC Logistics Contractor (Central Sphere Warehouse)',
  submittedDate: '2026-11-28',
  lastCheckedDate: '2026-12-10',
  confidentialityMode: 'identified_claim_employer_notified',
  status: 'submitted_portal',
  notes: '[Illustrative Demo] Synthetic sample entry showing reference-number tracking without personal phone, Aadhaar, or bank details.',
});
