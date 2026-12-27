/**
 * @file catalog.js
 * @description Verified statutory information, support channels, relief categories with
 * PWDVA 2005 / Rules 2006 / BNS / BNSS citations, verified district directory portals,
 * emergency helplines, and local-only safety planning checklist items for Issue #3302:
 * Domestic-Violence Protection Officer and Protection-Order Route Navigator.
 *
 * Non-fabrication & survivor-safety guardrails:
 * - Never creates shared or public incident records.
 * - Never sends automatic notifications, calls, or network requests.
 * - Never fabricates unverified local office phone numbers or exposes confidential
 *   shelter street addresses.
 * - Keeps verified official directories strictly separate from [Illustrative Demo] entries.
 */

export const CATALOG_REFERENCE_DATE = '2026-12-27';

export const FRESHNESS_THRESHOLDS = Object.freeze({
  agingDays: 90,
  staleDays: 180,
});

export const SAFE_QUICK_EXIT_URL = 'https://www.google.com/';

export const NOT_PUBLISHED_LABEL =
  'Local office number varies by block/sub-division — confirm live on official State WCD / Mission Shakti portal or call 181';

export const CONFIDENTIAL_SHELTER_LABEL =
  'Confidential shelter location (not listed publicly for resident safety) — coordinated discreetly via 181, One Stop Centre, or Protection Officer';

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  '112.gov.in',
  'wcd.gov.in',
  'www.wcd.gov.in',
  'wcd.nic.in',
  'missionshakti.wcd.gov.in',
  'ncw.gov.in',
  'www.ncw.gov.in',
  'ncwapps.nic.in',
  'nalsa.gov.in',
  'scourtapp.nic.in',
  'sclsc.gov.in',
  'tele-law.in',
  'www.tele-law.in',
  'ecourts.gov.in',
  'services.ecourts.gov.in',
  'districts.ecourts.gov.in',
  'indiacode.nic.in',
  'www.indiacode.nic.in',
  'socialjustice.gov.in',
  'cybercrime.gov.in',
  'wcd.delhi.gov.in',
  'delhi.gov.in',
  'womenchild.maharashtra.gov.in',
  'maharashtra.gov.in',
  'www.maharashtra.gov.in',
  'wcd.kerala.gov.in',
  'dwcd.kar.nic.in',
  'karnataka.gov.in',
  'tn.gov.in',
  'www.tn.gov.in',
]);

export const PROVENANCE_TYPES = Object.freeze({
  OFFICIAL_DIRECTORY: 'official_directory',
  ILLUSTRATIVE_DEMO: 'illustrative_demo',
});

export const SAFETY_PRIVACY_GUARDRAIL = Object.freeze({
  heading: 'SAFE, NON-PUBLIC ROUTE NAVIGATOR · NO SHARED RECORDS OR AUTO-NOTIFICATIONS',
  summary:
    'This tool provides private, educational route navigation under Indian domestic-violence law. Nothing you select or type here is sent to any server, saved to any public or shared incident log, or used to alert police, family members, or authorities without your explicit action.',
  points: [
    'This page does NOT file an official Domestic Incident Report (DIR / Form I) or Magistrate Application (Form II) and does NOT predict court orders or monetary relief.',
    'Quick Exit clears active local checklist notes from this browser and replaces the current tab with a neutral site, but it cannot erase your browser history—use Private / Incognito mode on shared devices.',
    'Local-only checklist saving to browser storage is OFF by default and only turns on if you explicitly choose to save on a trusted private device.',
  ],
});

export const EMERGENCY_HELPLINES = Object.freeze([
  {
    id: 'erss-112',
    number: '112',
    label: 'Emergency Response (Police / Medical / Rescue)',
    availability: '24x7 Toll-Free',
    telHref: 'tel:112',
    portalUrl: 'https://112.gov.in/',
    portalLabel: 'ERSS 112 Portal',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'whl-181',
    number: '181',
    label: 'Women Helpline / One Stop Centre (Sakhi) Routing',
    availability: '24x7 Toll-Free',
    telHref: 'tel:181',
    portalUrl: 'https://missionshakti.wcd.gov.in/',
    portalLabel: 'Mission Shakti Portal',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'ncw-14490',
    number: '14490',
    label: 'National Commission for Women (NCW) Distress Helpline',
    availability: '24x7 Toll-Free',
    telHref: 'tel:14490',
    portalUrl: 'https://ncwapps.nic.in/',
    portalLabel: 'NCW Complaint & Support Portal',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'ncw-7827170170',
    number: '7827170170',
    label: 'NCW 24x7 Women Helpline (Direct Number)',
    availability: '24x7',
    telHref: 'tel:7827170170',
    portalUrl: 'https://www.ncw.gov.in/',
    portalLabel: 'NCW Official Portal',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'nalsa-15100',
    number: '15100',
    label: 'NALSA Free Legal Aid Helpline (DLSA Duty Counsel)',
    availability: 'Free Legal Services',
    telHref: 'tel:15100',
    portalUrl: 'https://nalsa.gov.in/',
    portalLabel: 'NALSA Legal Aid Portal',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'childline-1098',
    number: '1098',
    label: 'Childline Emergency Care & Protection',
    availability: '24x7 Toll-Free',
    telHref: 'tel:1098',
    portalUrl: 'https://wcd.gov.in/',
    portalLabel: 'MWCD Portal',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'elderline-14567',
    number: '14567',
    label: 'Elderline (Senior Citizen Abuse & Assistance)',
    availability: 'Toll-Free',
    telHref: 'tel:14567',
    portalUrl: 'https://socialjustice.gov.in/',
    portalLabel: 'Social Justice Portal',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'cyber-1930',
    number: '1930',
    label: 'Cyber Crime Helpline (Digital Stalking / Financial Fraud)',
    availability: '24x7 Toll-Free',
    telHref: 'tel:1930',
    portalUrl: 'https://cybercrime.gov.in/',
    portalLabel: 'National Cyber Crime Portal',
    lastVerifiedDate: '2026-12-20',
  },
]);

