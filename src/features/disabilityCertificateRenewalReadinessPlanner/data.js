/**
 * Official source catalog, pathway guidance, record checklists, appointment prep,
 * and jurisdiction profiles for the Disability Certificate Renewal and Document
 * Readiness Planner (#7859).
 *
 * All claims are grounded in authoritative Indian government portals checked
 * on LAST_VERIFIED_SNAPSHOT. Missing, outdated, conflicting, unavailable, or
 * jurisdiction-specific items are explicitly flagged rather than guessed.
 */

export const LAST_VERIFIED_SNAPSHOT = '2026-12-30';
export const STALE_AFTER_DAYS = 180;

export const SAFEGUARD_DISCLAIMERS = {
  notMedicalDetermination:
    'Guidance only — not a medical determination. This planner cannot assess or diagnose a disability, calculate a percentage, confirm eligibility, or predict whether a renewal or correction will be approved. Only a government-notified Medical Board or competent authority can make those determinations.',
  notOfficialPortal:
    'Not an official government portal. Civic Help Setu does not submit applications, book hospital slots, or check live application status. Complete all submissions and verify current rules directly on the linked official portals.',
  privacyNotice:
    'Data minimization notice: Do not enter Aadhaar numbers, full UDID card numbers, PAN, phone numbers, email addresses, bank/UPI details, passwords, OTPs, diagnoses, ICD codes, or prescription details. This planner runs in session-only mode by default.',
};

export const PATHWAYS = [
  {
    id: 'renewal',
    label: 'Renew a temporary certificate / UDID',
    shortLabel: 'Renewal',
    summary:
      'For holders of a temporary (time-limited) disability certificate or UDID card approaching or past the stated validity date.',
    plainEligibility:
      'Permanent certificates generally do not require routine renewal. Under DEPwD Standard Operating Procedures (SOPs), renewal requests for temporary certificates can typically be initiated up to 9 months before the printed expiry date. Confirm the exact window and reassessment requirement with your issuing Medical Board.',
    channelSummary:
      'Sign in to your PwD Dashboard on the official Swavlamban (UDID) portal and select the renewal option, or check with the issuing District CMO / Medical Board office if online access is unavailable.',
    requiresBoardNote:
      'Depending on the certificate and notified assessment guidelines, the Medical Board may require a fresh clinical evaluation before issuing a renewed certificate.',
    officialSourceIds: ['src-swavlamban', 'src-depwd', 'src-egazette-so6289'],
  },
  {
    id: 'correction-personal',
    label: 'Correct personal or profile details',
    shortLabel: 'Personal correction',
    summary:
      'For spelling errors or outdated non-medical fields such as name, date of birth, address, photograph, or contact details.',
    plainEligibility:
      'Profile corrections cover administrative identity data rather than medical findings. The Swavlamban portal provides self-service update options for basic fields, often with OTP confirmation and verification by the district authority where identity records change.',
    channelSummary:
      'Log in to the Swavlamban (UDID) portal PwD Dashboard and use the profile update or correction flow. Bring matching government identity records if district verification is requested.',
    requiresBoardNote:
      'Personal-detail corrections normally do not require a fresh disability percentage evaluation, though the issuing office may ask to inspect original proof documents.',
    officialSourceIds: ['src-swavlamban', 'src-depwd'],
  },
  {
    id: 'correction-medical',
    label: 'Request change in disability type or percentage',
    shortLabel: 'Medical reassessment',
    summary:
      'For cases where certified disability type, severity, or percentage needs official review or correction after a change in condition or clerical error.',
    plainEligibility:
      'Only the competent notified Medical Board can revise disability type or percentage under RPwD Act 2016 and current gazetted assessment guidelines. Under DEPwD SOPs for changes in disability type or percentage, cardholders may be required to surrender the existing card through the portal before reassessment.',
    channelSummary:
      'Check the current DEPwD SOP on Swavlamban and contact the designated Chief Medical Officer (CMO) / Medical Board office to confirm whether a surrender-and-reassessment or clerical rectification route applies.',
    requiresBoardNote:
      'A notified Medical Board conducts the evaluation using the applicable gazetted assessment guidelines (S.O. 6289(E) published 2026-11-19). Do not rely on unofficial calculators or online estimates.',
    officialSourceIds: ['src-swavlamban', 'src-egazette-so6289', 'src-depwd'],
  },
  {
    id: 'legacy-to-udid',
    label: 'Digitize a legacy paper certificate to UDID',
    shortLabel: 'Paper to UDID',
    summary:
      'For citizens who hold an older offline/paper disability certificate and need it recorded or linked on the national UDID portal.',
    plainEligibility:
      'Since nationwide online issuance via the UDID portal became mandatory from 1 June 2021, legacy paper certificates are commonly mapped or updated through the Swavlamban portal in coordination with the issuing district medical authority. Ask your issuing office if your older certificate qualifies for direct mapping or needs reassessment.',
    channelSummary:
      'Use the official Swavlamban (UDID) portal option for existing disability certificate holders, or seek assisted help from the District Hospital / CMO office.',
    requiresBoardNote:
      'Whether an old paper certificate can be digitized directly without a new board visit depends on record legibility, certificate validity, and verification by the issuing authority.',
    officialSourceIds: ['src-swavlamban', 'src-depwd'],
  },
  {
    id: 'interstate-relocation',
    label: 'Renew or update after permanent relocation',
    shortLabel: 'Relocation / portability',
    summary:
      'For holders who have permanently moved to another district or State/UT and need renewal, address update, or hospital reassignment.',
    plainEligibility:
      'A valid UDID card is a national identifier recognized across India, while medical board assessments and state-level welfare schemes depend on your current residential district or State/UT rules. Under DEPwD SOPs, switching issuing hospital or permanently migrating may involve selecting a new hospital during renewal or following the surrender/migration process.',
    channelSummary:
      'Check hospital reassignment or surrender/migration instructions on Swavlamban and verify local document acceptance rules with the destination State/UT department and District CMO office.',
    requiresBoardNote:
      'State-specific concessions, pensions, and local proof requirements vary. Confirm local rules directly with the destination authority before surrendering an active card.',
    officialSourceIds: ['src-swavlamban', 'src-depwd', 'src-ccpd'],
  },
];

