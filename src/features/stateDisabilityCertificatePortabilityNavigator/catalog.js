/**
 * catalog.js
 *
 * Official-source catalog for the State Disability Certificate Renewal,
 * Reassessment and Inter-State Portability Navigator (#6436).
 *
 * Every source URL points to an official Indian government domain verified
 * during authoring. Time-sensitive claims carry explicit lastVerifiedAt dates
 * and freshness statuses so stale, unavailable, conflicting, or unverified
 * information is visibly flagged rather than silently presented as current.
 *
 * All sample cases use strictly synthetic, non-personal placeholders.
 */

export const SNAPSHOT_DATE = '2026-12-29';
export const STALE_AFTER_DAYS = 180;

export const NON_SUBMISSION_DISCLAIMER =
  'Guidance Only — Not an Official Portal: Civic Help Setu does not submit disability certificate or UDID applications, check live government status, diagnose conditions, verify legal/technical eligibility, or approve renewals/reassessments. Always complete applications and confirm current rules on the linked official government portals.';

export const PRIVACY_NOTICE =
  'No Sensitive Medical Records Stored: Do not enter diagnoses, ICD codes, prescriptions, scan notes, Aadhaar numbers, full UDID card numbers, phone numbers, emails, bank details, OTPs, or passwords. Use short local aliases (for example, "visit-1" or "****1234") and carry physical clinical notes directly to the notified Medical Board.';