export const SITUATION_OPTIONS = Object.freeze([
  {
    id: 'immediate_danger',
    label: 'Immediate physical danger, assault, or active threat at home',
  },
  {
    id: 'lockout_or_eviction',
    label: 'Threatened with forced eviction, lockout, or denied access to shared household',
  },
  {
    id: 'shelter_or_medical_need',
    label: 'Need safe temporary shelter, injury care, or confidential medical documentation',
  },
  {
    id: 'protection_and_court_orders',
    label: 'Seeking court Protection, Residence, Monetary, or Custody orders (PWDVA Sec. 12)',
  },
  {
    id: 'economic_abuse_documents',
    label: 'Financial control, withheld stridhan/bank access, or confiscated identity documents',
  },
  {
    id: 'child_safety_custody',
    label: 'Urgent child safety concern or temporary child custody / safe-visitation route',
  },
  {
    id: 'order_breach',
    label: 'Existing Protection or Residence Order is being violated / breached',
  },
]);

export const PERSON_ROLE_OPTIONS = Object.freeze([
  {
    id: 'wife_spouse',
    label: 'Wife / Married Woman in Domestic Relationship',
  },
  {
    id: 'live_in_partner',
    label: 'Woman in Relationship in the Nature of Marriage (Live-In Partner)',
  },
  {
    id: 'mother_daughter_relative',
    label: 'Mother, Sister, Daughter, or Female Relative in Shared Household',
  },
  {
    id: 'trusted_supporter',
    label: 'Trusted Friend / Relative / Neighbour Gathering Information Safely',
  },
]);

export const ENTRY_CHANNEL_OPTIONS = Object.freeze([
  {
    id: 'unsure_safest',
    label: 'Unsure — Show Recommended Safest First Steps',
  },
  {
    id: 'one_stop_centre',
    label: 'One Stop Centre (Sakhi) / 181 Women Helpline',
  },
  {
    id: 'protection_officer',
    label: 'District Protection Officer (PWDVA Sec. 8–9)',
  },
  {
    id: 'service_provider',
    label: 'Registered Service Provider / NGO (PWDVA Sec. 10)',
  },
  {
    id: 'magistrate_dlsa',
    label: 'Direct Court Route (JMFC / Family Court Sec. 12) + DLSA Free Legal Aid',
  },
  {
    id: 'medical_hospital',
    label: 'Hospital / Medical Facility First (PWDVA Sec. 7)',
  },
  {
    id: 'police_112',
    label: 'Police / ERSS 112 (Emergency Rescue, Zero-FIR, or Sec. 31 Breach)',
  },
]);

export const DEVICE_SAFETY_OPTIONS = Object.freeze([
  {
    id: 'private_device',
    label: 'Private trusted device (not shared or monitored)',
  },
  {
    id: 'shared_or_monitored',
    label: 'Shared, family, or potentially monitored device',
  },
]);