export const ELIGIBILITY_PLAIN_NOTES = [
  {
    id: 'note-rpwd',
    title: 'Statutory framework (RPwD Act, 2016 & Rules, 2017)',
    body:
      'Disability certificates in India are issued by government-notified Medical Boards and competent authorities under the Rights of Persons with Disabilities Act, 2016 and Rules, 2017 (Chapter VII). This tool only summarizes public administrative steps.',
  },
  {
    id: 'note-permanent-temp',
    title: 'Permanent vs. temporary validity',
    body:
      'Permanent certificates generally do not require routine renewal. Temporary certificates display a stated expiry or reassessment date and must be renewed through official channels before or after expiry according to DEPwD SOPs.',
  },
  {
    id: 'note-benchmark',
    title: 'Benchmark disability note (no automatic determination)',
    body:
      'Many statutory benefits refer to a "benchmark disability" of 40% or more under Section 2(r) of the RPwD Act, 2016. This percentage is determined strictly by the notified Medical Board using current gazetted guidelines — never by this website.',
  },
  {
    id: 'note-timeline',
    title: 'Processing timelines may vary',
    body:
      'Under the original text of Rule 18 of the RPwD Rules, 2017, issuing authorities were directed to issue a certificate (or written reasons for ineligibility) within one month. Some subsequent administrative guidance references longer processing periods up to three months. Confirm the current notified timeline with your issuing authority; no timeline is guaranteed.',
  },
  {
    id: 'note-fee',
    title: 'Official portal fee notice',
    body:
      'Digital registration, renewal, and profile-update applications on the central Swavlamban (UDID) portal are listed as free of charge. Do not pay intermediaries for free government portal steps; verify any incidental local hospital or copy requirements with the official office.',
  },
];