export const SOURCE_CATALOG = [
  {
    id: 'src-swavlamban',
    title: 'Unique Disability ID (UDID) / Swavlamban Portal',
    authority: 'Department of Empowerment of Persons with Disabilities (DEPwD), MoSJE',
    department: 'DEPwD / Central UDID Cell',
    jurisdiction: 'National (All States & UTs)',
    stateCode: 'IN-NATIONAL',
    url: 'https://www.swavlambancard.gov.in/',
    sourceType: 'Official Portal',
    summary:
      'Central portal for new UDID applications, temporary certificate renewal (9-month advance window per DEPwD SOP), profile/address updates, hospital selection, and official status tracking.',
    effectiveDate: '2017-06-15',
    lastVerifiedAt: '2026-12-29',
    status: 'active',
    notes:
      'SOP PDFs for renewal, change in disability type/percentage, and permanent inter-state migration are published under Circulars / Important Documents on the portal.',
  },
  {
    id: 'src-depwd',
    title: 'Department of Empowerment of Persons with Disabilities (DEPwD)',
    authority: 'Ministry of Social Justice & Empowerment, Government of India',
    department: 'DEPwD',
    jurisdiction: 'National (All States & UTs)',
    stateCode: 'IN-NATIONAL',
    url: 'https://depwd.gov.in/',
    sourceType: 'Ministry Portal',
    summary:
      'Publishes RPwD Act 2016 rules, SOP notifications, assessment guidelines, and links to central disability empowerment portals and schemes.',
    effectiveDate: '2016-12-27',
    lastVerifiedAt: '2026-12-29',
    status: 'active',
    notes:
      'Primary policy authority for RPwD Rules 2017 and periodic updates to assessment guidelines.',
  },
  {
    id: 'src-disabilityaffairs',
    title: 'DEPwD Official Information Portal (disabilityaffairs.gov.in)',
    authority: 'Department of Empowerment of Persons with Disabilities (DEPwD)',
    department: 'DEPwD',
    jurisdiction: 'National (All States & UTs)',
    stateCode: 'IN-NATIONAL',
    url: 'https://disabilityaffairs.gov.in/',
    sourceType: 'Ministry Portal',
    summary:
      'Companion official government domain referenced in existing DEPwD notices, scheme guidelines, and downloadable policy circulars.',
    effectiveDate: '2017-04-19',
    lastVerifiedAt: '2026-12-29',
    status: 'active',
    notes: 'Cross-check newer notifications against depwd.gov.in and egazette.gov.in.',
  },
  {
    id: 'src-egazette-assessment',
    title: 'e-Gazette of India — Assessment Guidelines Notification',
    authority: 'Ministry of Social Justice & Empowerment (DEPwD)',
    department: 'Department of Publication / MoSJE',
    jurisdiction: 'National (All States & UTs)',
    stateCode: 'IN-NATIONAL',
    url: 'https://egazette.gov.in/',
    sourceType: 'Gazette Notification',
    summary:
      'Official repository for gazetted guidelines on assessing specified disabilities under the RPwD Act, 2016, including S.O. 6289(E) (published 2026-11-19) superseding S.O. 1338(E) (2024-03-14).',
    effectiveDate: '2026-11-19',
    lastVerifiedAt: '2026-12-29',
    status: 'active',
    notes:
      'Verify exact applicability of revised assessment criteria with the notified Medical Board before requesting reassessment.',
  },
  {
    id: 'src-ccpd',
    title: 'Office of the Chief Commissioner for Persons with Disabilities (CCPD)',
    authority: 'CCPD, Government of India',
    department: 'Statutory Redressal Authority',
    jurisdiction: 'National (Central bodies & RPwD oversight)',
    stateCode: 'IN-NATIONAL',
    url: 'https://ccdisabilities.nic.in/',
    sourceType: 'Statutory Authority',
    summary:
      'Statutory body overseeing safeguards under the RPwD Act, 2016. Public contact listed as 011-20892364 / 011-20892275 and ccpd@nic.in (Dwarka, New Delhi).',
    effectiveDate: '2017-04-19',
    lastVerifiedAt: '2026-12-29',
    status: 'active',
    notes:
      'Verify current office hours and filing instructions directly on the official website before submitting complaints.',
  },
  {
    id: 'src-ccpd-court',
    title: 'CCPD Online Case Management Portal',
    authority: 'Office of the Chief Commissioner for Persons with Disabilities',
    department: 'Statutory Redressal Authority',
    jurisdiction: 'National',
    stateCode: 'IN-NATIONAL',
    url: 'https://ccpdcourt.gov.in/',
    sourceType: 'Grievance / Case Portal',
    summary:
      'Official portal for registering RPwD complaints and tracking case hearing status with the Chief Commissioner.',
    effectiveDate: '2023-01-01',
    lastVerifiedAt: '2026-12-29',
    status: 'active',
    notes: 'For state-level matters, approach the respective State Commissioner for Persons with Disabilities first.',
  },
  {
    id: 'src-cpgrams',
    title: 'CPGRAMS Public Grievance Redressal Portal',
    authority: 'Department of Administrative Reforms and Public Grievances (DARPG)',
    department: 'DARPG',
    jurisdiction: 'National & Participating States/UTs',
    stateCode: 'IN-NATIONAL',
    url: 'https://pgportal.gov.in/',
    sourceType: 'Grievance Portal',
    summary:
      'Centralized online platform for lodging service-delay and administrative grievances against central ministries (including DEPwD) and linked state departments.',
    effectiveDate: '2020-01-01',
    lastVerifiedAt: '2026-12-29',
    status: 'active',
    notes: 'Do not attach unnecessary sensitive medical files when lodging administrative delay grievances.',
  },
  {
    id: 'src-myscheme',
    title: 'myScheme Official Scheme Discovery Portal',
    authority: 'Digital India Corporation / NeGD, MeitY',
    department: 'MeitY',
    jurisdiction: 'National & States/UTs',
    stateCode: 'IN-NATIONAL',
    url: 'https://www.myscheme.gov.in/',
    sourceType: 'Official Portal',
    summary:
      'Reference directory to check whether state-specific welfare schemes require local domicile or updated district mapping after inter-state relocation.',
    effectiveDate: '2022-07-04',
    lastVerifiedAt: '2026-12-29',
    status: 'active',
    notes: 'Cross-check final scheme terms with the issuing state department.',
  },
  {
    id: 'src-mh-divyang',
    title: 'Persons with Disabilities Welfare Department, Maharashtra',
    authority: 'Government of Maharashtra',
    department: 'Divyang Empowerment Department',
    jurisdiction: 'State of Maharashtra',
    stateCode: 'IN-MH',
    url: 'https://divyang.maharashtra.gov.in/',
    sourceType: 'State Department Portal',
    summary:
      'Official Maharashtra portal for disability welfare policies, district office contacts, state grievance links (including Aaple Sarkar), and UDID coordination notices.',
    effectiveDate: '2023-01-01',
    lastVerifiedAt: '2026-12-29',
    status: 'active',
    notes: 'Check District Civil Hospital / Medical Board schedules locally for reassessment slots.',
  },
  {
    id: 'src-tn-scd',
    title: 'Commissionerate for Welfare of the Differently Abled, Tamil Nadu',
    authority: 'Government of Tamil Nadu',
    department: 'Welfare of the Differently Abled',
    jurisdiction: 'State of Tamil Nadu',
    stateCode: 'IN-TN',
    url: 'https://www.scd.tn.gov.in/',
    sourceType: 'State Department Portal',
    summary:
      'Official Tamil Nadu commissionerate portal providing district welfare officer information, state ID/UDID integration guidance, and scheme updates.',
    effectiveDate: '2022-01-01',
    lastVerifiedAt: '2026-12-29',
    status: 'active',
    notes: 'Verify district camp dates and specialist board days with the District Differently Abled Welfare Officer.',
  },
  {
    id: 'src-dl-sw',
    title: 'Department of Social Welfare, Govt. of NCT of Delhi',
    authority: 'Government of NCT of Delhi',
    department: 'Department of Social Welfare',
    jurisdiction: 'NCT of Delhi',
    stateCode: 'IN-DL',
    url: 'https://socialwelfare.delhi.gov.in/',
    sourceType: 'State/UT Department Portal',
    summary:
      'Nodal UT department for disability welfare programs, notified hospital coordination, and district social welfare office contacts in Delhi.',
    effectiveDate: '2023-01-01',
    lastVerifiedAt: '2026-12-29',
    status: 'active',
    notes: 'New Delhi residents relocating from another state should verify address-proof rules for UT-specific schemes.',
  },
  {
    id: 'src-dl-scpd',
    title: 'Office of the State Commissioner for Persons with Disabilities, Delhi',
    authority: 'Govt. of NCT of Delhi',
    department: 'State Commissioner for PwD',
    jurisdiction: 'NCT of Delhi',
    stateCode: 'IN-DL',
    url: 'https://discomm.delhi.gov.in/',
    sourceType: 'Statutory Authority',
    summary:
      'Official UT statutory escalation forum for RPwD Act rights complaints, access barriers, and certification delays in Delhi.',
    effectiveDate: '2022-01-01',
    lastVerifiedAt: '2026-12-29',
    status: 'active',
    notes: 'Include application reference/acknowledgement dates rather than uploading sensitive medical files online.',
  },
  {
    id: 'src-kl-scpwd',
    title: 'State Commissionerate for Persons with Disabilities, Kerala',
    authority: 'Government of Kerala',
    department: 'State Commissionerate for PwD',
    jurisdiction: 'State of Kerala',
    stateCode: 'IN-KL',
    url: 'https://www.scpwd.kerala.gov.in/',
    sourceType: 'Statutory Authority',
    summary:
      'Official Kerala commissionerate handling RPwD grievances, state accessibility directives, and oversight of certification access.',
    effectiveDate: '2022-01-01',
    lastVerifiedAt: '2026-12-29',
    status: 'active',
    notes: 'Pair with Swavlamban portal renewal/update requests and District Medical Board schedules.',
  },
  {
    id: 'src-od-ssepd',
    title: 'Social Security & Empowerment of Persons with Disabilities (SSEPD), Odisha',
    authority: 'Government of Odisha',
    department: 'SSEPD Department',
    jurisdiction: 'State of Odisha',
    stateCode: 'IN-OD',
    url: 'https://ssepd.gov.in/',
    sourceType: 'State Department Portal',
    summary:
      'Official Odisha state portal for disability empowerment, district social security offices (DSSO), and certification camp notices.',
    effectiveDate: '2024-06-01',
    lastVerifiedAt: '2026-11-20',
    status: 'conflicting',
    notes:
      'Flagged as conflicting: check whether district camp SOP circulars align with the November 2026 gazetted assessment guidelines before relying on older PDFs.',
  },
  {
    id: 'src-ka-dwdsc',
    title: 'Dept. for Empowerment of Differently Abled & Senior Citizens, Karnataka',
    authority: 'Government of Karnataka',
    department: 'DWDSC',
    jurisdiction: 'State of Karnataka',
    stateCode: 'IN-KA',
    url: 'https://dwdsc.karnataka.gov.in/',
    sourceType: 'State Department Portal',
    summary:
      'Karnataka nodal department for differently abled welfare, district offices, and scheme guidance coordinated alongside UDID.',
    effectiveDate: '2023-04-01',
    lastVerifiedAt: '2026-04-12',
    status: 'active',
    notes:
      'Snapshot is older than 180 days; re-verify office addresses, district medical board links, and current portal URLs directly before acting.',
  },
  {
    id: 'src-up-divyangjan',
    title: 'Empowerment of Persons with Disabilities Dept., Uttar Pradesh',
    authority: 'Government of Uttar Pradesh',
    department: 'Divyangjan Sashaktikaran Vibhag',
    jurisdiction: 'State of Uttar Pradesh',
    stateCode: 'IN-UP',
    url: 'https://divyangjanup.gov.in/',
    sourceType: 'State Department Portal',
    summary:
      'Uttar Pradesh state portal for Divyangjan welfare schemes, district officers, and state pension linkages.',
    effectiveDate: '2023-01-01',
    lastVerifiedAt: '2026-08-18',
    status: 'unavailable',
    notes:
      'Temporarily flagged unavailable in snapshot: HTTPS endpoint or circular notice may be unreachable intermittently. Use Swavlamban Portal directly and verify with the District CMO / District Divyangjan Empowerment Officer.',
  },
  {
    id: 'src-local-district-unverified',
    title: 'State/District Local Camp Schedule & Specialist Board Roster',
    authority: 'Respective District Medical Authority / CMO Office',
    department: 'District Health & Social Welfare',
    jurisdiction: 'District-level (varies by district)',
    stateCode: 'IN-NATIONAL',
    url: 'https://www.swavlambancard.gov.in/',
    sourceType: 'Local Notice Placeholder',
    summary:
      'Weekly specialist board days, token limits, and mobile camp dates vary by district hospital and are not centrally pre-loaded in this snapshot.',
    effectiveDate: null,
    lastVerifiedAt: null,
    status: 'unverified',
    notes:
      'Always confirm the latest specialist roster directly at your District Hospital / CMO counter or state portal.',
  },
];