export const SUPPORT_ROLE_CHANNELS = Object.freeze([
  {
    id: 'protection_officer',
    title: 'District Protection Officer (PO)',
    citation: 'PWDVA, 2005 Sections 8 & 9 · PWDV Rules, 2006 Rules 5, 8, 9 & 10',
    plainSummary:
      'Government-appointed district officer (often under the State WCD / Social Welfare Department) who bridges the aggrieved woman and the Magistrate Court without charging any fee.',
    whatTheyDo: [
      'Prepares a Domestic Incident Report (DIR) in Form I (Rule 5) upon complaint and forwards copies to the Magistrate, police station, and service providers.',
      'Assists in drafting and filing an Application to the Magistrate in Form II (Section 12 / Rule 6) and interim relief affidavit in Form III (Rule 7).',
      'Coordinates free legal aid through DLSA (Section 9(1)(d)), medical examination/care (Section 7), safe shelter admission (Section 6), and safety plans (Rule 8).',
      'Assists police and courts in executing Protection, Residence, Custody, and Monetary orders.',
    ],
    confidentialityAndLimits:
      'A DIR is a statutory court/enforcement record, NOT a public post. You may also approach a Magistrate directly under Section 12 even if a Protection Officer has not yet recorded a DIR.',
    sourceUrl: 'https://www.indiacode.nic.in/',
    sourceLabel: 'India Code — PWDVA 2005 (Secs. 8–9)',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'one_stop_centre',
    title: 'Sakhi One Stop Centre (OSC) & 181 Women Helpline',
    citation: 'Mission Shakti (Sambal Vertical), Ministry of Women & Child Development',
    plainSummary:
      'District-level integrated support centre providing emergency shelter, medical aid, police facilitation, psycho-social counselling, and legal aid coordination under one roof.',
    whatTheyDo: [
      'Connects via 24x7 toll-free Women Helpline 181 for immediate guidance or crisis response.',
      'Provides temporary emergency shelter (typically up to 5 days) before linking to longer-term Shakti Sadan / Swadhar shelter if needed.',
      'Facilitates hospital medical examination, police help desk coordination, Protection Officer contact, and DLSA legal counselling.',
    ],
    confidentialityAndLimits:
      'Support is free and confidential. Confirm the active district OSC contact via 181 or the Mission Shakti portal; OSCs do not issue binding court orders themselves (only a Magistrate / Court issues orders).',
    sourceUrl: 'https://missionshakti.wcd.gov.in/',
    sourceLabel: 'Mission Shakti — One Stop Centre Portal',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'service_provider',
    title: 'Registered Service Provider (Notified NGO / Voluntary Body)',
    citation: 'PWDVA, 2005 Section 10 · PWDV Rules, 2006 Rule 11',
    plainSummary:
      'State-registered voluntary associations or societies authorized under the Act to support survivors confidentially with legal, medical, shelter, and counselling assistance.',
    whatTheyDo: [
      'Authorized under Section 10(2) to record a Domestic Incident Report (Form I) if the woman consents and forward it to the Magistrate and Protection Officer.',
      'Can arrange medical examination (forwarding report to PO/police) and ensure admission to a notified shelter home.',
      'Protected under Section 10(3) against civil or criminal liability for actions taken in good faith while exercising duties under the Act.',
    ],
    confidentialityAndLimits:
      'Check state WCD lists to verify registration under Section 10(1). Registered Service Providers assist only with the aggrieved woman’s consent.',
    sourceUrl: 'https://wcd.gov.in/',
    sourceLabel: 'Ministry of Women & Child Development',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'shelter_home',
    title: 'Notified Shelter Home / Shakti Sadan',
    citation: 'PWDVA, 2005 Section 6 · Mission Shakti (Shakti Sadan Guidelines)',
    plainSummary:
      'Safe temporary or transitional accommodation for women (and accompanying young children, per facility rules) facing domestic violence or lockout.',
    whatTheyDo: [
      'Section 6 imposes a statutory duty on the person in charge of a notified shelter home to provide shelter when requested by the aggrieved person, a Protection Officer, or a Service Provider.',
      'Shakti Sadan homes (merging former Swadhar Greh & Ujjawala schemes) provide lodging, food, clothing, primary healthcare, counselling, and rehabilitation support.',
    ],
    confidentialityAndLimits:
      'Exact street addresses of confidential women’s shelters are intentionally kept non-public to protect residents. Coordinate safe intake through 181, a One Stop Centre, a Protection Officer, or a Registered Service Provider.',
    sourceUrl: 'https://missionshakti.wcd.gov.in/',
    sourceLabel: 'Mission Shakti — Shakti Sadan & Shelter Framework',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'medical_facility',
    title: 'Hospital & Medical Facility (Free Emergency Care & Medico-Legal Aid)',
    citation: 'PWDVA, 2005 Section 7 · BNSS 2023 Emergency Treatment Provisions',
    plainSummary:
      'Public and notified medical facilities have a statutory duty to provide medical aid without delay when requested by an aggrieved person, Protection Officer, or Service Provider.',
    whatTheyDo: [
      'Treats physical injuries, shock, or trauma immediately without waiting for a police FIR or court order.',
      'Prepares a Medico-Legal Certificate (MLC) / injury record if requested or clinically indicated and can share copies safely with the patient, PO, or court.',
    ],
    confidentialityAndLimits:
      'For urgent life-threatening injuries, call 112 or go to the nearest emergency hospital immediately. Ask the hospital One Stop Centre / social worker desk for a copy of treatment records.',
    sourceUrl: 'https://www.indiacode.nic.in/',
    sourceLabel: 'India Code — PWDVA 2005 (Sec. 7)',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'magistrate_legal_aid',
    title: 'Magistrate / Family Court & DLSA Free Legal Aid',
    citation:
      'PWDVA, 2005 Sections 12, 26 & 27 · Legal Services Authorities Act, 1987 Section 12(c)',
    plainSummary:
      'Judicial Magistrate of the First Class (JMFC) / Metropolitan Magistrate hears standalone PWDVA applications; women are statutorily entitled to free legal-aid counsel regardless of income.',
    whatTheyDo: [
      'Section 27 allows filing where the aggrieved woman permanently or temporarily resides or works, where the respondent resides/works, or where the abuse occurred (making relocation to a safe parental/shelter address legally valid).',
      'Section 26 allows seeking PWDVA Sections 18–22 reliefs inside any pending Family Court, Civil Court, or criminal case.',
      'Under Section 12(c) of the Legal Services Authorities Act, 1987, every woman is eligible for free legal aid through the District Legal Services Authority (DLSA) or NALSA helpline 15100 without an income ceiling.',
    ],
    confidentialityAndLimits:
      'Ask the court or DLSA counsel about in-camera proceedings (PWDVA Section 16 allows closed-door hearings if either party requests or the Magistrate deems fit) and keeping safe shelter addresses non-public.',
    sourceUrl: 'https://nalsa.gov.in/',
    sourceLabel: 'NALSA — Free Legal Aid & LSAMS',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'police_emergency',
    title: 'Police / ERSS 112 & Women Help Desk',
    citation: 'PWDVA, 2005 Sections 5, 31 & 32 · BNS 2023 Sections 85–86 · BNSS 2023',
    plainSummary:
      'Handles immediate physical rescue, Zero-FIR registration for criminal cruelty/assault, and arrest/prosecution when a court Protection Order is breached.',
    whatTheyDo: [
      'PWDVA Section 5 obliges police officers receiving a domestic violence complaint to inform the woman of her rights to seek PWDVA relief, free legal aid, Protection Officer, and Service Provider assistance.',
      'Under PWDVA Sections 31 & 32, breaching a Protection Order (or interim protection order) is a cognizable and non-bailable criminal offence.',
      'For criminal cruelty/harassment by husband or relatives (BNS Sections 85–86, replacing IPC 498A) or assault/intimidation, police can register an FIR (including Zero-FIR at any station).',
    ],
    confidentialityAndLimits:
      'You do NOT need a police FIR before seeking civil protection, residence, or monetary orders under PWDVA Section 12, nor before approaching a Protection Officer or One Stop Centre.',
    sourceUrl: 'https://112.gov.in/',
    sourceLabel: 'Emergency Response Support System (112)',
    lastVerifiedDate: '2026-12-20',
  },
]);