export const OFFICIAL_SOURCES = [
  {
    id: 'src-swavlamban',
    title: 'Swavlamban — Unique Disability ID (UDID) Portal',
    authority: 'Department of Empowerment of Persons with Disabilities (DEPwD), MoSJE',
    jurisdictionId: 'IN-NATIONAL',
    jurisdictionLabel: 'National (All States & UTs)',
    category: 'application',
    url: 'https://www.swavlambancard.gov.in/',
    effectiveDate: '2017-06-15',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    summary:
      'Primary central portal for temporary certificate/UDID renewal, profile updates, legacy certificate registration, hospital selection, and official acknowledgement tracking.',
    note: 'SOP PDFs for renewal, changes in disability type/percentage, and migration are published on the portal under official circulars/documents.',
  },
  {
    id: 'src-depwd',
    title: 'Department of Empowerment of Persons with Disabilities (DEPwD)',
    authority: 'Ministry of Social Justice & Empowerment, Government of India',
    jurisdictionId: 'IN-NATIONAL',
    jurisdictionLabel: 'National (All States & UTs)',
    category: 'policy',
    url: 'https://depwd.gov.in/',
    effectiveDate: '2016-12-27',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    summary:
      'Publishes RPwD Act/Rules references, UDID Standard Operating Procedures (SOPs), and official circulars on assessment and renewal workflows.',
    note: 'Check the latest circulars before acting, because SOPs and timelines can be amended.',
  },
  {
    id: 'src-egazette-so6289',
    title: 'e-Gazette of India — Assessment Guidelines (S.O. 6289(E))',
    authority: 'Ministry of Social Justice & Empowerment (DEPwD)',
    jurisdictionId: 'IN-NATIONAL',
    jurisdictionLabel: 'National (All States & UTs)',
    category: 'guideline',
    url: 'https://egazette.gov.in/',
    effectiveDate: '2026-11-19',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    summary:
      'Official Gazette repository publishing revised guidelines for assessing specified disabilities under Section 56 of the RPwD Act, 2016. S.O. 6289(E) (published 19 Nov 2026) supersedes S.O. 1338(E) (14 Mar 2024).',
    note: 'Confirm with the notified Medical Board how revised criteria apply to your reassessment appointment.',
  },
  {
    id: 'src-ccpd',
    title: 'Office of the Chief Commissioner for Persons with Disabilities (CCPD)',
    authority: 'CCPD, Government of India',
    jurisdictionId: 'IN-NATIONAL',
    jurisdictionLabel: 'National (Central bodies & RPwD oversight)',
    category: 'redressal',
    url: 'https://www.ccdisabilities.nic.in/',
    effectiveDate: '2017-04-19',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    summary:
      'Statutory body overseeing safeguards under the RPwD Act, 2016 for central establishments and systemic accessibility or rights concerns.',
    note: 'For state-level matters, confirm your State Commissioner for Persons with Disabilities office.',
  },
  {
    id: 'src-ccpd-court',
    title: 'CCPD Online Case Management Portal',
    authority: 'Office of the Chief Commissioner for Persons with Disabilities',
    jurisdictionId: 'IN-NATIONAL',
    jurisdictionLabel: 'National (RPwD statutory complaints)',
    category: 'redressal',
    url: 'https://ccpdcourt.gov.in/',
    effectiveDate: '2023-01-01',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    summary:
      'Official online portal for filing RPwD complaints (free of cost, under Rule 38 of RPwD Rules 2017) and tracking hearing status.',
    note: 'Verify current attachment requirements on the portal before submitting.',
  },
  {
    id: 'src-cpgrams',
    title: 'CPGRAMS (Centralized Public Grievance Redress & Monitoring System)',
    authority: 'Department of Administrative Reforms & Public Grievances (DARPG)',
    jurisdictionId: 'IN-NATIONAL',
    jurisdictionLabel: 'National & Participating States/UTs',
    category: 'redressal',
    url: 'https://pgportal.gov.in/',
    effectiveDate: '2007-06-01',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    summary:
      'Official grievance portal for administrative delays, portal issues, or service complaints involving DEPwD and participating departments.',
    note: 'Keep only your non-sensitive acknowledgement reference ready; never paste medical histories into public forums.',
  },
  {
    id: 'src-mh-divyang',
    title: 'Maharashtra Divyang Sahayak Portal',
    authority: 'Department of Empowerment of Persons with Disabilities, Govt. of Maharashtra',
    jurisdictionId: 'IN-MH',
    jurisdictionLabel: 'Maharashtra',
    category: 'state',
    url: 'https://divyangsahayak.maharashtra.gov.in/',
    effectiveDate: '2023-01-01',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    summary:
      'Official Maharashtra portal for state disability empowerment updates and department coordination; core certificate/UDID renewal and correction remain on Swavlamban.',
    note: 'Local camp dates and hospital board rosters must be confirmed with the district civil hospital.',
  },
  {
    id: 'src-tn-scd',
    title: 'Commissionerate for Welfare of the Differently Abled (Tamil Nadu)',
    authority: 'Government of Tamil Nadu',
    jurisdictionId: 'IN-TN',
    jurisdictionLabel: 'Tamil Nadu',
    category: 'state',
    url: 'https://www.scd.tn.gov.in/',
    effectiveDate: '2020-01-01',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    summary:
      'Official Tamil Nadu department portal for state welfare information alongside national UDID certificate processing.',
    note: 'Verify current district office schedules directly with the District Differently Abled Welfare Office.',
  },
  {
    id: 'src-dl-sw',
    title: 'Department of Social Welfare (NCT of Delhi)',
    authority: 'Government of NCT of Delhi',
    jurisdictionId: 'IN-DL',
    jurisdictionLabel: 'NCT of Delhi',
    category: 'state',
    url: 'https://socialwelfare.delhi.gov.in/',
    effectiveDate: '2020-01-01',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    summary:
      'Official Delhi social welfare portal providing state-level disability assistance and office references alongside central Swavlamban processing.',
    note: 'Hospital slot rules are issued separately by each designated Delhi hospital board.',
  },
  {
    id: 'src-kl-scpwd',
    title: 'State Commissionerate for Persons with Disabilities (Kerala)',
    authority: 'Government of Kerala',
    jurisdictionId: 'IN-KL',
    jurisdictionLabel: 'Kerala',
    category: 'state',
    url: 'https://scpwd.kerala.gov.in/',
    effectiveDate: '2020-01-01',
    lastVerifiedAt: '2026-12-30',
    status: 'verified',
    summary:
      'Official Kerala statutory commissionerate portal for RPwD rights information and state-level grievance guidance.',
    note: 'Certificate issuance and renewal remain integrated with the central UDID / district medical board process.',
  },
  {
    id: 'src-od-ssepd',
    title: 'Social Security & Empowerment of Persons with Disabilities (Odisha)',
    authority: 'Government of Odisha (SSEPD)',
    jurisdictionId: 'IN-OD',
    jurisdictionLabel: 'Odisha',
    category: 'state',
    url: 'https://ssepd.gov.in/',
    effectiveDate: '2020-01-01',
    lastVerifiedAt: '2026-12-30',
    status: 'conflicting',
    summary:
      'Official Odisha SSEPD portal. Local camp instructions and legacy state-certificate mapping notes may differ between district notices and central UDID guidance.',
    note: 'Conflict flagged: confirm directly with the District Social Security Officer / CMO before assuming local paperwork rules.',
  },
  {
    id: 'src-ka-dwdsc',
    title: 'Karnataka Directorate for Welfare of Disabled & Senior Citizens',
    authority: 'Government of Karnataka',
    jurisdictionId: 'IN-KA',
    jurisdictionLabel: 'Karnataka',
    category: 'state',
    url: 'https://dwdsc.karnataka.gov.in/',
    effectiveDate: null,
    lastVerifiedAt: '2026-04-12',
    status: 'outdated',
    summary:
      'State portal reference is older than 180 days and domain routing may redirect or change. Use Swavlamban for core certificate actions and verify Karnataka state routing locally.',
    note: 'Outdated snapshot — do not rely on cached office addresses or state-specific fee/timeline notes.',
  },
  {
    id: 'src-up-divyang',
    title: 'Divyangjan Sashaktikaran Vibhag (Uttar Pradesh)',
    authority: 'Government of Uttar Pradesh',
    jurisdictionId: 'IN-UP',
    jurisdictionLabel: 'Uttar Pradesh',
    category: 'state',
    url: 'https://divyangjanup.gov.in/',
    effectiveDate: null,
    lastVerifiedAt: '2026-08-18',
    status: 'unavailable',
    summary:
      'State-specific renewal sub-page details could not be reliably verified for this snapshot. Core certificate renewal and correction should still be checked on Swavlamban and with the District CMO office.',
    note: 'Unavailable state detail — no local timelines, camps, or helpline numbers are invented here.',
  },
  {
    id: 'src-district-camp-roster',
    title: 'District Medical Board Roster & Camp Schedule',
    authority: 'Local District Chief Medical Officer (CMO) / Civil Hospital',
    jurisdictionId: 'IN-OTHER',
    jurisdictionLabel: 'District / Local Jurisdiction',
    category: 'local',
    url: 'https://www.swavlambancard.gov.in/',
    effectiveDate: null,
    lastVerifiedAt: null,
    status: 'unverified',
    summary:
      'Assessment days, specialist availability, and local camp dates vary by district and change without notice.',
    note: 'Unverified locally — confirm directly with your designated District Hospital / CMO office before travelling.',
  },
];