export const JURISDICTION_PROFILES = [
  {
    id: 'IN-NATIONAL',
    stateCode: 'IN-NATIONAL',
    stateName: 'All India / Other State or UT (National Baseline)',
    department: 'Department of Empowerment of Persons with Disabilities (DEPwD)',
    nodalOfficeTitle: 'District Medical Authority (CMO / Civil Surgeon) & District Social Welfare Office',
    hospitalLabel: 'Notified District Hospital / Medical Board',
    stateCommissionTitle: 'State Commissioner for Persons with Disabilities (under RPwD State Rules)',
    grievancePortalLabel: 'CPGRAMS (pgportal.gov.in) / CCPD (ccpdcourt.gov.in)',
    portabilityNote:
      'A UDID card issued through the central Swavlamban portal is valid pan-India for national recognition. After permanent relocation, update residential address proof and select a new district medical authority on Swavlamban so state-specific welfare schemes map correctly.',
    appealWindowNote:
      'Statutory review/appeal timelines are set in each State/UT’s notified RPwD Rules. Check your State Commissioner’s current rules and keep dated acknowledgement slips.',
    accessibilityNote:
      'Confirm accessible ramp/lift entry, priority seating, sign-language interpreter availability, or low-vision form assistance with the District Hospital help desk ahead of your visit.',
    districtExamples: ['Example Central District (Synthetic)', 'Example North District (Synthetic)'],
    serviceVariations: [
      'Online submission through Swavlamban is standard across states; assisted filing is commonly offered through CSC/e-Seva or District Welfare desks.',
      'Exact specialist board days (for visual, hearing, locomotor, intellectual, or multiple disabilities) vary by hospital.',
      'State-specific pensions, bus passes, or scholarships may require separate local domicile/address mapping after migration.',
    ],
    sourceIds: [
      'src-swavlamban',
      'src-depwd',
      'src-egazette-assessment',
      'src-ccpd',
      'src-ccpd-court',
      'src-cpgrams',
      'src-local-district-unverified',
    ],
  },
  {
    id: 'IN-MH',
    stateCode: 'IN-MH',
    stateName: 'Maharashtra',
    department: 'Persons with Disabilities Welfare Department (Divyang Empowerment Dept.)',
    nodalOfficeTitle: 'District Civil Surgeon / Medical Board & District Social Welfare Officer',
    hospitalLabel: 'Government District Civil Hospital / Medical College Hospital (Notified Board)',
    stateCommissionTitle: 'State Commissioner for Persons with Disabilities, Maharashtra',
    grievancePortalLabel: 'Aaple Sarkar / State Grievance links via divyang.maharashtra.gov.in',
    portabilityNote:
      'Update address proof and hospital mapping on Swavlamban after relocating into or within Maharashtra. Verify state-level Divyang welfare scheme linkages separately with the District Social Welfare Office.',
    appealWindowNote:
      'Check current Maharashtra RPwD Rules and District Civil Surgeon instructions for re-assessment review timelines.',
    accessibilityNote:
      'Ask the Civil Hospital Divyang desk in advance for wheelchair access, OPD priority tokens, or companion assistance.',
    districtExamples: ['Example Pune Division District (Synthetic)', 'Example Nagpur Division District (Synthetic)'],
    serviceVariations: [
      'District Civil Hospitals and notified Government Medical Colleges publish separate specialist board days.',
      'Assisted UDID updates can be coordinated through District Welfare or notified citizen service centres.',
    ],
    sourceIds: ['src-swavlamban', 'src-mh-divyang', 'src-egazette-assessment', 'src-cpgrams', 'src-ccpd-court'],
  },
  {
    id: 'IN-TN',
    stateCode: 'IN-TN',
    stateName: 'Tamil Nadu',
    department: 'Commissionerate for Welfare of the Differently Abled',
    nodalOfficeTitle: 'District Differently Abled Welfare Officer (DDAWO) & Notified Medical Board',
    hospitalLabel: 'Government District Headquarters Hospital / Medical College Board',
    stateCommissionTitle: 'State Commissioner for the Differently Abled, Tamil Nadu',
    grievancePortalLabel: 'Commissionerate portal (scd.tn.gov.in) & CPGRAMS',
    portabilityNote:
      'Legacy state differently-abled identity booklets should be cross-checked with your UDID profile on Swavlamban; after inter-state migration, map your new district through the DDAWO office and portal update.',
    appealWindowNote:
      'Confirm review/appellate medical board procedures under Tamil Nadu RPwD Rules through the DDAWO office.',
    accessibilityNote:
      'Request communication/sign-language support or accessible counter assistance when confirming the weekly specialist camp day.',
    districtExamples: ['Example Coastal District (Synthetic)', 'Example Delta District (Synthetic)'],
    serviceVariations: [
      'DDAWO offices coordinate weekly specialist assessment camps and state ID record linking.',
      'State welfare schemes may verify both UDID status and district-level residential records.',
    ],
    sourceIds: ['src-swavlamban', 'src-tn-scd', 'src-egazette-assessment', 'src-cpgrams', 'src-ccpd-court'],
  },
  {
    id: 'IN-DL',
    stateCode: 'IN-DL',
    stateName: 'Delhi (NCT)',
    department: 'Department of Social Welfare, Govt. of NCT of Delhi',
    nodalOfficeTitle: 'Notified Delhi Government Hospital Medical Board & District Social Welfare Office',
    hospitalLabel: 'Notified GNCTD / Central Hospital Medical Board',
    stateCommissionTitle: 'Office of the State Commissioner for Persons with Disabilities, Delhi (discomm.delhi.gov.in)',
    grievancePortalLabel: 'discomm.delhi.gov.in & CPGRAMS',
    portabilityNote:
      'Citizens relocating to Delhi can retain their existing UDID number and update residential address proof and preferred notified hospital on Swavlamban. Verify UT-specific scheme domicile criteria separately.',
    appealWindowNote:
      'Check Delhi RPwD Rules and State Commissioner guidance (discomm.delhi.gov.in) for appellate review procedures.',
    accessibilityNote:
      'Verify OPD gate number, accessible drop-off point, and lift availability before visiting large tertiary hospitals.',
    districtExamples: ['Example South Zone District (Synthetic)', 'Example East Zone District (Synthetic)'],
    serviceVariations: [
      'Assessment is divided among notified Delhi government and central hospitals by district and specialty.',
      'Separate statutory complaint portal exists for rights and accessibility grievances in Delhi.',
    ],
    sourceIds: ['src-swavlamban', 'src-dl-sw', 'src-dl-scpd', 'src-egazette-assessment', 'src-cpgrams'],
  },
  {
    id: 'IN-KL',
    stateCode: 'IN-KL',
    stateName: 'Kerala',
    department: 'Social Justice Department / State Commissionerate for Persons with Disabilities',
    nodalOfficeTitle: 'District Medical Board & District Social Justice Office',
    hospitalLabel: 'Government District Hospital / General Hospital / Medical College',
    stateCommissionTitle: 'State Commissionerate for Persons with Disabilities, Kerala (scpwd.kerala.gov.in)',
    grievancePortalLabel: 'scpwd.kerala.gov.in & CPGRAMS',
    portabilityNote:
      'Keep your UDID profile synchronized with your current Kerala residential district when accessing local schemes alongside central benefits.',
    appealWindowNote:
      'Verify Kerala RPwD Rules for Medical Board re-assessment and State Commissionerate filing instructions.',
    accessibilityNote:
      'Confirm whether the hospital uses scheduled board slots or camp outreach tokens for mobility or sensory access needs.',
    districtExamples: ['Example Malabar District (Synthetic)', 'Example Travancore District (Synthetic)'],
    serviceVariations: [
      'Board schedules vary across District Hospitals, General Hospitals, and Medical Colleges.',
      'Local welfare corporations may ask for updated UDID cards when renewing state entitlements.',
    ],
    sourceIds: ['src-swavlamban', 'src-kl-scpwd', 'src-egazette-assessment', 'src-cpgrams', 'src-ccpd-court'],
  },
  {
    id: 'IN-OD',
    stateCode: 'IN-OD',
    stateName: 'Odisha',
    department: 'Social Security & Empowerment of Persons with Disabilities (SSEPD)',
    nodalOfficeTitle: 'District Social Security Officer (DSSO) & Chief District Medical Officer (CDMO)',
    hospitalLabel: 'District Headquarters Hospital / Notified Assessment Camp',
    stateCommissionTitle: 'State Commissioner for Persons with Disabilities, Odisha',
    grievancePortalLabel: 'ssepd.gov.in (verify current circulars) & CPGRAMS',
    portabilityNote:
      'Update address and CDMO hospital selection on Swavlamban; confirm state camp circular alignment due to conflicting-source flag.',
    appealWindowNote:
      'Conflicting/evolving notice warning: confirm current appeal and reassessment circulars directly with the DSSO or CDMO office.',
    accessibilityNote:
      'Check if mobile/block-level Bhima Bhoi / district camps (where notified locally) reduce travel burden.',
    districtExamples: ['Example Central Odisha District (Synthetic)', 'Example Western Odisha District (Synthetic)'],
    serviceVariations: [
      'State source record is flagged conflicting pending cross-check with latest November 2026 assessment guidelines.',
      'Confirm live camp schedules directly with DSSO/CDMO before travelling.',
    ],
    sourceIds: ['src-swavlamban', 'src-od-ssepd', 'src-egazette-assessment', 'src-cpgrams', 'src-ccpd-court'],
  },
  {
    id: 'IN-KA',
    stateCode: 'IN-KA',
    stateName: 'Karnataka',
    department: 'Department for Empowerment of Differently Abled & Senior Citizens (DWDSC)',
    nodalOfficeTitle: 'District Disabled Welfare Officer (DDWO) & District Hospital Medical Board',
    hospitalLabel: 'Government District Hospital / Taluk Hospital (where notified)',
    stateCommissionTitle: 'State Commissioner for Persons with Disabilities, Karnataka',
    grievancePortalLabel: 'dwdsc.karnataka.gov.in (stale snapshot — verify live) & CPGRAMS',
    portabilityNote:
      'Swavlamban UDID remains nationally valid. Because the local Karnataka portal snapshot is older than 180 days, confirm current district office mapping and state scheme steps directly.',
    appealWindowNote:
      'Verify latest Karnataka RPwD Rules directly with the DDWO or State Commissioner before filing an appeal.',
    accessibilityNote:
      'Call or confirm district hospital board timings ahead of travel, especially if seeking specialist evaluation.',
    districtExamples: ['Example Bengaluru Region District (Synthetic)', 'Example Mysuru Region District (Synthetic)'],
    serviceVariations: [
      'State snapshot is flagged stale (>180 days) — double-check current state portal URLs and circulars.',
      'District Medical Board verification via Swavlamban remains the core central pathway.',
    ],
    sourceIds: ['src-swavlamban', 'src-ka-dwdsc', 'src-egazette-assessment', 'src-cpgrams', 'src-ccpd-court'],
  },
  {
    id: 'IN-UP',
    stateCode: 'IN-UP',
    stateName: 'Uttar Pradesh',
    department: 'Empowerment of Persons with Disabilities Dept. (Divyangjan Sashaktikaran Vibhag)',
    nodalOfficeTitle: 'Chief Medical Officer (CMO) Office & District Divyangjan Empowerment Officer',
    hospitalLabel: 'District Hospital / CMO Weekly Medical Board',
    stateCommissionTitle: 'State Commissioner for Persons with Disabilities, Uttar Pradesh',
    grievancePortalLabel: 'CPGRAMS (pgportal.gov.in) & divyangjanup.gov.in (when reachable)',
    portabilityNote:
      'Because the state portal snapshot is currently marked unavailable, use the central Swavlamban portal for address updates, renewal requests, and district CMO selection.',
    appealWindowNote:
      'Confirm review timelines and board re-examination dates in writing from the District CMO office.',
    accessibilityNote:
      'Confirm CMO board day, wheelchair accessibility, and shade/seating provisions during high-crowd camp days.',
    districtExamples: ['Example Awadh District (Synthetic)', 'Example Bundelkhand District (Synthetic)'],
    serviceVariations: [
      'State portal source is flagged unavailable in this snapshot; rely on Swavlamban and written District CMO notices.',
      'Do not rely on unofficial agents; official UDID renewal and update requests are free on Swavlamban.',
    ],
    sourceIds: ['src-swavlamban', 'src-up-divyangjan', 'src-egazette-assessment', 'src-cpgrams', 'src-ccpd-court'],
  },
];