export const RELIEF_CATEGORIES = Object.freeze([
  {
    id: 'protection_order',
    title: 'Protection Order (Stop Abuse & Contact)',
    citation: 'PWDVA, 2005 Section 18 (and Section 23 for Interim/Ex Parte)',
    plainLanguageSummary:
      'A Magistrate court order prohibiting the respondent from committing, aiding, or abetting domestic violence, entering your workplace or school, contacting you without permission, or alienating joint assets/stridhan.',
    examplesCovered: [
      'Directs the respondent to stop physical, verbal, emotional, sexual, or economic violence immediately.',
      'Bars entering your place of employment, children’s school, or any place you regularly visit.',
      'Prohibits personal, telephonic, electronic, or written contact (Section 18(d)).',
      'Freezes alienation of joint bank accounts, lockers, or stridhan without court permission (Section 18(e)).',
      'Protects dependants or relatives who help you from retaliatory violence (Section 18(f)).',
    ],
    whoPassesOrProvides: 'Judicial Magistrate First Class (JMFC) / Metropolitan Magistrate (or Family/Civil Court under Sec. 26).',
    filingAndProofNote:
      'Requested via Form II (Section 12) and supported by Form III affidavit for urgent interim relief (Section 23). Any breach of a Section 18 order is a criminal offence under Section 31.',
    urgentAndConfidentialityNote:
      'If immediate threat exists, ask DLSA counsel or Protection Officer for an urgent ex parte interim order under Section 23 before respondent service.',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'residence_order',
    title: 'Residence Order & Right to Reside in Shared Household',
    citation: 'PWDVA, 2005 Section 17 & Section 19',
    plainLanguageSummary:
      'Protects a woman’s right to live in the shared household (even if she does not own or rent it in her name) and stops forced eviction or lockout.',
    examplesCovered: [
      'Restrains the respondent from dispossessing or throwing you out of the shared household (Section 19(1)(a)).',
      'Directs the respondent to remove himself from the shared household if safety requires (Section 19(1)(b)), or bars entering the portion you occupy (Section 19(1)(c)).',
      'Stops the respondent from selling, transferring, or surrendering tenancy/ownership of the shared house without court leave (Section 19(1)(d)–(e)).',
      'Directs securing equivalent alternate accommodation or paying rent for alternate housing (Section 19(1)(f)).',
      'Directs police assistance (Section 19(5)) and return of stridhan/clothes/documents (Section 19(8)).',
    ],
    whoPassesOrProvides: 'JMFC / Metropolitan Magistrate (or Family/Civil Court under Sec. 26).',
    filingAndProofNote:
      'Confirmed by Supreme Court (Satish Chander Ahuja v. Sneha Ahuja) that "shared household" covers premises where the woman lived in a domestic relationship, regardless of whether the husband/in-laws hold legal title.',
    urgentAndConfidentialityNote:
      'Never confront a hostile person alone to re-enter a locked house; request police assistance under Section 19(5) or temporary shelter first.',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'monetary_relief',
    title: 'Monetary Relief & Maintenance Expenses',
    citation: 'PWDVA, 2005 Section 20 · Overlapping Disclosure under Rajnesh v. Neha / BNSS Sec. 144',
    plainLanguageSummary:
      'Financial orders directing the respondent to reimburse expenses and losses caused by domestic violence and pay ongoing maintenance for you and your children.',
    examplesCovered: [
      'Loss of earnings caused by abuse or disruption (Section 20(1)(a)).',
      'Medical treatment expenses for injuries or trauma (Section 20(1)(b)).',
      'Loss due to destruction, damage, or removal of property/belongings (Section 20(1)(c)).',
      'Maintenance for the aggrieved woman and children—either in addition to or alongside a BNSS Section 144 (former CrPC 125) order (Section 20(1)(d)).',
    ],
    whoPassesOrProvides: 'JMFC / Metropolitan Magistrate (or Family/Civil Court under Sec. 26).',
    filingAndProofNote:
      'Must be adequate, fair, reasonable, and consistent with the standard of living (Section 20(2)). Courts normally require an Affidavit of Assets and Liabilities and disclosure of any other maintenance case (Rajnesh v. Neha). Amounts are never predicted by Civic Help Setu.',
    urgentAndConfidentialityNote:
      'Temporary monetary relief can be sought immediately under Section 23 while the main petition is pending.',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'custody_order',
    title: 'Temporary Custody & Safe Visitation Orders',
    citation: 'PWDVA, 2005 Section 21',
    plainLanguageSummary:
      'Allows the Magistrate at any stage to grant temporary custody of children to the aggrieved woman (or applicant) and regulate or block unsafe visitation.',
    examplesCovered: [
      'Prevents an abuser from withholding young children as leverage to force a woman back into danger.',
      'Allows the Magistrate to specify safe supervised visitation hours or refuse visits altogether if harmful to the child’s safety/welfare (proviso to Section 21).',
    ],
    whoPassesOrProvides: 'JMFC / Metropolitan Magistrate (temporary custody during PWDVA proceedings; permanent custody/guardianship remains with Family/District Court).',
    filingAndProofNote:
      'Can be requested alongside Protection and Residence reliefs in Form II and urgently via Section 23.',
    urgentAndConfidentialityNote:
      'If a child is in physical danger or abducted, contact 112 and Childline 1098 immediately.',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'compensation_order',
    title: 'Compensation & Damages Order',
    citation: 'PWDVA, 2005 Section 22',
    plainLanguageSummary:
      'Orders the respondent to pay monetary compensation and damages for physical injuries, mental torture, and emotional distress resulting from domestic violence.',
    examplesCovered: [
      'Separate from monthly maintenance under Section 20—addresses injury, mental trauma, and emotional distress.',
    ],
    whoPassesOrProvides: 'JMFC / Metropolitan Magistrate (or Civil/Family Court under Sec. 26).',
    filingAndProofNote:
      'Supporting medical/MLC records, counselling notes, and chronology timelines help counsel present Section 22 claims—ask DLSA counsel what records to preserve offline.',
    urgentAndConfidentialityNote:
      'Amounts vary strictly by case facts and judicial discretion; this tool does not estimate compensation figures.',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'interim_ex_parte',
    title: 'Urgent Interim & Ex Parte Orders',
    citation: 'PWDVA, 2005 Section 23 · PWDV Rules, 2006 Rule 7 (Form III Affidavit)',
    plainLanguageSummary:
      'Fast temporary court protection granted while the full case proceeds—including ex parte orders passed before the respondent appears if an affidavit shows imminent harm.',
    examplesCovered: [
      'Immediate interim restraint on violence, eviction, or asset disposal (Sections 18, 19, 20, 21, or 22).',
      'Granted on sworn affidavit in Form III when prima facie domestic violence has occurred or is likely.',
    ],
    whoPassesOrProvides: 'JMFC / Metropolitan Magistrate.',
    filingAndProofNote:
      'Section 12(4) directs fixing the first date of hearing ordinarily within 3 days of receiving the application, and Section 12(5) aims for disposal within 60 days—ask local DLSA counsel about actual listing timelines in your court.',
    urgentAndConfidentialityNote:
      'During the wait for a hearing date, rely on 181 / One Stop Centre / Protection Officer / 112 for physical safety.',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'shelter_medical_aid',
    title: 'Non-Court Immediate Shelter, Medical Aid & Free Legal Aid',
    citation:
      'PWDVA, 2005 Sections 6, 7 & 9(1)(d) · Legal Services Authorities Act, 1987 Section 12(c)',
    plainLanguageSummary:
      'Immediate statutory entitlements to safe shelter, emergency hospital care, and a free government-panel advocate—available without waiting for a court order or filing a police FIR.',
    examplesCovered: [
      'Shelter home admission upon request by you, a Protection Officer, or a Service Provider (Section 6).',
      'Free/prompt medical aid and injury documentation at medical facilities (Section 7).',
      'Free legal representation by a DLSA panel lawyer for every woman regardless of income (LSA Act Sec. 12(c)).',
    ],
    whoPassesOrProvides: 'Notified Shelter Homes / Shakti Sadan, One Stop Centres, Medical Facilities, Protection Officers, DLSA.',
    filingAndProofNote:
      'You do NOT need ID documents in hand to seek emergency rescue (112), helpline support (181), emergency medical aid, or shelter.',
    urgentAndConfidentialityNote:
      'Shelter addresses remain strictly confidential; confirm safe pickup/referral via 181 or the local One Stop Centre.',
    sourceUrl: 'https://nalsa.gov.in/',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'breach_appeal_criminal',
    title: 'Protection Order Breach Enforcement, Appeal & Parallel Criminal Law',
    citation:
      'PWDVA, 2005 Sections 29, 31 & 32 · BNS, 2023 Sections 85 & 86 (former IPC 498A)',
    plainLanguageSummary:
      'Makes violating a court Protection Order a punishable criminal offence, allows 30-day appeal to the Sessions Court, and clarifies parallel criminal cruelty/assault options.',
    examplesCovered: [
      'Breach of Protection Order or Interim Protection Order is cognizable and non-bailable under Sections 31–32 (up to 1 year imprisonment and/or ₹20,000 fine).',
      'Appeal against a Magistrate order lies to the Court of Session within 30 days of communication (Section 29).',
      'Criminal cruelty by husband or relatives (BNS Sections 85–86, replacing IPC Sec. 498A), physical assault, or criminal intimidation may be reported separately via police/112 if desired.',
    ],
    whoPassesOrProvides: 'Police & Magistrate Court (for Section 31 breach / BNS offences); Court of Session (for Section 29 appeals).',
    filingAndProofNote:
      'Keep a certified or attested copy of any interim/final Protection Order safely (and share its date/number with local police if a breach occurs).',
    urgentAndConfidentialityNote:
      'If a respondent violates a Protection Order right now, call 112 immediately and inform your Protection Officer and advocate.',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerifiedDate: '2026-12-20',
  },
]);