export const JURISDICTIONS = [
  {
    id: 'IN-NATIONAL',
    label: 'National (General / All States & UTs)',
    stateSourceId: null,
    availabilityNote:
      'Shows verified central portals and RPwD/DEPwD guidance. District hospital schedules and state-scheme rules must always be checked locally.',
  },
  {
    id: 'IN-MH',
    label: 'Maharashtra',
    stateSourceId: 'src-mh-divyang',
    availabilityNote:
      'Central UDID renewal/correction applies via Swavlamban; Maharashtra department portal link verified for state context.',
  },
  {
    id: 'IN-TN',
    label: 'Tamil Nadu',
    stateSourceId: 'src-tn-scd',
    availabilityNote:
      'Central UDID renewal/correction applies via Swavlamban; Tamil Nadu Commissionerate portal verified for state context.',
  },
  {
    id: 'IN-DL',
    label: 'NCT of Delhi',
    stateSourceId: 'src-dl-sw',
    availabilityNote:
      'Central UDID renewal/correction applies via Swavlamban; Delhi Social Welfare portal verified for state context.',
  },
  {
    id: 'IN-KL',
    label: 'Kerala',
    stateSourceId: 'src-kl-scpwd',
    availabilityNote:
      'Central UDID renewal/correction applies via Swavlamban; Kerala State Commissionerate portal verified for state context.',
  },
  {
    id: 'IN-OD',
    label: 'Odisha (conflicting local notices)',
    stateSourceId: 'src-od-ssepd',
    availabilityNote:
      'Local instructions have conflicting notices in some districts. Do not rely on assumptions — confirm with the District Social Security Officer and CMO.',
  },
  {
    id: 'IN-KA',
    label: 'Karnataka (outdated state reference)',
    stateSourceId: 'src-ka-dwdsc',
    availabilityNote:
      'The state directory snapshot is outdated (>180 days) and URL routing may vary. Fallback to Swavlamban and confirm Karnataka details locally.',
  },
  {
    id: 'IN-UP',
    label: 'Uttar Pradesh (state sub-details unavailable)',
    stateSourceId: 'src-up-divyang',
    availabilityNote:
      'State-specific renewal sub-pages are unavailable in this snapshot. This planner will not invent UP camp schedules, fees, or timelines.',
  },
  {
    id: 'IN-OTHER',
    label: 'Other State / UT (verify locally)',
    stateSourceId: 'src-district-camp-roster',
    availabilityNote:
      'No state-specific snapshot is bundled for this selection. Only verified national Swavlamban/DEPwD/RPwD guidance is shown; verify state rules locally.',
  },
];