export const SERVICE_TRACKS = [
  {
    id: 'temporary_renewal',
    label: 'Temporary Certificate / UDID Renewal',
    shortLabel: 'Renewal',
    summary:
      'For time-limited disability certificates nearing expiry. Per DEPwD SOP, online renewal requests can be initiated up to 9 months before expiry on Swavlamban to avoid benefit disruption.',
    whenItApplies: [
      'Your certificate or UDID card lists a "Valid Upto" expiry date (Temporary Certificate).',
      'Permanent certificates generally do not require periodic renewal unless reassessment is triggered.',
    ],
    officialSteps: [
      'Log in to the official Swavlamban (UDID) portal using your PwD credentials.',
      'Open your dashboard and select "Renew Card".',
      'Choose either the same issuing hospital or a new notified hospital (if relocated or receiving active treatment elsewhere).',
      'Upload required updates (recent photo/address proof if changed) and save the acknowledgement receipt.',
      'Attend scheduled Medical Board review if called; download the renewed digital certificate and e-UDID once approved.',
    ],
    feeNotice: 'Official online UDID renewal applications on Swavlamban are listed as free of cost. Confirm any state hospital incidental rules on official notices.',
    sourceIds: ['src-swavlamban', 'src-depwd', 'src-egazette-assessment'],
  },
  {
    id: 'reassessment',
    label: 'Reassessment (Change in Condition, Type, or Percentage)',
    shortLabel: 'Reassessment',
    summary:
      'For situations where a medical condition has progressed/regressed, disability category or percentage needs formal review, or you wish to check applicability under updated assessment guidelines.',
    whenItApplies: [
      'Functional impact or disability category has changed since the earlier certificate was issued.',
      'Revised assessment guidelines (such as S.O. 6289(E), Nov 2026) may affect a specific disability category — confirm applicability with the Medical Board.',
      'A growing child or transitional age milestone requires a scheduled clinical update.',
    ],
    officialSteps: [
      'Review the latest assessment guideline notice on DEPwD / e-Gazette (do not self-diagnose or assume a percentage outcome).',
      'Log in to Swavlamban and initiate a modification/reassessment request per the DEPwD SOP.',
      'Select the appropriate notified District Hospital / specialist Medical Board and keep the acknowledgement slip.',
      'Carry recent specialist reports and prescriptions physically in person to the appointment (never store them in this guide).',
      'Collect written assessment completion acknowledgement and verify the updated percentage/type on the issued certificate.',
    ],
    feeNotice: 'Only a notified Medical Board under the RPwD Act, 2016 can conduct clinical assessment and determine disability percentage.',
    sourceIds: ['src-swavlamban', 'src-egazette-assessment', 'src-depwd'],
  },
  {
    id: 'udid_update',
    label: 'UDID Record Updates & Profile Corrections',
    shortLabel: 'UDID Update',
    summary:
      'For correcting spelling errors, updating mobile/address details, refreshing photographs/signatures, or fixing profile mismatches without starting a duplicate application.',
    whenItApplies: [
      'Name, guardian name, date of birth, mobile number, or address differs from current official ID proof.',
      'Your photograph, signature, or thumb impression needs updating.',
      'You need to check whether a correction vs surrender/re-issue workflow applies on Swavlamban.',
    ],
    officialSteps: [
      'Log in to your Swavlamban dashboard and check "Update Personal Profile" (or relevant correction/surrender menu).',
      'Prepare a non-sensitive checklist of the exact field(s) to correct and matching documentary proof.',
      'Upload updated proof on the official portal and note the tracking/acknowledgement date.',
      'Follow up with the District CMO / Social Welfare Officer if demographic verification stays pending.',
      'Verify the updated downloadable e-UDID card matches your official ID documents.',
    ],
    feeNotice: 'Avoid creating duplicate UDID applications when an existing record only needs a profile correction.',
    sourceIds: ['src-swavlamban', 'src-depwd'],
  },
  {
    id: 'interstate_portability',
    label: 'Inter-State Portability & Permanent Relocation',
    shortLabel: 'Portability',
    summary:
      'Your UDID card is designed to be valid pan-India. When moving permanently to another State or UT, update your residential address and map a local medical authority so state-level schemes remain aligned.',
    whenItApplies: [
      'You moved permanently across state/UT borders for work, family, education, or medical care.',
      'You need future renewals/reassessments handled by a hospital in your new district instead of your former state.',
      'A local state department asks for district mapping before approving state-specific schemes.',
    ],
    officialSteps: [
      'Retain your existing UDID history — do not cancel or apply for a brand-new duplicate primary certificate just for moving states.',
      'Gather valid address proof for your new State/UT (check accepted non-Aadhaar options if preferred).',
      'Log in to Swavlamban and follow the DEPwD migration/address-update SOP to update residential address and select the new District Medical Authority.',
      'Confirm whether the new district authority completes administrative mapping or requests physical verification.',
      'Check state-specific benefit portals (via myScheme or the new state’s disability department) for any separate domicile or local benefit transfer rules.',
    ],
    feeNotice: 'National UDID recognition is portable across states; state-funded schemes may still carry separate state residency rules.',
    sourceIds: ['src-swavlamban', 'src-depwd', 'src-myscheme'],
  },
  {
    id: 'legacy_to_udid',
    label: 'Legacy Paper Certificate to Digital UDID Linking',
    shortLabel: 'Legacy → UDID',
    summary:
      'For citizens holding older hospital-issued paper disability certificates (pre-UDID) who need digital onboarding into the Swavlamban database.',
    whenItApplies: [
      'You hold a valid paper certificate issued before UDID rollout in your district.',
      'A portal, employer, or scheme now requests a digital UDID card alongside your legacy certificate.',
    ],
    officialSteps: [
      'Verify whether your paper certificate is permanent or temporary and check if the issuing hospital is listed on Swavlamban.',
      'Use the "Apply for Disability Certificate & UDID Card" flow on Swavlamban and indicate that you already hold a disability certificate.',
      'Provide the existing certificate metadata (issue date, issuing authority) directly on the official portal.',
      'Attend CMO verification only if notified by the issuing/mapped District Medical Authority.',
      'Download both the digital disability certificate and e-UDID once linked.',
    ],
    feeNotice: 'Keep original legacy paper certificates safely stored offline while verification is pending.',
    sourceIds: ['src-swavlamban', 'src-depwd'],
  },
];