export const DISTRICT_CONTACT_DIRECTORY = Object.freeze([
  {
    id: 'dir-national-mission-shakti-osc',
    state: 'All States & UTs (National)',
    district: 'Nationwide One Stop Centre (Sakhi) Locator',
    supportType: 'one_stop_centre',
    officeTitle: 'Mission Shakti — Sakhi One Stop Centre & Women Helpline Hub',
    verifiedPhone: '181',
    officeAddressNote:
      'District One Stop Centres operate near District Hospitals / Collectorates; confirm exact district centre via 181 or the official Mission Shakti directory.',
    operatingHours: '24x7 Helpline (181) · District OSC emergency intake 24x7',
    portalUrl: 'https://missionshakti.wcd.gov.in/',
    portalLabel: 'Mission Shakti Official Portal',
    provenance: PROVENANCE_TYPES.OFFICIAL_DIRECTORY,
    isIllustrativeDemo: false,
    lastVerifiedDate: '2026-12-20',
    verificationNote: 'Central Ministry of Women & Child Development portal.',
  },
  {
    id: 'dir-national-nalsa-dlsa',
    state: 'All States & UTs (National)',
    district: 'District Legal Services Authority (DLSA) Free Legal Aid',
    supportType: 'magistrate_legal_aid',
    officeTitle: 'NALSA Helpline & LSAMS Online Legal Aid Application Portal',
    verifiedPhone: '15100',
    officeAddressNote:
      'Every District Court complex hosts a DLSA Front Office; confirm local complex via NALSA or eCourts.',
    operatingHours: 'Helpline 15100 · Court Front Offices during court working days',
    portalUrl: 'https://nalsa.gov.in/',
    portalLabel: 'NALSA Official Portal',
    provenance: PROVENANCE_TYPES.OFFICIAL_DIRECTORY,
    isIllustrativeDemo: false,
    lastVerifiedDate: '2026-12-20',
    verificationNote: 'Every woman is eligible under LSA Act Sec. 12(c) without income limit.',
  },
  {
    id: 'dir-national-ecourts-districts',
    state: 'All States & UTs (National)',
    district: 'District & Magistrate Court Directory (JMFC / Family Courts)',
    supportType: 'magistrate_legal_aid',
    officeTitle: 'eCourts District Court Websites & Case Status Portal',
    verifiedPhone: null,
    officeAddressNote: NOT_PUBLISHED_LABEL,
    operatingHours: 'Portal 24x7 · Physical court hours vary by High Court calendar',
    portalUrl: 'https://districts.ecourts.gov.in/',
    portalLabel: 'eCourts District Courts Directory',
    provenance: PROVENANCE_TYPES.OFFICIAL_DIRECTORY,
    isIllustrativeDemo: false,
    lastVerifiedDate: '2026-12-20',
    verificationNote: 'Verify local JMFC / Metropolitan Magistrate / Family Court bench.',
  },
  {
    id: 'dir-national-ncw-support',
    state: 'All States & UTs (National)',
    district: 'National Commission for Women (24x7 Distress & Complaint Cell)',
    supportType: 'service_provider',
    officeTitle: 'NCW 24x7 Women Distress Helpline & Online Complaint Registration',
    verifiedPhone: '14490 / 7827170170',
    officeAddressNote:
      'Central escalation & referral desk; local physical intervention routes through State Police (112) and district One Stop Centres (181).',
    operatingHours: '24x7 Helpline',
    portalUrl: 'https://ncwapps.nic.in/',
    portalLabel: 'NCW Official Complaint Portal',
    provenance: PROVENANCE_TYPES.OFFICIAL_DIRECTORY,
    isIllustrativeDemo: false,
    lastVerifiedDate: '2026-12-20',
    verificationNote: 'Verified national statutory commission portal.',
  },
  {
    id: 'dir-dl-wcd-po',
    state: 'Delhi (NCT)',
    district: 'Delhi Districts (Central, South, North, West, East, etc.)',
    supportType: 'protection_officer',
    officeTitle: 'Department of Women & Child Development, GNCTD — Protection Officer Roster',
    verifiedPhone: '181',
    officeAddressNote: NOT_PUBLISHED_LABEL,
    operatingHours: 'Helpline 181 (24x7) · District WCD Offices Mon–Fri/working days',
    portalUrl: 'https://wcd.delhi.gov.in/',
    portalLabel: 'WCD Delhi Official Portal',
    provenance: PROVENANCE_TYPES.OFFICIAL_DIRECTORY,
    isIllustrativeDemo: false,
    lastVerifiedDate: '2026-12-18',
    verificationNote: 'Check "List of Protection Officers" on WCD Delhi portal for current district officer.',
  },
  {
    id: 'dir-mh-wcd-po',
    state: 'Maharashtra',
    district: 'Mumbai, Pune, Thane, Palghar & All Maharashtra Districts',
    supportType: 'protection_officer',
    officeTitle: 'Women & Child Development Department, Maharashtra — District WCD & OSC Directory',
    verifiedPhone: '181',
    officeAddressNote: NOT_PUBLISHED_LABEL,
    operatingHours: 'Helpline 181 (24x7) · District WCD Office hours per State schedule',
    portalUrl: 'https://womenchild.maharashtra.gov.in/',
    portalLabel: 'WCD Maharashtra Official Portal',
    provenance: PROVENANCE_TYPES.OFFICIAL_DIRECTORY,
    isIllustrativeDemo: false,
    lastVerifiedDate: '2026-12-18',
    verificationNote: 'Includes District Women & Child Development Officers and OSC nodal contacts.',
  },
  {
    id: 'dir-ka-dwcd-po',
    state: 'Karnataka',
    district: 'Bengaluru Urban, Bengaluru Rural, Mysuru & Karnataka Districts',
    supportType: 'protection_officer',
    officeTitle: 'Department of Women & Child Development, Karnataka — Protection Officers & Santwana',
    verifiedPhone: '181',
    officeAddressNote: NOT_PUBLISHED_LABEL,
    operatingHours: 'Helpline 181 (24x7) · State WCD office working hours',
    portalUrl: 'https://dwcd.kar.nic.in/',
    portalLabel: 'DWCD Karnataka Official Portal',
    provenance: PROVENANCE_TYPES.OFFICIAL_DIRECTORY,
    isIllustrativeDemo: false,
    lastVerifiedDate: '2026-12-18',
    verificationNote: 'Official Karnataka DWCD directory for Protection Officers and shelter/counselling centres.',
  },
  {
    id: 'dir-kl-wcd-po',
    state: 'Kerala',
    district: 'Thiruvananthapuram, Ernakulam, Kozhikode & All Kerala Districts',
    supportType: 'protection_officer',
    officeTitle: 'Department of Women & Child Development, Kerala — District Women Protection Officers',
    verifiedPhone: '181',
    officeAddressNote: NOT_PUBLISHED_LABEL,
    operatingHours: 'Mithra 181 Helpline (24x7) · District WPO offices on working days',
    portalUrl: 'https://wcd.kerala.gov.in/',
    portalLabel: 'WCD Kerala Official Portal',
    provenance: PROVENANCE_TYPES.OFFICIAL_DIRECTORY,
    isIllustrativeDemo: false,
    lastVerifiedDate: '2026-12-18',
    verificationNote: 'Publishes district-wise Women Protection Officer (WPO) & Sakhi OSC details.',
  },
  {
    id: 'dir-tn-sw-po',
    state: 'Tamil Nadu',
    district: 'Chennai, Chengalpattu, Madurai, Coimbatore & Tamil Nadu Districts',
    supportType: 'protection_officer',
    officeTitle: 'Social Welfare & Women Empowerment Department, Tamil Nadu',
    verifiedPhone: '181',
    officeAddressNote: NOT_PUBLISHED_LABEL,
    operatingHours: 'Helpline 181 (24x7) · District Social Welfare Office hours',
    portalUrl: 'https://www.tn.gov.in/',
    portalLabel: 'Tamil Nadu Government Portal',
    provenance: PROVENANCE_TYPES.OFFICIAL_DIRECTORY,
    isIllustrativeDemo: false,
    lastVerifiedDate: '2026-12-18',
    verificationNote: 'Verify District Social Welfare Officer / Protection Officer listing on official district portal.',
  },
  {
    id: 'dir-national-shelter-confidential',
    state: 'All States & UTs (National)',
    district: 'Shakti Sadan & Notified Shelter Homes (PWDVA Sec. 6)',
    supportType: 'shelter_home',
    officeTitle: 'Confidential Shelter Referral Pathway (181 / OSC / Protection Officer)',
    verifiedPhone: '181 / 112',
    officeAddressNote: CONFIDENTIAL_SHELTER_LABEL,
    operatingHours: 'Emergency intake 24x7 via 181 / One Stop Centre / Police 112',
    portalUrl: 'https://missionshakti.wcd.gov.in/',
    portalLabel: 'Mission Shakti Guidelines & OSC Locator',
    provenance: PROVENANCE_TYPES.OFFICIAL_DIRECTORY,
    isIllustrativeDemo: false,
    lastVerifiedDate: '2026-12-20',
    verificationNote: 'Addresses withheld deliberately to safeguard residents.',
  },
  {
    id: 'dir-national-medical-sec7',
    state: 'All States & UTs (National)',
    district: 'District Hospitals & Emergency Medical Aid (PWDVA Sec. 7)',
    supportType: 'medical_facility',
    officeTitle: 'Public Hospital Casualty & One Stop Centre Medical Desk',
    verifiedPhone: '112 / 181',
    officeAddressNote:
      'Approach nearest Government District Hospital / CHC emergency desk or dial 112 for ambulance/police escort.',
    operatingHours: 'Emergency Casualty 24x7',
    portalUrl: 'https://112.gov.in/',
    portalLabel: 'ERSS 112 Emergency Portal',
    provenance: PROVENANCE_TYPES.OFFICIAL_DIRECTORY,
    isIllustrativeDemo: false,
    lastVerifiedDate: '2026-12-20',
    verificationNote: 'Section 7 mandates prompt medical aid upon request by aggrieved person, PO, or Service Provider.',
  },
  {
    id: 'demo-district-po-example',
    state: 'Illustrative Demo State',
    district: 'Sample District (Illustrative Verification Example)',
    supportType: 'protection_officer',
    officeTitle: '[Illustrative Demo] Sample District Protection Officer & Sakhi OSC Workflow',
    verifiedPhone: null,
    officeAddressNote:
      '[Illustrative Demo] Example only — never rely on sample placeholders. Confirm real district Protection Officer room/phone on your State WCD portal or 181.',
    operatingHours: '[Illustrative Demo] Example: Mon–Sat working hours; 181 & OSC 24x7',
    portalUrl: '',
    portalLabel: 'Sample entry — no live filing URL',
    provenance: PROVENANCE_TYPES.ILLUSTRATIVE_DEMO,
    isIllustrativeDemo: true,
    lastVerifiedDate: '2026-12-20',
    verificationNote: 'Training example showing how district contact verification works without exposing private data.',
  },
]);