export const RECORD_ITEMS = [
  {
    id: 'rec-existing-cert',
    label: 'Existing disability certificate / UDID card copy',
    requirement: 'required',
    pathways: ['renewal', 'correction-personal', 'correction-medical', 'legacy-to-udid', 'interstate-relocation'],
    why: 'Confirms the issuing authority, certificate type (permanent vs. temporary), and stated validity date.',
    verifyLocally: 'Check whether the office asks for the original physical copy plus a photocopy at the counter.',
    privacyTip: 'Do not type or upload your certificate or UDID number into this planner.',
  },
  {
    id: 'rec-identity-proof',
    label: 'Government identity proof (original + copy for official visit)',
    requirement: 'required',
    pathways: ['renewal', 'correction-personal', 'correction-medical', 'legacy-to-udid', 'interstate-relocation'],
    why: 'Required by the issuing authority to match legal identity on the certificate and UDID profile.',
    verifyLocally: 'Confirm which officially accepted IDs your state or hospital counter accepts (e.g., Aadhaar, Voter ID, Passport, Birth Certificate for minors).',
    privacyTip: 'Never enter Aadhaar, PAN, or ID numbers here.',
  },
  {
    id: 'rec-address-proof',
    label: 'Current residential address proof',
    requirement: 'required',
    pathways: ['renewal', 'correction-personal', 'legacy-to-udid', 'interstate-relocation'],
    why: 'Establishes the responsible district hospital / CMO jurisdiction and dispatch address for the physical card.',
    verifyLocally: 'Ask whether a rent agreement, utility bill, or certificate of residence is accepted after relocation.',
    privacyTip: 'Keep your home address off this planner and off public exports.',
  },
  {
    id: 'rec-photos',
    label: 'Recent passport-size photographs',
    requirement: 'required',
    pathways: ['renewal', 'correction-personal', 'legacy-to-udid', 'interstate-relocation'],
    why: 'Used on portal uploads and updated certificates/cards where required.',
    verifyLocally: 'Check pixel/file-size limits directly on Swavlamban and ask the CMO how many printed copies to carry.',
    privacyTip: 'This tool never asks you to upload photos.',
  },
  {
    id: 'rec-medical-history',
    label: 'Relevant clinical & hospital treatment records',
    requirement: 'required',
    pathways: ['renewal', 'correction-medical'],
    why: 'Supports specialist evaluation if the notified Medical Board conducts a reassessment.',
    verifyLocally: 'Ask the designated specialist department which recent reports or discharge summaries are requested.',
    privacyTip: 'Carry physical reports directly to the Medical Board. Do not paste diagnoses, ICD codes, or prescriptions here.',
  },
  {
    id: 'rec-correction-proof',
    label: 'Supporting proof for corrected personal fields (name / DOB / spelling)',
    requirement: 'required',
    pathways: ['correction-personal'],
    why: 'Shows the authoritative spelling, date of birth, or legal change (such as gazette/school record) requested for update.',
    verifyLocally: 'Verify whether self-attested copies suffice or if original documents must be shown.',
    privacyTip: 'Record only "ready" or "missing" here — never the underlying personal details.',
  },
  {
    id: 'rec-ack-slip',
    label: 'Portal acknowledgement / appointment slip (saved after official filing)',
    requirement: 'situational',
    pathways: ['renewal', 'correction-personal', 'correction-medical', 'legacy-to-udid', 'interstate-relocation'],
    why: 'Tracks your official request and confirms which hospital/date was assigned.',
    verifyLocally: 'Save it from Swavlamban after submitting; check whether a printed copy is needed at the hospital desk.',
    privacyTip: 'Keep your tracking reference in a private folder, not in shared browser drafts.',
  },
  {
    id: 'rec-guardian-proof',
    label: 'Parent / legal guardian identity & authority proof (if applying for a minor or assisted adult)',
    requirement: 'situational',
    pathways: ['renewal', 'correction-personal', 'correction-medical', 'legacy-to-udid', 'interstate-relocation'],
    why: 'Confirms legal authorization when a parent or appointed guardian submits or attends alongside the applicant.',
    verifyLocally: 'Ask the CMO office if specific guardianship documentation is required in your state.',
    privacyTip: 'Do not enter guardian names, phones, or IDs into this planner.',
  },
  {
    id: 'rec-surrender-note',
    label: 'Prior card surrender / migration acknowledgement (if applicable)',
    requirement: 'situational',
    pathways: ['correction-medical', 'interstate-relocation'],
    why: 'DEPwD SOPs for changes in disability type/percentage or permanent inter-state migration may require surrendering the earlier card.',
    verifyLocally: 'Confirm before surrendering an active card so you do not create avoidable gaps in ongoing scheme access.',
    privacyTip: 'Store any surrender receipt privately outside shared tools.',
  },
  {
    id: 'rec-previous-rejection',
    label: 'Prior written communication or deficiency memo (if reapplying after rejection/delay)',
    requirement: 'situational',
    pathways: ['renewal', 'correction-medical', 'legacy-to-udid'],
    why: 'Under RPwD Rules, written reasons help clarify what records were missing before a follow-up visit or appeal.',
    verifyLocally: 'Ask the issuing office or State Commissioner office about the applicable appeal channel.',
    privacyTip: 'Do not paste medical remarks from a memo into this planner.',
  },
];