export const REASSESSMENT_TRIGGERS = [
  {
    id: 'trig-expiry',
    title: 'Temporary Certificate Expiry Window',
    description:
      'Applies only when the certificate shows a specific "Valid Upto" date. Permanent certificates do not require renewal solely because time has passed.',
    recommendedTrack: 'temporary_renewal',
    sourceId: 'src-swavlamban',
  },
  {
    id: 'trig-change',
    title: 'Change in Disability Type or Functional Impact',
    description:
      'When a medical condition progresses, improves, or involves an additional specified disability requiring board evaluation.',
    recommendedTrack: 'reassessment',
    sourceId: 'src-swavlamban',
  },
  {
    id: 'trig-guideline',
    title: 'Revised Assessment Guidelines Published',
    description:
      'When DEPwD notifies updated guidelines (such as S.O. 6289(E) dated 2026-11-19 superseding S.O. 1338(E)), confirm with the notified Medical Board whether reassessment is relevant or optional.',
    recommendedTrack: 'reassessment',
    sourceId: 'src-egazette-assessment',
  },
  {
    id: 'trig-age',
    title: 'Age / Developmental Milestone Review',
    description:
      'Certificates issued for children or evolving conditions often carry scheduled re-evaluation notes set by the issuing board.',
    recommendedTrack: 'temporary_renewal',
    sourceId: 'src-depwd',
  },
  {
    id: 'trig-relocation',
    title: 'Permanent Relocation to Another State / District',
    description:
      'Moving states normally triggers address/hospital mapping on UDID (portability), NOT automatic cancellation or forced re-certification.',
    recommendedTrack: 'interstate_portability',
    sourceId: 'src-swavlamban',
  },
];