export const SAFETY_PLANNING_CHECKLIST = Object.freeze([
  {
    id: 'sp-incognito-device',
    stage: '1. Device & Browser Privacy',
    title: 'Use a safe phone or Private / Incognito browser mode when possible',
    detail:
      'If someone checks your phone or router history, use a trusted friend’s phone, public library/OSC device, or private browsing. Quick Exit cannot erase browser history on a normal window.',
  },
  {
    id: 'sp-quick-exit-rehearse',
    stage: '1. Device & Browser Privacy',
    title: 'Know how Quick Exit works and keep local saving OFF on shared devices',
    detail:
      'Verify where the Quick Exit button is at the top of this page. Keep "Save locally on this device" unchecked on shared devices and wipe drafts before stepping away.',
  },
  {
    id: 'sp-location-passcode',
    stage: '1. Device & Browser Privacy',
    title: 'Review phone passcode, cloud backups, and shared location settings safely',
    detail:
      'Only change passwords or turn off shared location if doing so will not trigger immediate retaliation—or ask an OSC/cyber helpline (1930) adviser how to secure accounts safely.',
  },
  {
    id: 'sp-memorize-helplines',
    stage: '2. Emergency Numbers & Escape Plan',
    title: 'Memorize or safely disguise 112 (Emergency), 181 (Women Helpline), and 15100 (Legal Aid)',
    detail:
      'Save trusted numbers under neutral contact labels if your phone is monitored, and keep coins/spare phone credit or a neighbour’s contact in mind.',
  },
  {
    id: 'sp-trusted-codeword',
    stage: '2. Emergency Numbers & Escape Plan',
    title: 'Agree on a neutral safe word or signal with a trusted neighbour, friend, or relative',
    detail:
      'Pre-decide a short harmless message that tells your trusted person to call 112 or meet you at an agreed safe spot without alerting the abuser.',
  },
  {
    id: 'sp-exit-rooms',
    stage: '2. Emergency Numbers & Escape Plan',
    title: 'Identify safest exit doors, ground-floor routes, and rooms without weapons',
    detail:
      'If an argument escalates, move toward an outer door or room with a lock/window away from kitchens or sharp tools; prioritise getting out safely over taking belongings.',
  },
  {
    id: 'sp-docs-offline-note',
    stage: '3. Essential Documents & Financial Access (Offline)',
    title: 'Note safely offline where key IDs, marriage/birth proofs, and medical records are kept',
    detail:
      'Remember: you do NOT need documents in hand to seek emergency rescue (112), shelter (181/OSC), or medical aid (Sec. 7). If documents are locked away, tell the Protection Officer or DLSA lawyer.',
  },
  {
    id: 'sp-emergency-gobag',
    stage: '3. Essential Documents & Financial Access (Offline)',
    title: 'If safe to prepare quietly, keep spare keys, daily medicines, and basic cash with a trusted person',
    detail:
      'Avoid hiding anything inside the home where discovery could increase risk; leave spare photocopies or emergency items with a trusted friend or relative if possible.',
  },
  {
    id: 'sp-stridhan-account-note',
    stage: '3. Essential Documents & Financial Access (Offline)',
    title: 'Keep a neutral private list (offline) of bank accounts, stridhan, or withheld assets',
    detail:
      'Do NOT paste Aadhaar, PAN, bank account numbers, or PINs into public tools. A brief offline summary helps DLSA counsel seek Section 18(e) asset-protection or Section 19(8) return orders.',
  },
  {
    id: 'sp-medical-mlc',
    stage: '4. Medical, Children & Court-Order Safety',
    title: 'Seek medical care promptly and request copies of injury / MLC records (PWDVA Sec. 7)',
    detail:
      'Even if you are not ready for a police case or court petition, hospital treatment notes create reliable confidential documentation if you decide to seek protection orders later.',
  },
  {
    id: 'sp-child-school-pickup',
    stage: '4. Medical, Children & Court-Order Safety',
    title: 'Review children’s school/daycare pickup safety and emergency contact list',
    detail:
      'Inform school authorities in writing if an existing Protection or Custody Order (Sec. 18 / Sec. 21) restricts pickup or contact, and keep copies safe.',
  },
  {
    id: 'sp-order-copy-breach',
    stage: '4. Medical, Children & Court-Order Safety',
    title: 'Keep an attested copy of any Protection / Residence Order accessible for Sec. 31 enforcement',
    detail:
      'Keep one copy on you (or photo on a safe private device) and one with a trusted contact so local police/112 and the Protection Officer can act immediately if a breach occurs.',
  },
]);

