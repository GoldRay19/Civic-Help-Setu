/**
 * Versioned, multi-state catalog of authoritative public sources for the
 * School Midday Meal Quality and Delivery Oversight Portal (#4289).
 *
 * Grounding & no-guess policy:
 *  - Every URL points strictly to an authoritative Government of India / State / UT
 *    domain already verified in Civic Help Setu.
 *  - `publicationDate` and `effectiveDate` are `null` wherever an exact circular
 *    or portal date was not directly confirmed (never invented).
 *  - Official requirements (`officialRequirement`), explanatory tips
 *    (`explanatoryTip`), and maintainer provenance notes (`maintainerNote`) are
 *    stored in separate fields so they are never conflated.
 *  - Partial, conflicting, missing, and unsupported-scope states are modelled explicitly.
 */

import { SCHOOL_MEAL_SCHEMA_VERSION } from '../constants/schoolMealOversight.js';

export const SCHOOL_MEAL_CATALOG_VERSION = '2026.12.2';

export const SCHOOL_MEAL_SUPPORTED_STATES = Object.freeze([
  'All-India / Central',
  'Delhi',
  'Himachal Pradesh',
  'Maharashtra',
  'Tamil Nadu',
  'Uttar Pradesh',
  'West Bengal',
]);

export const SCHOOL_MEAL_SOURCE_CATALOG = Object.freeze([
  {
    id: 'MDM-IN-PMPO-001',
    schemaVersion: SCHOOL_MEAL_SCHEMA_VERSION,
    recordVersion: 2,
    title: 'PM POSHAN Scheme Guidelines — Programme Monitoring & Quality Oversight',
    authorityLevel: 'central',
    category: 'statutory_framework',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Guidelines on PM POSHAN Scheme (Monitoring)',
      issuingAuthority: 'Department of School Education & Literacy (DoSE&L), Ministry of Education, Govt. of India',
      jurisdiction: 'All India',
      url: 'https://pmposhan.education.gov.in/Files/Guidelines/2023/Guidelines%20on%20PM%20POSHAN%20SCHEME.pdf#page=116',
      publicationDate: '2022-12-21',
      effectiveDate: '2022-12-21',
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'statutory_rules',
    supportedIssueTypes: [
      'meal_not_served',
      'partial_meal_service',
      'menu_variation_or_substitution',
      'hygiene_or_water_utensils',
      'social_audit_or_smc_record',
      'follow_up_or_unresolved_reply',
    ],
    officialRequirement:
      'PM POSHAN (formerly Mid-Day Meal Scheme) covers hot cooked meals in participating Government and Government-aided schools (Balvatika and Classes I–VIII), with monitoring by School Management Committees, Block/District officers, and State Directorates.',
    explanatoryTip:
      'Confirm the school type, scheduled serving weekday, and dated menu before treating a single session change as a service failure.',
    maintainerNote:
      'Guideline PDF URL and publication date (2022-12-21) verified from #4309 baseline. Live access caveat applies where network restrictions block PDF retrieval.',
    limitationNotice:
      'National guidelines do not set state-specific daily menus, holiday calendars, or local district contact directories.',
  },
  {
    id: 'MDM-IN-SMC-002',
    schemaVersion: SCHOOL_MEAL_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'PM POSHAN Circular — Presence of Parents & School Management Committee Tasting',
    authorityLevel: 'central',
    category: 'school_smc_monitoring',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Presence of Parents & SMC Testing of Mid-Day Meal Circular',
      issuingAuthority: 'Ministry of Education, Government of India',
      jurisdiction: 'All India',
      url: 'https://pmposhan.education.gov.in/Files/OrderCirculars/2015/Presence_of_parentsTesting_MDM.pdf',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'partial',
    freshnessTier: 'statutory_rules',
    supportedIssueTypes: [
      'meal_not_served',
      'menu_variation_or_substitution',
      'hygiene_or_water_utensils',
      'food_quality_or_spoilage',
      'social_audit_or_smc_record',
    ],
    officialRequirement:
      'Describes parent and School Management Committee participation in observing meal quality, tasting, and local oversight at school level.',
    explanatoryTip:
      'Ask the Headmaster or SMC parent representative to verify local tasting registers or substitution entries before escalating externally.',
    maintainerNote:
      'URL preserved from #4309 documentation; exact issue day in 2015 omitted as null pending direct PDF header re-verification.',
    limitationNotice:
      'Marked partial until live PDF availability and exact circular date are re-confirmed.',
  },
  {
    id: 'MDM-IN-DSEL-003',
    schemaVersion: SCHOOL_MEAL_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Department of School Education & Literacy — RTE Act Section 21 SMC Framework',
    authorityLevel: 'central',
    category: 'school_smc_monitoring',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Department of School Education & Literacy (RTE / SMC Framework)',
      issuingAuthority: 'Ministry of Education, Government of India',
      jurisdiction: 'All India',
      url: 'https://dsel.education.gov.in/',
      publicationDate: '2009-08-27',
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'statutory_rules',
    supportedIssueTypes: [
      'meal_not_served',
      'partial_meal_service',
      'social_audit_or_smc_record',
      'follow_up_or_unresolved_reply',
    ],
    officialRequirement:
      'Section 21 of the RTE Act, 2009 establishes parent-majority School Management Committees (SMCs) in government and aided schools to monitor school functioning and local mid-day meal implementation.',
    explanatoryTip:
      'Raise recurring availability or hygiene observations as agenda items for the SMC without sharing individual child identities.',
    maintainerNote:
      'Publication date reflects RTE Act assent date verified in #3338; portal root used as authoritative DoSE&L reference.',
    limitationNotice:
      'State RTE rules specify local SMC meeting frequency and quorum.',
  },
  {
    id: 'MDM-IN-FSSAI-004',
    schemaVersion: SCHOOL_MEAL_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'FSSAI Eat Right School & Safe Food for Children in School Regulations, 2020',
    authorityLevel: 'central',
    category: 'food_safety_hygiene',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Eat Right School & Safe Food and Balanced Diets for Children in School Regulations, 2020',
      issuingAuthority: 'Food Safety and Standards Authority of India (FSSAI), MoHFW, Govt. of India',
      jurisdiction: 'All India',
      url: 'https://eatrightindia.gov.in/eatrightschool',
      publicationDate: '2020-09-04',
      effectiveDate: '2020-09-04',
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'statutory_rules',
    supportedIssueTypes: [
      'hygiene_or_water_utensils',
      'food_quality_or_spoilage',
    ],
    officialRequirement:
      'Sets food safety, kitchen hygiene, and wholesome food standards on school campuses across government and private schools.',
    explanatoryTip:
      'A citizen observation about uncovered food, soap availability, or utensil residue is a local check request, not an FSSAI inspection finding.',
    maintainerNote:
      'Verified against #3338 official regulatory references.',
    limitationNotice:
      'Does not establish local meal delivery schedules or school-level substitution approvals.',
  },
  {
    id: 'MDM-IN-FOSCOS-005',
    schemaVersion: SCHOOL_MEAL_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'FSSAI Food Safety Connect / FoSCoS — Food Hygiene & Contamination Channel',
    authorityLevel: 'central',
    category: 'food_safety_hygiene',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'FSSAI Food Safety Connect / FoSCoS Portal',
      issuingAuthority: 'Food Safety and Standards Authority of India (FSSAI)',
      jurisdiction: 'All India',
      url: 'https://foscos.fssai.gov.in/',
      publicationDate: '2020-06-01',
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'portal_helpline',
    supportedIssueTypes: [
      'hygiene_or_water_utensils',
      'food_quality_or_spoilage',
    ],
    officialRequirement:
      'Official consumer food-safety complaint channel (with national helpline 1800-11-2100) for spoiled, adulterated, or unsafe food handling in kitchens or centralized suppliers.',
    explanatoryTip:
      'If any child shows acute illness symptoms after eating a meal, seek emergency medical care (112 / 108) immediately before completing portals.',
    maintainerNote:
      'Verified in #3338. Portal helpline tier uses a strict 30-day review window.',
    limitationNotice:
      'For routine missed-meal schedules or menu disputes without contamination, contact School/BEO/DEO and State Education channels first.',
  },
  {
    id: 'MDM-IN-CPGR-006',
    schemaVersion: SCHOOL_MEAL_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'CPGRAMS — Centralised Public Grievance Redress and Monitoring System',
    authorityLevel: 'central',
    category: 'public_grievance_portal',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'CPGRAMS Public Grievance Portal',
      issuingAuthority: 'Department of Administrative Reforms & Public Grievances (DARPG), Govt. of India',
      jurisdiction: 'All India',
      url: 'https://pgportal.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'portal_helpline',
    supportedIssueTypes: [
      'meal_not_served',
      'partial_meal_service',
      'follow_up_or_unresolved_reply',
    ],
    officialRequirement:
      'Central public grievance portal for unresolved administrative complaints when school, block, district, and state responses remain pending.',
    explanatoryTip:
      'Reference only prior dated acknowledgements and never paste child identities or personal health data into public grievance text.',
    maintainerNote:
      'Core central escalation reference; excludes RTI applications and sub-judice matters.',
    limitationNotice:
      'Civic Help Setu does not submit grievances to CPGRAMS or track live CPGRAMS docket outcomes.',
  },
  {
    id: 'MDM-IN-RTI-007',
    schemaVersion: SCHOOL_MEAL_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Central RTI Online — Policy & Central Ministry Records Boundary',
    authorityLevel: 'central',
    category: 'rti_records',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'RTI Online Portal (Central Ministries)',
      issuingAuthority: 'Department of Personnel & Training (DoPT), Govt. of India',
      jurisdiction: 'All India (Central Public Authorities only)',
      url: 'https://rtionline.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'portal_helpline',
    supportedIssueTypes: ['social_audit_or_smc_record'],
    officialRequirement:
      'Central RTI Online routes requests to Central Ministries (such as Ministry of Education). Individual school meal registers, stock logs, and block inspection notes are held by State/District Public Information Officers under State RTI procedures.',
    explanatoryTip:
      'Do not file a Central RTI seeking a specific village or ward school register; confirm the Block/District Education PIO under your State RTI portal.',
    maintainerNote:
      'Included specifically to prevent misrouting school/district register requests to the Central RTI portal.',
    limitationNotice:
      'Application fees and state RTI portals vary by State/UT and are not computed automatically.',
  },
  {
    id: 'MDM-IN-NCPCR-008',
    schemaVersion: SCHOOL_MEAL_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'NCPCR e-Baal Nidan — Child Rights & Serious Safety Escalation Boundary',
    authorityLevel: 'central',
    category: 'child_rights_boundary',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'NCPCR e-Baal Nidan Portal',
      issuingAuthority: 'National Commission for Protection of Child Rights (NCPCR), Govt. of India',
      jurisdiction: 'All India',
      url: 'https://ebaalnidan.nic.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'unsupported',
    freshnessTier: 'statutory_rules',
    supportedIssueTypes: ['follow_up_or_unresolved_reply', 'food_quality_or_spoilage'],
    officialRequirement:
      'Handles serious child-rights violations, discrimination, or systemic refusal of entitlements; not intended for routine daily menu variations.',
    explanatoryTip:
      'Raise daily meal availability or menu checks first with the School, SMC, BEO/DEO, or State education portal.',
    maintainerNote:
      'Marked unsupported for routine meal-delivery checks so users do not bypass school/district channels unnecessarily.',
    limitationNotice:
      'Scope boundary notice only; does not determine statutory violations.',
  },
  {
    id: 'MDM-IN-INST-009',
    schemaVersion: SCHOOL_MEAL_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'School Level Duty — Dated Notice-Board Menu, Calendar & SMC Register Check',
    authorityLevel: 'institutional',
    category: 'school_menu_notice_duty',
    jurisdiction: {
      scope: 'institutional',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'PM POSHAN Portal — School & SMC Oversight Guidance',
      issuingAuthority: 'Ministry of Education (Institutional Notice Framework)',
      jurisdiction: 'Participating Government & Aided Schools',
      url: 'https://pmposhan.education.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'partial',
    freshnessTier: 'menu_schedule_notice',
    supportedIssueTypes: [
      'meal_not_served',
      'partial_meal_service',
      'menu_variation_or_substitution',
      'hygiene_or_water_utensils',
      'social_audit_or_smc_record',
    ],
    officialRequirement:
      'Schools covered by PM POSHAN display weekly menus and maintain meal-serving and tasting logs for SMC and parental verification.',
    explanatoryTip:
      'Confirm whether the date was a scheduled serving day and ask the Headmaster or SMC if a local substitution applied before raising an external complaint.',
    maintainerNote:
      'Marked partial because individual school notice boards, calendars, and SMC contacts vary by school and are not stored centrally.',
    limitationNotice:
      'Private unaided schools are generally outside PM POSHAN unless covered by a specific state order.',
  },
  {
    id: 'MDM-IN-MUN-010',
    schemaVersion: SCHOOL_MEAL_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Gram Panchayat / Municipal Ward Duty — Water, Sanitation & Kitchen Premises',
    authorityLevel: 'municipal',
    category: 'municipal_panchayat_oversight',
    jurisdiction: {
      scope: 'municipal',
      state: 'All-India / Central',
      district: null,
      municipality: 'Gram Panchayat / Urban Ward (local roster not bundled)',
    },
    source: {
      title: 'PM POSHAN Guidelines — Local Body & Community Convergence',
      issuingAuthority: 'Gram Panchayat / Urban Local Body (referenced in PM POSHAN Framework)',
      jurisdiction: 'Local / Municipal / Panchayat Level (varies by State)',
      url: 'https://pmposhan.education.gov.in/Files/Guidelines/2023/Guidelines%20on%20PM%20POSHAN%20SCHEME.pdf#page=116',
      publicationDate: '2022-12-21',
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'missing',
    freshnessTier: 'menu_schedule_notice',
    supportedIssueTypes: ['hygiene_or_water_utensils', 'social_audit_or_smc_record'],
    officialRequirement:
      'Local bodies (Gram Panchayats / Urban Local Bodies) support safe drinking water, kitchen-cum-store sanitation, and local convergence for government schools.',
    explanatoryTip:
      'For shared water-supply or sanitation gaps affecting the school kitchen, notify the Headmaster and confirm your Gram Panchayat or Municipal Ward office locally.',
    maintainerNote:
      'Explicitly marked missing because Civic Help Setu does not bundle ward-level or Gram Panchayat officer contact rosters.',
    limitationNotice:
      'Local municipal/panchayat contact details are missing in this catalog and must not be guessed.',
  },
  {
    id: 'MDM-IN-DIST-011',
    schemaVersion: SCHOOL_MEAL_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Block & District Education / Food Safety Office (BEO / DEO / FSO) Escalation',
    authorityLevel: 'district',
    category: 'district_block_redressal',
    jurisdiction: {
      scope: 'district',
      state: 'All-India / Central',
      district: 'District / Block Office (verify via State directory)',
      municipality: null,
    },
    source: {
      title: 'PM POSHAN District & Block Monitoring Structure',
      issuingAuthority: 'Block Education Officer / District Education Officer / District PM POSHAN Nodal Cell',
      jurisdiction: 'Block / District Level across States & UTs',
      url: 'https://dsel.education.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'missing',
    freshnessTier: 'state_grievance_portal',
    supportedIssueTypes: [
      'meal_not_served',
      'partial_meal_service',
      'menu_variation_or_substitution',
      'hygiene_or_water_utensils',
      'food_quality_or_spoilage',
      'social_audit_or_smc_record',
      'follow_up_or_unresolved_reply',
    ],
    officialRequirement:
      'Unresolved school-level meal interruptions, repeated menu deviations, or record inspection requests escalate to the Block Education Officer (BEO) and District Education Officer (DEO) / District PM POSHAN Nodal Officer; suspected food contamination also involves the District Food Safety Officer.',
    explanatoryTip:
      'Carry your dated summary and any school acknowledgement receipt when approaching the BEO or DEO; never invent block phone numbers.',
    maintainerNote:
      'Explicitly marked missing because district/block contact directories are published separately by each State Education Department.',
    limitationNotice:
      'District/block officer names, emails, and phone numbers are missing here; verify them on your State portal.',
  },
  {
    id: 'MDM-HP-PORTAL-001',
    schemaVersion: SCHOOL_MEAL_SCHEMA_VERSION,
    recordVersion: 2,
    title: 'Himachal Pradesh — PM POSHAN Grievance Registration Portal',
    authorityLevel: 'state',
    category: 'state_grievance_portal',
    jurisdiction: {
      scope: 'state',
      state: 'Himachal Pradesh',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Himachal Pradesh PM POSHAN Grievance Form',
      issuingAuthority: 'Department of School Education, Government of Himachal Pradesh',
      jurisdiction: 'Himachal Pradesh',
      url: 'https://mdmhp.nic.in/Grievance/Register',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'partial',
    freshnessTier: 'state_grievance_portal',
    supportedIssueTypes: [
      'meal_not_served',
      'partial_meal_service',
      'menu_variation_or_substitution',
      'hygiene_or_water_utensils',
      'food_quality_or_spoilage',
    ],
    officialRequirement:
      'Official indexed Himachal Pradesh school meal grievance registration destination for meals served under PM POSHAN.',
    explanatoryTip:
      'Keep any verification or reference details strictly on the official Himachal Pradesh site; never share personal details in Civic Help Setu.',
    maintainerNote:
      'Preserved from #4309; marked partial because indexed listing was verified while live HTTPS portal access remained unconfirmed during audit.',
    limitationNotice:
      'Live portal availability could not be confirmed from automated checks; confirm before relying on submission.',
  },
  {
    id: 'MDM-HP-TRACK-002',
    schemaVersion: SCHOOL_MEAL_SCHEMA_VERSION,
    recordVersion: 2,
    title: 'Himachal Pradesh — PM POSHAN Grievance Status & SMS Updates',
    authorityLevel: 'state',
    category: 'state_grievance_portal',
    jurisdiction: {
      scope: 'state',
      state: 'Himachal Pradesh',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Himachal Pradesh PM POSHAN Grievance Tracker',
      issuingAuthority: 'Department of School Education, Government of Himachal Pradesh',
      jurisdiction: 'Himachal Pradesh',
      url: 'https://mdmhp.nic.in/Grievanc/Index/TR',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'partial',
    freshnessTier: 'state_grievance_portal',
    supportedIssueTypes: ['follow_up_or_unresolved_reply'],
    officialRequirement:
      'Provides grievance status tracking and describes SMS notification when departmental action is taken in Himachal Pradesh.',
    explanatoryTip:
      'Check status of an existing Himachal Pradesh meal grievance before raising a duplicate complaint.',
    maintainerNote:
      'Exact path preserved from #4309; live access unconfirmed caveat remains active.',
    limitationNotice:
      'Live access unconfirmed; retain reference receipts privately offline.',
  },
  {
    id: 'MDM-HP-HELP-003',
    schemaVersion: SCHOOL_MEAL_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Himachal Pradesh CM Helpline (1100) — State Escalation Channel',
    authorityLevel: 'state',
    category: 'helpline_directory',
    jurisdiction: {
      scope: 'state',
      state: 'Himachal Pradesh',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Himachal Pradesh CM Helpline (1100)',
      issuingAuthority: 'Department of Digital Technologies & Governance, Govt. of Himachal Pradesh',
      jurisdiction: 'Himachal Pradesh',
      url: 'https://dit.hp.gov.in/cm-helpline/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'portal_helpline',
    supportedIssueTypes: ['follow_up_or_unresolved_reply', 'meal_not_served'],
    officialRequirement:
      'Statewide citizen grievance helpline (1100) available across Himachal Pradesh departments if school-level or MDM portal responses remain pending.',
    explanatoryTip:
      'Confirm departmental selection for School Education before submitting an administrative escalation.',
    maintainerNote:
      'Verified from repository Himachal Pradesh portal registry.',
    limitationNotice:
      'General state helpline; does not replace school-level menu/calendar checks.',
  },
  {
    id: 'MDM-UP-EDU-001',
    schemaVersion: SCHOOL_MEAL_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Uttar Pradesh — Department of Basic Education Portal',
    authorityLevel: 'state',
    category: 'state_grievance_portal',
    jurisdiction: {
      scope: 'state',
      state: 'Uttar Pradesh',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Department of Basic Education, Uttar Pradesh',
      issuingAuthority: 'Department of Basic Education, Government of Uttar Pradesh',
      jurisdiction: 'Uttar Pradesh',
      url: 'https://basiceducation.up.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'state_grievance_portal',
    supportedIssueTypes: [
      'meal_not_served',
      'partial_meal_service',
      'menu_variation_or_substitution',
      'social_audit_or_smc_record',
    ],
    officialRequirement:
      'Official Uttar Pradesh Basic Education portal publishing state school circulars and district Basic Shiksha Adhikari (BSA) / BEO governance links.',
    explanatoryTip:
      'Route school-level midday meal enquiries through Headmaster/SMC and Khand Shiksha Adhikari (BEO) to the District BSA.',
    maintainerNote:
      'Verified from #3338 state portal inventory.',
    limitationNotice:
      'General departmental portal; check district circulars for local school menus.',
  },
  {
    id: 'MDM-UP-JANSUN-002',
    schemaVersion: SCHOOL_MEAL_SCHEMA_VERSION,
    recordVersion: 2,
    title: 'Uttar Pradesh — Jansunwai Samadhan Public Grievance Portal',
    authorityLevel: 'state',
    category: 'state_grievance_portal',
    jurisdiction: {
      scope: 'state',
      state: 'Uttar Pradesh',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Jansunwai Samadhan Portal, Uttar Pradesh',
      issuingAuthority: 'Government of Uttar Pradesh',
      jurisdiction: 'Uttar Pradesh',
      url: 'https://jansunwai.up.nic.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'state_grievance_portal',
    supportedIssueTypes: [
      'meal_not_served',
      'partial_meal_service',
      'menu_variation_or_substitution',
      'hygiene_or_water_utensils',
      'follow_up_or_unresolved_reply',
    ],
    officialRequirement:
      'Integrated state grievance portal accepting complaints, status checks, reminders, and feedback across UP state departments including Basic Education.',
    explanatoryTip:
      'Because Jansunwai covers all UP departments, confirm Basic Education department and district carefully before filing externally.',
    maintainerNote:
      'Preserved from #4309 UP baseline.',
    limitationNotice:
      'General state portal; no automatic school-specific intake is assumed.',
  },
  {
    id: 'MDM-DL-EDU-001',
    schemaVersion: SCHOOL_MEAL_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Delhi — Directorate of Education (GNCTD) Portal & MDM Circulars',
    authorityLevel: 'state',
    category: 'state_grievance_portal',
    jurisdiction: {
      scope: 'state',
      state: 'Delhi',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Directorate of Education, Government of NCT of Delhi',
      issuingAuthority: 'Directorate of Education, Government of NCT of Delhi',
      jurisdiction: 'NCT of Delhi',
      url: 'https://www.edudel.nic.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'state_grievance_portal',
    supportedIssueTypes: [
      'meal_not_served',
      'menu_variation_or_substitution',
      'hygiene_or_water_utensils',
      'social_audit_or_smc_record',
    ],
    officialRequirement:
      'Publishes Delhi Directorate of Education circulars, school calendars, and zonal Deputy Director of Education (DDE) instructions for PM POSHAN.',
    explanatoryTip:
      'Many Delhi schools use centralized kitchens; check the Head of School notice board and zonal DDE circular before concluding a substitution is unauthorized.',
    maintainerNote:
      'Verified from #3338 Delhi state guidance.',
    limitationNotice:
      'MCD primary schools are administered separately by the Municipal Corporation of Delhi; verify school management type first.',
  },
  {
    id: 'MDM-DL-PGMS-002',
    schemaVersion: SCHOOL_MEAL_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Delhi — Public Grievance Monitoring System (PGMS)',
    authorityLevel: 'state',
    category: 'state_grievance_portal',
    jurisdiction: {
      scope: 'state',
      state: 'Delhi',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Delhi Public Grievance Monitoring System (PGMS)',
      issuingAuthority: 'Government of NCT of Delhi',
      jurisdiction: 'NCT of Delhi',
      url: 'https://pgms.delhi.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'state_grievance_portal',
    supportedIssueTypes: [
      'meal_not_served',
      'partial_meal_service',
      'hygiene_or_water_utensils',
      'follow_up_or_unresolved_reply',
    ],
    officialRequirement:
      'Centralised Delhi GNCTD grievance submission and status monitoring system covering Education and MCD-linked public grievances.',
    explanatoryTip:
      'Select the correct department (Directorate of Education or MCD) and keep your reference number privately.',
    maintainerNote:
      'Verified in repository Delhi portal registry.',
    limitationNotice:
      'General NCT grievance portal; response timelines depend on departmental disposal.',
  },
  {
    id: 'MDM-MH-EDU-001',
    schemaVersion: SCHOOL_MEAL_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Maharashtra — School Education & Sports Department (PM POSHAN)',
    authorityLevel: 'state',
    category: 'state_grievance_portal',
    jurisdiction: {
      scope: 'state',
      state: 'Maharashtra',
      district: null,
      municipality: null,
    },
    source: {
      title: 'School Education and Sports Department, Maharashtra',
      issuingAuthority: 'School Education & Sports Department, Government of Maharashtra',
      jurisdiction: 'Maharashtra',
      url: 'https://education.maharashtra.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'state_grievance_portal',
    supportedIssueTypes: [
      'meal_not_served',
      'menu_variation_or_substitution',
      'social_audit_or_smc_record',
    ],
    officialRequirement:
      'Publishes Maharashtra PM POSHAN / Shaley Poshan Aahar notices, state circulars, and district Zilla Parishad / Municipal education links.',
    explanatoryTip:
      'Coordinate school concerns with Headmaster/SMC and Kendra Pramukh / Block Education Officer before escalating to Zilla Parishad Education Officer.',
    maintainerNote:
      'Verified from #3338 Maharashtra state guidance.',
    limitationNotice:
      'Circulars are issued periodically; confirm the current academic-year menu order.',
  },
  {
    id: 'MDM-MH-AAPLE-002',
    schemaVersion: SCHOOL_MEAL_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Maharashtra — Aaple Sarkar Grievance Redressal Portal',
    authorityLevel: 'state',
    category: 'state_grievance_portal',
    jurisdiction: {
      scope: 'state',
      state: 'Maharashtra',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Aaple Sarkar Grievance Portal, Maharashtra',
      issuingAuthority: 'Government of Maharashtra',
      jurisdiction: 'Maharashtra',
      url: 'https://aaplesarkar.mahaonline.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'state_grievance_portal',
    supportedIssueTypes: [
      'meal_not_served',
      'partial_meal_service',
      'hygiene_or_water_utensils',
      'follow_up_or_unresolved_reply',
    ],
    officialRequirement:
      'Official Maharashtra state grievance redressal portal for escalating unresolved school education and district administration concerns.',
    explanatoryTip:
      'Verify district and School Education department selection on Aaple Sarkar before lodging a grievance externally.',
    maintainerNote:
      'Verified in repository Maharashtra state portals.',
    limitationNotice:
      'Multi-department state portal; not specific to meal delivery alone.',
  },
  {
    id: 'MDM-TN-EDU-001',
    schemaVersion: SCHOOL_MEAL_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Tamil Nadu — School Education Department Portal (EMIS / School Notices)',
    authorityLevel: 'state',
    category: 'state_grievance_portal',
    jurisdiction: {
      scope: 'state',
      state: 'Tamil Nadu',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Tamil Nadu School Education Department Portal',
      issuingAuthority: 'School Education Department, Government of Tamil Nadu',
      jurisdiction: 'Tamil Nadu',
      url: 'https://tnschools.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'partial',
    freshnessTier: 'state_grievance_portal',
    supportedIssueTypes: [
      'meal_not_served',
      'menu_variation_or_substitution',
      'social_audit_or_smc_record',
    ],
    officialRequirement:
      'Official School Education Department portal; Tamil Nadu also operates state-specific Nutritious Meal Programme / Breakfast Scheme schedules alongside PM POSHAN.',
    explanatoryTip:
      'Confirm whether the meal item belongs to the PM POSHAN noon meal or a separate Tamil Nadu state breakfast/nutrition circular.',
    maintainerNote:
      'Marked partial because repository notes (`issue2484TamilNaduBicycleData.js`) flagged periodic unavailability of tnschools.gov.in pages.',
    limitationNotice:
      'Social Welfare & Women Empowerment Department handles aspects of Tamil Nadu Nutritious Meal Centres; confirm local block office.',
  },
  {
    id: 'MDM-TN-CMCELL-002',
    schemaVersion: SCHOOL_MEAL_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Tamil Nadu — Chief Minister’s Special Cell Grievance Portal',
    authorityLevel: 'state',
    category: 'state_grievance_portal',
    jurisdiction: {
      scope: 'state',
      state: 'Tamil Nadu',
      district: null,
      municipality: null,
    },
    source: {
      title: 'CM Special Cell Grievance Portal, Tamil Nadu',
      issuingAuthority: 'Government of Tamil Nadu',
      jurisdiction: 'Tamil Nadu',
      url: 'https://cmcell.tn.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'state_grievance_portal',
    supportedIssueTypes: [
      'meal_not_served',
      'partial_meal_service',
      'hygiene_or_water_utensils',
      'follow_up_or_unresolved_reply',
    ],
    officialRequirement:
      'Statewide Tamil Nadu public petition and follow-up grievance portal routing complaints to District Collectors and Education/Social Welfare offices.',
    explanatoryTip:
      'Use only after recording school/block facts and keep petition numbers private.',
    maintainerNote:
      'Verified in repository Tamil Nadu portal registry.',
    limitationNotice:
      'General petition portal; requires selecting the relevant district and department.',
  },
  {
    id: 'MDM-WB-GOV-001',
    schemaVersion: SCHOOL_MEAL_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'West Bengal — State Government Portal & Education Directory Boundary',
    authorityLevel: 'state',
    category: 'state_grievance_portal',
    jurisdiction: {
      scope: 'state',
      state: 'West Bengal',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Government of West Bengal Official Portal',
      issuingAuthority: 'Government of West Bengal',
      jurisdiction: 'West Bengal',
      url: 'https://wb.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'partial',
    freshnessTier: 'state_grievance_portal',
    supportedIssueTypes: [
      'meal_not_served',
      'partial_meal_service',
      'follow_up_or_unresolved_reply',
    ],
    officialRequirement:
      'Provides the state-level entry point to West Bengal School Education Department and district administration directories.',
    explanatoryTip:
      'Confirm the Sub-Inspector of Schools (SI) / Block Development Officer (BDO) / District Magistrate PM POSHAN cell via West Bengal directories.',
    maintainerNote:
      'Marked partial because a dedicated West Bengal online midday-meal grievance intake URL has not been independently verified.',
    limitationNotice:
      'Do not assume an online school-specific grievance intake form exists on wb.gov.in.',
  },
]);