export const DOCUMENT_VARIANTS = [
  {
    id: 'doc-existing-cert',
    title: 'Existing Disability Certificate & UDID Card Copy',
    category: 'Core Identity & Prior Record',
    carryMode: 'Portal upload + original for inspection',
    tracks: ['temporary_renewal', 'reassessment', 'udid_update', 'interstate_portability', 'legacy_to_udid'],
    conditions: ['always'],
    plainLanguage:
      'Keep your earlier certificate copy and acknowledgement/card handy. On this helper page, record only a short alias — never the full card number.',
    sourceId: 'src-swavlamban',
  },
  {
    id: 'doc-photo-sign',
    title: 'Recent Passport-Size Photograph & Signature / Thumb Impression',
    category: 'Core Identity & Prior Record',
    carryMode: 'Portal upload + 2 physical copies recommended',
    tracks: ['temporary_renewal', 'reassessment', 'udid_update', 'legacy_to_udid'],
    conditions: ['always'],
    plainLanguage:
      'Needed if your image/signature is outdated, unclear, or requested during renewal or legacy digitization.',
    sourceId: 'src-swavlamban',
  },
  {
    id: 'doc-id-standard',
    title: 'Identity Proof (Accepted Government Photo ID)',
    category: 'Identity & Address Proof',
    carryMode: 'Original for inspection + copy if required',
    tracks: ['temporary_renewal', 'reassessment', 'udid_update', 'interstate_portability', 'legacy_to_udid'],
    conditions: ['always'],
    plainLanguage:
      'Check the Swavlamban portal list for accepted IDs matching your profile details.',
    sourceId: 'src-swavlamban',
  },
  {
    id: 'doc-id-nonaadhaar',
    title: 'Non-Aadhaar ID Alternatives (Passport / Voter ID / Ration Card / Driving Licence)',
    category: 'Identity & Address Proof',
    carryMode: 'Original for verification on official portal/desk',
    tracks: ['temporary_renewal', 'reassessment', 'udid_update', 'interstate_portability', 'legacy_to_udid'],
    conditions: ['nonAadhaar'],
    plainLanguage:
      'Citizens who prefer or cannot use Aadhaar should verify accepted alternative photo/address IDs directly on Swavlamban or at the District Welfare desk.',
    sourceId: 'src-swavlamban',
  },
  {
    id: 'doc-address-new',
    title: 'Updated Residential Address Proof (New District / State)',
    category: 'Relocation & Hospital Change',
    carryMode: 'Portal upload + original for inspection',
    tracks: ['temporary_renewal', 'interstate_portability', 'udid_update'],
    conditions: ['needsAddressUpdate', 'differentHospital'],
    plainLanguage:
      'Utility bill, voter ID, passport, rent agreement, domicile record, or other address proof accepted by the new District Medical Authority under current DEPwD SOP.',
    sourceId: 'src-swavlamban',
  },
  {
    id: 'doc-treatment-transfer',
    title: 'Active Treatment / Hospital Transfer Summary (Physical Copy Only)',
    category: 'Physical Clinical Pack (Offline Only)',
    carryMode: 'Carry physically — DO NOT enter in this tool',
    tracks: ['temporary_renewal', 'reassessment', 'interstate_portability'],
    conditions: ['differentHospital'],
    plainLanguage:
      'If selecting a different hospital because you receive treatment elsewhere or moved districts, bring relevant clinical notes directly to the doctor in person.',
    sourceId: 'src-swavlamban',
  },
  {
    id: 'doc-clinical-notes',
    title: 'Recent Specialist Notes / Follow-up Prescriptions (Physical Copy Only)',
    category: 'Physical Clinical Pack (Offline Only)',
    carryMode: 'Carry physically — DO NOT enter in this tool',
    tracks: ['temporary_renewal', 'reassessment'],
    conditions: ['always'],
    plainLanguage:
      'Medical Boards may review recent follow-up notes during clinical reassessment. Never upload or paste medical records into Civic Help Setu.',
    sourceId: 'src-egazette-assessment',
  },
  {
    id: 'doc-name-correction',
    title: 'Supporting Proof for Name / DOB / Spelling Correction',
    category: 'Record Correction Variant',
    carryMode: 'Portal upload + original for inspection',
    tracks: ['udid_update'],
    conditions: ['needsNameCorrection'],
    plainLanguage:
      'Gazette notice, birth certificate, school certificate, passport, or voter ID matching the requested spelling/date correction.',
    sourceId: 'src-swavlamban',
  },
  {
    id: 'doc-guardian-proof',
    title: 'Parent / Legal Guardian ID & Relationship Proof (Minor or Assisted Case)',
    category: 'Minor / Legal Guardian Variant',
    carryMode: 'Original for inspection + copy',
    tracks: ['temporary_renewal', 'reassessment', 'udid_update', 'interstate_portability', 'legacy_to_udid'],
    conditions: ['isMinor'],
    plainLanguage:
      'Bring parent/guardian ID and birth/guardianship documentation (e.g., National Trust guardianship order where applicable). Confirm specific board requirements beforehand.',
    sourceId: 'src-depwd',
  },
  {
    id: 'doc-legacy-metadata',
    title: 'Original Legacy Certificate Details (Issue Date & Issuing Hospital)',
    category: 'Legacy Digitization Variant',
    carryMode: 'Original paper copy + portal entry',
    tracks: ['legacy_to_udid'],
    conditions: ['hasLegacyCert', 'always'],
    plainLanguage:
      'Check legibility of the old stamp, certificate date, and issuing hospital designation so the record links smoothly.',
    sourceId: 'src-swavlamban',
  },
  {
    id: 'doc-ack-slip',
    title: 'Printed Portal Acknowledgement / Renewal Receipt & Appointment Slip',
    category: 'Visit Proof & Tracking',
    carryMode: 'Printed copy + offline backup photo on your own device',
    tracks: ['temporary_renewal', 'reassessment', 'udid_update', 'interstate_portability', 'legacy_to_udid'],
    conditions: ['always'],
    plainLanguage:
      'Essential for check-in at the hospital counter and for quoting your request date if follow-up or escalation is needed.',
    sourceId: 'src-swavlamban',
  },
];

export const ACCESSIBILITY_PREP_ITEMS = [
  {
    id: 'acc-ramp',
    need: 'mobility',
    phase: 'Before visit',
    label: 'Confirm ramp, lift, accessible parking, and drop-off gate at the District Hospital / CMO counter.',
    tip: 'Large tertiary hospitals often have separate OPD buildings for different specialties.',
  },
  {
    id: 'acc-wheelchair',
    need: 'mobility',
    phase: 'Day of visit',
    label: 'Request a hospital wheelchair or accessible seating / priority queue token at the help desk.',
    tip: 'Carry a printed copy of the appointment slip to minimize waiting at multiple windows.',
  },
  {
    id: 'acc-large-print',
    need: 'visual',
    phase: 'Before visit',
    label: 'Ask for large-print or verbal read-back of token number, room number, and written acknowledgement slip.',
    tip: 'Save the official portal link in a bookmarked screen-reader-friendly tab on your own device.',
  },
  {
    id: 'acc-sighted-guide',
    need: 'visual',
    phase: 'Day of visit',
    label: 'Plan tactile/sighted-guide escort or confirm whether a companion may enter the assessment desk with you.',
    tip: 'Confirm hospital companion pass rules at the entry gate.',
  },
  {
    id: 'acc-sign-interpreter',
    need: 'hearing',
    phase: 'Before visit',
    label: 'Request sign-language interpreter support or arrange written communication cards in advance.',
    tip: 'Ask hospital desk staff to share room/call updates visually or via text rather than voice announcements only.',
  },
  {
    id: 'acc-aac',
    need: 'communication',
    phase: 'Day of visit',
    label: 'Carry preferred communication board, AAC device, or short plain-language cue cards (no medical details in this app).',
    tip: 'Keep a spare battery/charger if relying on an assistive communication device.',
  },
  {
    id: 'acc-sensory',
    need: 'cognitive',
    phase: 'Before visit',
    label: 'Ask for earliest/quietest board slot or predictable waiting area to reduce sensory overload and crowding.',
    tip: 'Bring water, comfort items, and a plain-language one-page visit order list.',
  },
  {
    id: 'acc-companion',
    need: 'general',
    phase: 'Day of visit',
    label: 'Decide if a trusted family member, friend, or support person will accompany you for note-taking and queue coordination.',
    tip: 'Keep a written list of questions (e.g., expected timeline, permanent vs temporary status, acknowledgement copy).',
  },
  {
    id: 'acc-offline-pack',
    need: 'general',
    phase: 'Day of visit',
    label: 'Pack originals, photocopies, pen, and physical clinical notes in a single labelled folder.',
    tip: 'Carry sensitive medical records only in your physical folder — never inside this browser workspace.',
  },
  {
    id: 'acc-post-visit',
    need: 'general',
    phase: 'After visit',
    label: 'Collect a stamped/dated completion acknowledgement before leaving and note the hospital desk reference.',
    tip: 'Check the official Swavlamban status page after the visit rather than relying on verbal assurances alone.',
  },
];