export const APPOINTMENT_CHECKLIST = [
  {
    id: 'appt-confirm-venue',
    group: 'Before you travel',
    label: 'Confirm the designated hospital, department room, and active assessment day directly with the CMO office.',
  },
  {
    id: 'appt-carry-folder',
    group: 'Before you travel',
    label: 'Pack originals and one clear photocopy set in a labeled folder (keep sensitive originals secure).',
  },
  {
    id: 'appt-check-access',
    group: 'Accessibility & accommodations',
    label: 'Ask in advance about step-free entry, ramps/lifts, accessible toilets, seating, and queue priority if needed.',
  },
  {
    id: 'appt-check-comms',
    group: 'Accessibility & accommodations',
    label: 'Ask whether a sign-language interpreter, written instructions, scribe, or trusted companion is supported for your visit.',
  },
  {
    id: 'appt-check-specialist',
    group: 'At the Medical Board',
    label: 'Verify which specialist clinician needs to examine records so you visit the right counter or board room.',
  },
  {
    id: 'appt-keep-receipt',
    group: 'At the Medical Board',
    label: 'Collect a dated attendance slip or acknowledgement after evaluation and note the next official portal step.',
  },
  {
    id: 'appt-private-reminder',
    group: 'Follow-up & privacy',
    label: 'Set any follow-up check reminder in your private calendar instead of storing personal dates in a shared browser.',
  },
];

export const QUESTIONS_FOR_AUTHORITY = [
  'Is a fresh Medical Board clinical evaluation required for my request, or is this an administrative update/digitization only?',
  'Which current official documents and photo copies are accepted at this hospital counter?',
  'What is the currently notified processing timeline for this district, and how will status updates appear on Swavlamban?',
  'If an error or missing record is found, how do I receive written reasons and resubmit without duplicating the request?',
  'If I need to surrender a card for change of disability type/percentage or relocation, how do I keep an acknowledgement receipt?',
];

export const RELATED_INTERNAL_LINKS = [
  {
    to: '/learn/disability-certificate-renewal-reminder-planner',
    label: 'Disability certificate renewal reminder planner',
  },
  {
    to: '/learn/state-disability-certificate-renewal-portability-navigator',
    label: 'State disability certificate renewal & portability navigator',
  },
  {
    to: '/disability-grievance-navigator',
    label: 'Disability grievance & commissioner navigator',
  },
];