export const PREPARATION_DOCUMENTS_TO_ASK = Object.freeze([
  {
    category: 'Emergency Protection, Shelter & Medical Aid (Sections 6, 7, 181, 112)',
    items: [
      'NO document is mandatory to call 112/181, enter a One Stop Centre or shelter home, or obtain emergency medical care.',
      'If available safely: any personal ID copy, ongoing medicines/prescriptions, and children’s urgent medical needs.',
    ],
  },
  {
    category: 'Relationship, Residence & Shared Household (Sections 2(f), 2(s), 17, 19)',
    items: [
      'Marriage certificate, wedding invitation/photographs, or evidence of living together in a shared household (for live-in / joint-family relationships).',
      'Any proof showing shared residence (ration card, utility bill, lease/address proof, school fee receipts) — or tell PO/DLSA if documents are withheld.',
    ],
  },
  {
    category: 'Incident Chronology, Medical & Support Records (Rules 5–7)',
    items: [
      'Brief offline timeline of dates/events (kept private; never upload raw intimate or sensitive records online).',
      'Hospital discharge summaries, prescriptions, or Medico-Legal Certificates (MLCs); any prior helpline/OSC reference or police DD/NCR/FIR number if already reported.',
    ],
  },
  {
    category: 'Monetary Relief & Affidavit of Assets & Liabilities (Section 20)',
    items: [
      'Basic monthly expenses (rent, groceries, medical care, children’s school fees) and any known details of respondent’s employment/income.',
      'Disclosures of any pending Family Court / BNSS Sec. 144 / civil maintenance cases (Rajnesh v. Neha requirement).',
    ],
  },
]);