export const ACCESSIBILITY_NEED_OPTIONS = [
  { id: 'general', label: 'General Preparation' },
  { id: 'mobility', label: 'Mobility / Wheelchair Access' },
  { id: 'visual', label: 'Visual / Low-Vision Support' },
  { id: 'hearing', label: 'Hearing / Sign-Language Support' },
  { id: 'communication', label: 'Speech / AAC Communication' },
  { id: 'cognitive', label: 'Sensory / Plain-Language Support' },
];

export const STATUS_MILESTONES = [
  {
    id: 'ms-1',
    order: 1,
    title: 'Local Preparation Ready',
    plainMeaning: 'You have confirmed the right authority, track, document variants, and accessible appointment needs.',
    ifStalled: 'Re-check official portal source dates and document variants before starting the online form.',
  },
  {
    id: 'ms-2',
    order: 2,
    title: 'Submitted on Official Swavlamban Portal',
    plainMeaning: 'Renewal, reassessment, update, or address-change request submitted directly on swavlambancard.gov.in with acknowledgement saved offline.',
    ifStalled: 'If submission fails or times out, save any error screenshot privately and try the District Welfare / CSC assisted desk.',
  },
  {
    id: 'ms-3',
    order: 3,
    title: 'Routed to District Hospital / Medical Authority',
    plainMeaning: 'Official portal displays forwarding to your selected District Hospital / CMO office (origin or destination district).',
    ifStalled: 'Confirm whether your hospital selection matches your current district and check for pending address-proof prompts.',
  },
  {
    id: 'ms-4',
    order: 4,
    title: 'Appointment / Verification Date Assigned',
    plainMeaning: 'Medical Board date or administrative document verification window is scheduled.',
    ifStalled: 'Visit or contact the CMO / Hospital UDID help desk with your acknowledgement slip copy.',
  },
  {
    id: 'ms-5',
    order: 5,
    title: 'Board Assessment or Document Check Completed',
    plainMeaning: 'In-person clinical evaluation (for renewals/reassessments) or address/profile verification (for updates/portability) completed.',
    ifStalled: 'Keep your stamped attendance/visit receipt; escalate to L2 CMO desk if portal still shows "pending visit".',
  },
  {
    id: 'ms-6',
    order: 6,
    title: 'Competent Authority Approval & Digital Signing',
    plainMeaning: 'CMO / Chief Medical Superintendent approves and digitally signs the updated certificate/UDID record.',
    ifStalled: 'Submit a polite written status query referencing your submission date and visit date (exclude sensitive medical notes).',
  },
  {
    id: 'ms-7',
    order: 7,
    title: 'Digital Certificate / e-UDID Available on Portal',
    plainMeaning: 'Updated digital certificate and e-UDID card appear for download on your Swavlamban dashboard.',
    ifStalled: 'Check spelling, category, and validity type (permanent vs temporary) right away; raise a correction request if inaccurate.',
  },
  {
    id: 'ms-8',
    order: 8,
    title: 'State Benefit Mapping Verified (If Relocated / Renewed)',
    plainMeaning: 'For portability or renewals, confirm linked state schemes, pensions, or passes reflect the updated certificate/district.',
    ifStalled: 'Check myScheme or your destination state department for separate local domicile or benefit-renewal steps.',
  },
];

export const ESCALATION_LADDER = [
  {
    level: 'L1',
    authority: 'Hospital UDID Help Desk / Medical Board Nodal Officer',
    role: 'First point for appointment scheduling, token/accessibility accommodations, missing acknowledgement receipts, or specialist board day confirmation.',
    channelType: 'In-person counter / Hospital Nodal Desk',
    url: 'https://www.swavlambancard.gov.in/',
    jurisdictionScope: 'Facility',
    whatToBring: 'Acknowledgement slip copy, local visit date log, accessibility accommodation request note.',
    sourceId: 'src-swavlamban',
  },
  {
    level: 'L2',
    authority: 'District CMO / Civil Surgeon & District Social Welfare / Disability Officer',
    role: 'Escalation for stalled routing, pending verification after board attendance, hospital mapping corrections, or district camp queries.',
    channelType: 'Written application with dated receipt / State citizen portal',
    url: 'https://www.swavlambancard.gov.in/',
    jurisdictionScope: 'District',
    whatToBring: 'Chronology of dates (submission, routing, visit), L1 query copy, masked reference alias.',
    sourceId: 'src-depwd',
  },
  {
    level: 'L3',
    authority: 'State Directorate / Commissionerate for Persons with Disabilities',
    role: 'Systemic state portal delays, inter-district transfer bottlenecks, or inconsistent district circular interpretation.',
    channelType: 'Official state department portal or written representation',
    url: 'https://www.myscheme.gov.in/',
    jurisdictionScope: 'State / UT',
    whatToBring: 'Copies of L1/L2 written acknowledgements and jurisdiction circular reference (if cited).',
    sourceId: 'src-depwd',
  },
  {
    level: 'L4',
    authority: 'State Commissioner for Persons with Disabilities (RPwD Statutory Forum)',
    role: 'Statutory redressal for denial of reasonable accommodation, procedural violations, undue certification delays, or appellate guidance under State RPwD Rules.',
    channelType: 'State Commissioner office / online portal (where available)',
    url: 'https://depwd.gov.in/',
    jurisdictionScope: 'State / UT Statutory',
    whatToBring: 'Concise factual timeline, impugned written order (if any), and prior escalation receipts. Do not attach unnecessary clinical files online.',
    sourceId: 'src-depwd',
  },
  {
    level: 'L5',
    authority: 'Chief Commissioner for Persons with Disabilities (CCPD) / CPGRAMS',
    role: 'National statutory oversight (CCPD) for RPwD Act violations involving central authorities or unresolved systemic issues; CPGRAMS for administrative delay grievances.',
    channelType: 'Online portals: ccpdcourt.gov.in (CCPD phone: 011-20892364 / 011-20892275, ccpd@nic.in) & pgportal.gov.in',
    url: 'https://ccpdcourt.gov.in/',
    jurisdictionScope: 'National',
    whatToBring: 'Complete escalation chronology, official reference dates, and copies of prior replies.',
    sourceId: 'src-ccpd-court',
  },
];

export const SYNTHETIC_SAMPLE_CASES = [
  {
    id: 'SAMPLE-MH-REN-101',
    label: 'Maharashtra — Temporary Renewal (Same District Hospital)',
    description: 'Synthetic citizen checking a temporary certificate expiring in ~5 months, staying at the same issuing hospital.',
    draft: {
      caseAlias: 'SAMPLE-MH-REN-101',
      stateCode: 'IN-MH',
      destinationStateCode: 'IN-MH',
      districtName: 'Example Pune Division District (Synthetic)',
      destinationDistrictName: '',
      certificateType: 'temporary',
      expiryDate: '2027-05-20',
      relocating: false,
      medicalChange: false,
      guidelineReview: false,
      needsAddressUpdate: false,
      needsNameCorrection: false,
      hasLegacyCert: false,
      isMinor: false,
      prefersNonAadhaar: false,
      originHospitalChoice: 'same',
      selectedTrackId: 'temporary_renewal',
      accessibilityNeeds: ['general', 'mobility'],
      checkedDocs: ['doc-existing-cert', 'doc-ack-slip'],
      checkedAccessibility: ['acc-ramp'],
      milestoneChecks: { 'ms-1': true, 'ms-2': true },
      diaryEntries: [
        {
          id: 'd-sample-1',
          date: '2026-12-20',
          stage: 'ms-1',
          referenceAlias: 'local-ref:mh-prep-01',
          note: 'Checked renewal SOP window and confirmed ramp entry at hospital help desk (synthetic example).',
        },
      ],
    },
  },
  {
    id: 'SAMPLE-DL-PORT-204',
    label: 'Karnataka → Delhi — Inter-State Portability Relocation',
    description: 'Synthetic relocation case retaining an existing permanent UDID while mapping address proof and hospital in Delhi NCT.',
    draft: {
      caseAlias: 'SAMPLE-DL-PORT-204',
      stateCode: 'IN-KA',
      destinationStateCode: 'IN-DL',
      districtName: 'Example Bengaluru Region District (Synthetic)',
      destinationDistrictName: 'Example South Zone District (Synthetic)',
      certificateType: 'permanent',
      expiryDate: '',
      relocating: true,
      medicalChange: false,
      guidelineReview: false,
      needsAddressUpdate: true,
      needsNameCorrection: false,
      hasLegacyCert: false,
      isMinor: false,
      prefersNonAadhaar: true,
      originHospitalChoice: 'different',
      selectedTrackId: 'interstate_portability',
      accessibilityNeeds: ['general', 'visual'],
      checkedDocs: ['doc-existing-cert', 'doc-id-nonaadhaar', 'doc-address-new'],
      checkedAccessibility: ['acc-large-print'],
      milestoneChecks: { 'ms-1': true },
      diaryEntries: [
        {
          id: 'd-sample-2',
          date: '2026-12-22',
          stage: 'ms-1',
          referenceAlias: 'local-ref:dl-move-02',
          note: 'Retained existing UDID record; prepared non-Aadhaar address proof checklist (synthetic example).',
        },
      ],
    },
  },
  {
    id: 'SAMPLE-TN-REASSESS-308',
    label: 'Tamil Nadu — Reassessment & Accessible Appointment Prep',
    description: 'Synthetic case requesting reassessment information with hearing/AAC communication support needs.',
    draft: {
      caseAlias: 'SAMPLE-TN-REASSESS-308',
      stateCode: 'IN-TN',
      destinationStateCode: 'IN-TN',
      districtName: 'Example Coastal District (Synthetic)',
      destinationDistrictName: '',
      certificateType: 'permanent',
      expiryDate: '',
      relocating: false,
      medicalChange: true,
      guidelineReview: true,
      needsAddressUpdate: false,
      needsNameCorrection: false,
      hasLegacyCert: false,
      isMinor: true,
      prefersNonAadhaar: false,
      originHospitalChoice: 'same',
      selectedTrackId: 'reassessment',
      accessibilityNeeds: ['general', 'hearing', 'communication'],
      checkedDocs: ['doc-existing-cert', 'doc-guardian-proof'],
      checkedAccessibility: ['acc-sign-interpreter', 'acc-aac'],
      milestoneChecks: { 'ms-1': true },
      diaryEntries: [
        {
          id: 'd-sample-3',
          date: '2026-12-24',
          stage: 'ms-1',
          referenceAlias: 'local-ref:tn-reass-03',
          note: 'Prepared physical folder only; requested interpreter confirmation via DDAWO help desk (synthetic example).',
        },
      ],
    },
  },
  {
    id: 'SAMPLE-UP-UNAVAIL-412',
    label: 'Uttar Pradesh — Unavailable State Source Fallback Demo',
    description: 'Synthetic example illustrating guidance when a state department portal snapshot is marked unavailable.',
    draft: {
      caseAlias: 'SAMPLE-UP-UNAVAIL-412',
      stateCode: 'IN-UP',
      destinationStateCode: 'IN-UP',
      districtName: 'Example Awadh District (Synthetic)',
      destinationDistrictName: '',
      certificateType: 'temporary',
      expiryDate: '2026-11-10',
      relocating: false,
      medicalChange: false,
      guidelineReview: false,
      needsAddressUpdate: false,
      needsNameCorrection: false,
      hasLegacyCert: true,
      isMinor: false,
      prefersNonAadhaar: true,
      originHospitalChoice: 'same',
      selectedTrackId: 'legacy_to_udid',
      accessibilityNeeds: ['general', 'cognitive'],
      checkedDocs: ['doc-legacy-metadata'],
      checkedAccessibility: ['acc-sensory'],
      milestoneChecks: { 'ms-1': true },
      diaryEntries: [
        {
          id: 'd-sample-4',
          date: '2026-12-26',
          stage: 'ms-1',
          referenceAlias: 'local-ref:up-fallback-04',
          note: 'Swavlamban fallback selected because state website snapshot is unavailable (synthetic example).',
        },
      ],
    },
  },
];

export const RELATED_CIVIC_TOOLS = [
  {
    path: '/udid-journey-navigator',
    title: 'Disability Certificate & UDID Journey Navigator',
    summary: 'Overview workspace for new UDID applications, appointments, and corrections.',
  },
  {
    path: '/learn/disability-certificate-renewal-reminder-planner',
    title: 'Disability Certificate Renewal Reminder Planner',
    summary: 'Lightweight source-first renewal reminder checklist.',
  },
  {
    path: '/learn/district-disability-certificate-camp-access',
    title: 'District Disability Certificate Camp Access Guide',
    summary: 'Prepare for mobile and block-level certification camps.',
  },
  {
    path: '/learn/disability-certification-camp-directory',
    title: 'Disability Certification Camp Directory',
    summary: 'Explore certification camp metadata and access checklists.',
  },
  {
    path: '/disability-grievance-navigator',
    title: 'Disability Grievance Redressal Navigator',
    summary: 'Broader RPwD grievance routing and escalation templates.',
  },
];
