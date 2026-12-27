/**
 * Official catalog for Issue #5504:
 * Public Pension Life Certificate Submission Channel and Failure Recovery Guide.
 *
 * Non-inference & safety guarantees:
 * - Every pathway and channel entry states issuingAuthority, applicablePeriod,
 *   sourceUrl, and lastVerifiedDate explicitly.
 * - No entry promises uninterrupted pension payment or infers eligibility.
 * - Central, State/UT, and Employer-administered pension processes are explicitly
 *   distinguished without misattributing DoPPW/CPENGRAMS to corporate trusts or
 *   State treasuries.
 * - Assisted-service alternatives are included only where officially documented,
 *   with fees/availability flagged to confirm directly with the issuing authority.
 * - Deceased-pensioner guidance is strictly separated from living-pensioner
 *   life-certificate renewal guidance.
 */

export const GUIDE_VERIFIED_DATE = '2026-12-26';

export const NON_INFERENCE_NOTICE =
  'Guidance only: This tool does not determine pension eligibility, does not submit a life certificate, does not verify acknowledgement status with any government system, and cannot guarantee uninterrupted pension payment. Confirm current rules, dates, and fees directly with your administering authority.';

export const PRIVACY_NOTICE =
  'Privacy protection: Never enter or share Aadhaar numbers, Aadhaar Virtual IDs (VID), Aadhaar biometrics (fingerprint/iris/face scans), OTPs, PINs, passwords, or bank login details. Records saved here stay strictly in your browser storage.';

export const ADMINISTRATION_CATEGORIES = Object.freeze([
  {
    id: 'central',
    label: 'Central-Administered Pension',
    shortLabel: 'Central',
    description:
      'Pensions administered by Union Government authorities such as CPAO (Civil), PCDA/SPARSH (Defence), or central ministries/departments.',
  },
  {
    id: 'state',
    label: 'State / UT-Administered Pension',
    shortLabel: 'State / UT',
    description:
      'Pensions administered by State or Union Territory Treasuries, Directorates of Accounts & Treasuries, or State welfare boards. Procedures and dates vary by State/UT.',
  },
  {
    id: 'employer',
    label: 'Employer / Statutory Fund-Administered Pension',
    shortLabel: 'Employer / Fund',
    description:
      'Pensions administered through statutory funds (such as EPFO EPS-95) or employer-managed/corporate superannuation pension trusts.',
  },
]);

export const ADMINISTRATION_PROCESS_COMPARISON = Object.freeze([
  {
    categoryId: 'central',
    categoryLabel: 'Central-Administered',
    authorities: 'CPAO (Civil), PCDA/SPARSH (Defence), Departmental PDAs (Railways/Posts/Telecom)',
    cycle: 'Standard 1 Nov–30 Nov; super-senior (80+) early window 1 Oct–30 Nov (SPARSH follows profile due date)',
    digitalAndAssisted: 'Jeevan Pramaan (Face/Biometric), IPPB Doorstep, PSB Alliance Doorstep, CSC, Bank Branch, SPARSH Centres',
    escalationSystem: 'Disbursing Bank / SPARSH Service Centre → CPAO / PCDA → CPENGRAMS (https://pgportal.gov.in/pension)',
    keyPitfall: 'Selecting legacy bank instead of SPARSH after Defence migration causes failed sync.',
  },
  {
    categoryId: 'state',
    categoryLabel: 'State / UT-Administered',
    authorities: 'State / UT Directorate of Pensions & Treasuries, District Sub-Treasuries, Disbursing Banks',
    cycle: 'Set by State/UT Treasury circular; do not assume Central DoPPW dates automatically apply',
    digitalAndAssisted: 'Physical Treasury/Bank form; Jeevan Pramaan / IPPB / PSB Alliance / CSC only if State Treasury is onboarded',
    escalationSystem: 'Disbursing Bank / Sub-Treasury → District Treasury Officer → State Pension Grievance Portal / CPGRAMS (https://pgportal.gov.in)',
    keyPitfall: 'CPENGRAMS is primarily for Central pensions; confirm State portal onboarding before relying on DLC.',
  },
  {
    categoryId: 'employer',
    categoryLabel: 'Employer / Statutory Fund',
    authorities: 'EPFO Regional Offices (EPS-95) or Employer Pension Cell / Registered Superannuation Trust',
    cycle: 'EPS-95: rolling 12-month validity from last submission. Employer trusts: trust deed / HR circular schedule',
    digitalAndAssisted: 'EPS-95: Jeevan Pramaan, UMANG, IPPB, PSB Alliance, CSC, EPFO Office. Corporate trusts: HR/Trust form or trust portal',
    escalationSystem: 'EPS-95: EPFO Regional Office → EPFiGMS (https://epfigms.gov.in/). Employer trusts: Trust Administrator / Board / Trust Regulator',
    keyPitfall: 'DoPPW and CPENGRAMS do not govern private corporate or autonomous superannuation trusts.',
  },
]);

export const SUBMISSION_CHANNELS = Object.freeze([
  {
    id: 'jeevan_pramaan_face_auth',
    label: 'Digital Life Certificate — Face Authentication (Jeevan Pramaan)',
    modeType: 'digital',
    isAssistedService: false,
    issuingAuthority: 'Department of Pension & Pensioners’ Welfare (DoPPW) / NIC Jeevan Pramaan',
    applicablePeriod:
      'Follow your pension-type cycle (Central Civil: 1 Oct–30 Nov for 80+, 1 Nov–30 Nov regular; EPS-95: rolling 12 months).',
    sourceUrl: 'https://jeevanpramaan.gov.in',
    lastVerifiedDate: GUIDE_VERIFIED_DATE,
    summary:
      'Official smartphone-based Digital Life Certificate option using the Jeevan Pramaan Face App together with UIDAI’s AadhaarFaceRD app. No external fingerprint scanner is required.',
    requirementsNote:
      'Requires the administering authority to be onboarded to Jeevan Pramaan. Never enter Aadhaar numbers, OTPs, PINs, or biometric data into third-party guides.',
    biometricWarning:
      'Complete authentication exclusively inside the official app or portal. Never hand screenshots, face captures, or OTPs to unofficial agents.',
    feeAndAvailabilityNote: 'Free official apps; verify PDA onboarding before submitting.',
  },
  {
    id: 'jeevan_pramaan_biometric_device',
    label: 'Digital Life Certificate — Biometric Device (Portal / App)',
    modeType: 'digital',
    isAssistedService: false,
    issuingAuthority: 'NIC Jeevan Pramaan / DoPPW',
    applicablePeriod: 'Follow the applicable cycle notified by your Pension Disbursing Authority (PDA).',
    sourceUrl: 'https://jeevanpramaan.gov.in',
    lastVerifiedDate: GUIDE_VERIFIED_DATE,
    summary:
      'Submission through the official Jeevan Pramaan client using an approved biometric scanner linked to the pensioner’s record where supported by the PDA.',
    requirementsNote:
      'Confirm that the correct Pension Disbursing Agency (for example, SPARSH vs. legacy bank vs. State Treasury) is selected before completing verification.',
    biometricWarning:
      'Do not store biometric images or scanner logs in local trackers or printouts.',
    feeAndAvailabilityNote: 'Requires a compatible RD-service biometric scanner.',
  },
  {
    id: 'ippb_doorstep_dlc',
    label: 'IPPB / India Post Doorstep Digital Life Certificate (Assisted)',
    modeType: 'assisted',
    isAssistedService: true,
    issuingAuthority: 'India Post Payments Bank (IPPB) & Department of Posts',
    applicablePeriod:
      'Year-round doorstep requests subject to local post office coverage, campaign schedules, and your PDA’s due window.',
    sourceUrl: 'https://ippbonline.bank.in',
    lastVerifiedDate: GUIDE_VERIFIED_DATE,
    summary:
      'Officially documented assisted doorstep service where a postman or Gramin Dak Sevak visits the pensioner’s residence to assist with generating a Digital Life Certificate (bookable via IPPB portal or toll-free helpline 155299).',
    requirementsNote:
      'Confirm current service availability and the official service charge (IPPB’s published schedule lists a nominal ₹70 fee, with category/campaign exemptions where notified) directly on the official IPPB page.',
    biometricWarning:
      'Verify official postal staff credentials. Never disclose bank login credentials, PINs, or unrelated OTPs.',
    feeAndAvailabilityNote: 'Nominal published IPPB doorstep fee (confirm current fee/exemptions via IPPB).',
  },
  {
    id: 'psb_alliance_doorstep',
    label: 'PSB Alliance Doorstep Banking — Life Certificate (Assisted)',
    modeType: 'assisted',
    isAssistedService: true,
    issuingAuthority: 'PSB Alliance (Joint Initiative of Public Sector Banks, documented by DoPPW)',
    applicablePeriod:
      'Check participating Public Sector Bank coverage and your pension-type submission window.',
    sourceUrl: 'https://www.doorsteppsba.com',
    lastVerifiedDate: GUIDE_VERIFIED_DATE,
    summary:
      'Officially documented doorstep banking service operated jointly by 12 Public Sector Banks where an authorised doorstep agent visits the pensioner to assist with Digital Life Certificate generation or physical pickup where supported.',
    requirementsNote:
      'Confirm participating bank eligibility, pincode coverage, and any applicable doorstep fee or senior/differently-abled waiver directly on the official PSB Alliance portal before booking.',
    biometricWarning:
      'Never share ATM PINs, internet banking passwords, or Aadhaar OTPs with a visiting agent.',
    feeAndAvailabilityNote: 'Nominal doorstep fee per participating PSB schedule (confirm concessions directly).',
  },
  {
    id: 'csc_assisted_centre',
    label: 'Common Services Centre (CSC) Assisted Counter',
    modeType: 'assisted',
    isAssistedService: true,
    issuingAuthority: 'CSC e-Governance Services India Ltd. / MeitY',
    applicablePeriod: 'Check local centre hours and the submission window of your administering authority.',
    sourceUrl: 'https://www.csc.gov.in',
    lastVerifiedDate: GUIDE_VERIFIED_DATE,
    summary:
      'Officially documented neighbourhood assisted-service centre where a Village Level Entrepreneur / operator can help generate a Digital Life Certificate for onboarded pension authorities.',
    requirementsNote:
      'Confirm the official operator fee schedule and keep the printed/SMS acknowledgement reference (Pramaan ID). Do not share bank passwords or PINs.',
    biometricWarning:
      'Ask the operator not to retain copies of personal identity records or biometric captures.',
    feeAndAvailabilityNote: 'Prescribed CSC operator fee; verify PDA onboarding.',
  },
  {
    id: 'physical_bank_treasury_form',
    label: 'Physical Life Certificate Form (Bank Branch / Treasury / Office)',
    modeType: 'offline',
    isAssistedService: true,
    issuingAuthority: 'Concerned Pension Disbursing Bank, State Treasury, or Sanctioning Office',
    applicablePeriod: 'Follow the annual or rolling submission window published by the disbursing authority.',
    sourceUrl: 'https://doppw.gov.in',
    lastVerifiedDate: GUIDE_VERIFIED_DATE,
    summary:
      'Offline paper life-certificate submission directly at the pension disbursing bank branch, treasury counter, or designated office. Request a dated, stamped acknowledgement slip.',
    requirementsNote:
      'For homebound, ill, or bedridden pensioners, ask the disbursing bank or treasury about officially accepted attestation rules (such as designated/gazetted officer or bank-verified attestation) rather than assuming a universal exemption.',
    biometricWarning:
      'Offline paper submission does not require storing any biometric data online.',
    feeAndAvailabilityNote: 'No online portal fee; confirm attestation rules with branch/treasury.',
  },
  {
    id: 'sparsh_portal_and_service_centre',
    label: 'SPARSH Online Portal & Authorised Service Centre (Defence)',
    modeType: 'assisted',
    isAssistedService: true,
    issuingAuthority: 'PCDA (Pensions) Prayagraj / Defence Accounts Department (Ministry of Defence)',
    applicablePeriod: 'Follow the annual identification cycle shown on the pensioner’s SPARSH profile.',
    sourceUrl: 'https://sparsh.defencepension.gov.in',
    lastVerifiedDate: GUIDE_VERIFIED_DATE,
    summary:
      'Dedicated defence-pension submission and identification route via the official SPARSH portal or authorised SPARSH Service Centres for migrated defence pensioners.',
    requirementsNote:
      'Confirm whether the pension has been migrated to SPARSH or remains with a legacy bank/DPDO before submitting.',
    biometricWarning:
      'Never enter SPARSH passwords, OTPs, or bank credentials in this guide.',
    feeAndAvailabilityNote: 'Official Defence route; check SPARSH migration status first.',
  },
  {
    id: 'epfo_regional_and_umang',
    label: 'EPFO Regional Office / Assisted Jeevan Pramaan Route (EPS-95)',
    modeType: 'assisted',
    isAssistedService: true,
    issuingAuthority: 'Employees’ Provident Fund Organisation (EPFO)',
    applicablePeriod:
      'Rolling 12-month validity from the date of last Digital Life Certificate submission (not restricted to November).',
    sourceUrl: 'https://www.epfindia.gov.in',
    lastVerifiedDate: GUIDE_VERIFIED_DATE,
    summary:
      'EPS-95 pensioners can submit Digital Life Certificates via UMANG/Jeevan Pramaan, IPPB, CSC, disbursing bank branches, or authorised EPFO Regional/District Offices.',
    requirementsNote:
      'Verify exact EPFO regional office instructions before visiting in person and retain the acknowledgement reference.',
    biometricWarning:
      'Do not share UAN passwords, OTPs, or Aadhaar biometrics outside official channels.',
    feeAndAvailabilityNote: 'Valid 12 months from last submission; confirm field office hours.',
  },
  {
    id: 'employer_trust_hr_desk',
    label: 'Employer / Superannuation Trust Physical or Portal Route',
    modeType: 'offline',
    isAssistedService: true,
    issuingAuthority: 'Concerned Employer Pension Cell / Registered Superannuation Fund Trust',
    applicablePeriod:
      'Varies by employer trust deed or annual trust circular; confirm directly with the administering trust.',
    sourceUrl: 'https://www.pfrda.org.in',
    sourceScopeNote:
      'Statutory regulator portal reference only — private, PSU, and autonomous employer trusts publish their own trust-specific forms and schedules. Confirm directly with your trust.',
    lastVerifiedDate: GUIDE_VERIFIED_DATE,
    summary:
      'Private, PSU, autonomous-body, or employer-administered pension trusts often use trust-specific physical forms, attestation rules, or dedicated portals separate from Central/State Jeevan Pramaan.',
    requirementsNote:
      'Do not assume Central DoPPW rules or Jeevan Pramaan apply to an employer-run trust. Obtain written confirmation of accepted formats and acknowledgement receipts.',
    biometricWarning:
      'Never provide bank login details or PINs to employer helpdesks or third-party vendors.',
    feeAndAvailabilityNote: 'Governed by trust deed; confirm directly with Employer Pension Cell.',
  },
]);

export const PENSION_PATHWAYS = Object.freeze([
  {
    id: 'central_civil',
    administrationCategory: 'central',
    pensionType: 'Central Government Civil Pension',
    issuingAuthority: 'Central Pension Accounting Office (CPAO) & DoPPW',
    applicablePeriod:
      'Standard window notified by DoPPW: 1 Nov–30 Nov (super-senior 80+ early window: 1 Oct–30 Nov). Confirm current-year circulars.',
    sourceUrl: 'https://cpao.nic.in',
    secondarySourceUrl: 'https://doppw.gov.in',
    sourceScopeNote: 'Official Central Civil pension portal reference.',
    lastVerifiedDate: GUIDE_VERIFIED_DATE,
    supportedChannelIds: [
      'jeevan_pramaan_face_auth',
      'jeevan_pramaan_biometric_device',
      'ippb_doorstep_dlc',
      'psb_alliance_doorstep',
      'csc_assisted_centre',
      'physical_bank_treasury_form',
    ],
    assistedAlternativesNote:
      'Officially documented assisted options include IPPB/India Post doorstep DLC, PSB Alliance Doorstep Banking, CSC counters, and physical submission at the pension disbursing bank branch.',
    statusCheckUrl: 'https://jeevanpramaan.gov.in/ppouser/login',
    escalationRoute: {
      level1: 'Pension Disbursing Bank Branch (request written receipt confirmation and PDA sync check)',
      level2: 'Central Pension Accounting Office (CPAO) / concerned Ministry Pay & Accounts Office',
      level3: 'CPENGRAMS — Centralized Pension Grievances Redress and Monitoring System (DoPPW, toll-free 1800-11-1960)',
      escalationUrl: 'https://pgportal.gov.in/pension',
    },
    authorityNote:
      'Central civil rules differ from State treasury and employer-trust rules. Always check the latest DoPPW circular for your cycle.',
  },
  {
    id: 'central_defence_sparsh',
    administrationCategory: 'central',
    pensionType: 'Defence Pension (Armed Forces / SPARSH)',
    issuingAuthority: 'PCDA (Pensions) Prayagraj / Defence Accounts Department (SPARSH)',
    applicablePeriod:
      'Annual identification cycle per SPARSH profile/notification. Confirm exact due month on the official SPARSH portal.',
    sourceUrl: 'https://sparsh.defencepension.gov.in',
    secondarySourceUrl: 'https://jeevanpramaan.gov.in',
    sourceScopeNote: 'Official Ministry of Defence SPARSH portal.',
    lastVerifiedDate: GUIDE_VERIFIED_DATE,
    supportedChannelIds: [
      'sparsh_portal_and_service_centre',
      'jeevan_pramaan_face_auth',
      'jeevan_pramaan_biometric_device',
      'ippb_doorstep_dlc',
      'psb_alliance_doorstep',
      'csc_assisted_centre',
      'physical_bank_treasury_form',
    ],
    assistedAlternativesNote:
      'Officially documented assisted options include SPARSH Service Centres, IPPB/India Post doorstep DLC, PSB Alliance Doorstep Banking, CSC counters, and bank branch assistance where applicable.',
    statusCheckUrl: 'https://sparsh.defencepension.gov.in',
    escalationRoute: {
      level1: 'Verify whether your pension is migrated to SPARSH or remains with a legacy bank/DPDO',
      level2: 'Raise a grievance or service request on SPARSH / authorised Service Centre with acknowledgement reference only',
      level3: 'CPENGRAMS (Ministry of Defence / DAD pension category)',
      escalationUrl: 'https://pgportal.gov.in/pension',
    },
    authorityNote:
      'A frequent cause of failed acknowledgement is selecting a legacy bank instead of SPARSH as the Pension Disbursing Agency during submission.',
  },
  {
    id: 'state_treasury',
    administrationCategory: 'state',
    pensionType: 'State / UT Government Civil & Police Pension',
    issuingAuthority: 'Concerned State / UT Treasury or Directorate of Accounts & Treasuries',
    applicablePeriod:
      'Varies by State/UT government circular and treasury calendar. Do not assume Central Government dates automatically apply.',
    sourceUrl: 'https://jeevanpramaan.gov.in',
    secondarySourceUrl: 'https://pgportal.gov.in',
    sourceScopeNote:
      'Portal reference only — confirms Jeevan Pramaan PDA onboarding. Confirm your specific State/UT Treasury circular and State grievance portal directly.',
    lastVerifiedDate: GUIDE_VERIFIED_DATE,
    supportedChannelIds: [
      'physical_bank_treasury_form',
      'jeevan_pramaan_face_auth',
      'jeevan_pramaan_biometric_device',
      'ippb_doorstep_dlc',
      'psb_alliance_doorstep',
      'csc_assisted_centre',
    ],
    assistedAlternativesNote:
      'Availability of IPPB doorstep DLC, PSB Alliance Doorstep Banking, CSC counters, or treasury helpdesks depends on whether your State/UT Treasury is onboarded. Confirm locally before relying on a digital channel.',
    statusCheckUrl: 'https://jeevanpramaan.gov.in/ppouser/login',
    escalationRoute: {
      level1: 'Concerned State/UT Pension Disbursing Bank Branch or Sub-Treasury Office',
      level2: 'District Treasury Officer / State Directorate of Pensions & Treasuries',
      level3: 'Official State/UT Pension Grievance Portal (or CPGRAMS where linked to your State; CPENGRAMS applies primarily to Central pensions)',
      escalationUrl: 'https://pgportal.gov.in',
    },
    authorityNote:
      'State/UT pensions are distinct from Central CPAO/SPARSH pensions. Verify onboarding status on Jeevan Pramaan and check your State Treasury circular.',
  },
  {
    id: 'employer_epfo_eps95',
    administrationCategory: 'employer',
    pensionType: 'EPFO Employees’ Pension Scheme (EPS-95)',
    issuingAuthority: 'Employees’ Provident Fund Organisation (EPFO)',
    applicablePeriod:
      'Rolling 12-month cycle from the date of your last Digital Life Certificate submission; confirm the exact validity date on your latest official acknowledgement.',
    sourceUrl: 'https://www.epfindia.gov.in',
    secondarySourceUrl: 'https://epfigms.gov.in',
    sourceScopeNote: 'Official EPFO statutory pension portal.',
    lastVerifiedDate: GUIDE_VERIFIED_DATE,
    supportedChannelIds: [
      'epfo_regional_and_umang',
      'jeevan_pramaan_face_auth',
      'jeevan_pramaan_biometric_device',
      'ippb_doorstep_dlc',
      'psb_alliance_doorstep',
      'csc_assisted_centre',
      'physical_bank_treasury_form',
    ],
    assistedAlternativesNote:
      'Assisted options include EPFO Regional/District Offices, IPPB doorstep DLC, PSB Alliance Doorstep Banking, and CSC counters where available.',
    statusCheckUrl: 'https://www.epfindia.gov.in',
    escalationRoute: {
      level1: 'Verify acknowledgement reference and disbursing bank branch details against EPFO records',
      level2: 'Concerned EPFO Regional Office Pension Section',
      level3: 'EPFiGMS — Official EPFO Grievance Management System (epfigms.gov.in)',
      escalationUrl: 'https://epfigms.gov.in/',
    },
    authorityNote:
      'EPS-95 is managed by EPFO rather than CPAO or State Treasuries. Confirm your exact EPS disbursing office before escalating.',
  },
  {
    id: 'employer_trust_corporate',
    administrationCategory: 'employer',
    pensionType: 'Employer / PSU / Superannuation Trust Pension',
    issuingAuthority: 'Concerned Employer Pension Cell or Registered Superannuation Trust',
    applicablePeriod:
      'Defined solely by the employer pension trust deed or annual circular. Confirm applicable window in writing with the trust.',
    sourceUrl: 'https://www.pfrda.org.in',
    secondarySourceUrl: 'https://www.epfindia.gov.in',
    sourceScopeNote:
      'General statutory pension regulator portal reference only — private/PSU employer trusts publish separate circulars and do NOT fall under DoPPW or CPENGRAMS. Confirm directly with your trust.',
    lastVerifiedDate: GUIDE_VERIFIED_DATE,
    supportedChannelIds: ['employer_trust_hr_desk', 'physical_bank_treasury_form'],
    assistedAlternativesNote:
      'Ask the employer HR/pension trust desk about in-person branch verification, postal physical certificates, or authorised attestation rules. Do not assume Jeevan Pramaan/IPPB/PSB Alliance applies unless explicitly confirmed by the trust.',
    statusCheckUrl: 'https://www.pfrda.org.in',
    escalationRoute: {
      level1: 'Employer Pension Cell / Superannuation Trust Administrator (retain dated email/receipt)',
      level2: 'Board of Trustees / Grievance Officer named in your trust handbook',
      level3: 'Confirm applicable statutory regulator or ombudsman directly from trust documentation (CPGRAMS applies only where a public-sector entity participates)',
      escalationUrl: 'https://pgportal.gov.in',
    },
    authorityNote:
      'Employer-administered schemes follow separate trust-deed rules from Central civil, Defence, State treasury, and EPFO EPS-95 pensions.',
  },
]);

export const FAILURE_SCENARIOS = Object.freeze([
  {
    id: 'failed_authentication',
    label: 'Failed authentication (face / fingerprint / iris / mismatch)',
    categoryLabel: 'Authentication failure',
    summary:
      'Digital verification failed because of lighting, worn fingerprints, scanner timeout, or agency/record mismatch.',
    checklist: [
      'Record only the date, channel used, and plain error message — never save biometric scans, OTPs, PINs, or screenshots containing personal identity numbers.',
      'Check lighting and camera distance for face authentication, or clean dry fingers and retry once using an official app/device.',
      'Confirm that the selected Pension Disbursing Agency (e.g., SPARSH vs. bank vs. State Treasury) matches your latest official pension order.',
      'If repeated attempts fail, switch to an officially documented assisted alternative (IPPB doorstep DLC, PSB Alliance Doorstep Banking, CSC counter, or physical life-certificate form at your disbursing bank/treasury).',
      'Ask the administering authority for written guidance on alternate attestation if the pensioner cannot complete biometrics.',
    ],
    recommendedChannelIds: [
      'ippb_doorstep_dlc',
      'psb_alliance_doorstep',
      'physical_bank_treasury_form',
      'csc_assisted_centre',
    ],
    escalationNote:
      'Share only the date, channel, and plain error text when contacting the disbursing authority or official helpdesk.',
    doNotPromiseNote:
      'Switching channels helps complete verification attempts, but only the administering authority confirms acceptance and payment processing.',
  },
  {
    id: 'offline_submission',
    label: 'Offline submission (paper form / postal / no internet)',
    categoryLabel: 'Offline submission',
    summary:
      'Submission was done on paper at a branch, treasury, employer desk, or by post, or you need to record details while offline.',
    checklist: [
      'Ensure you obtain a dated, stamped acknowledgement slip or official postal dispatch receipt from the counter or office.',
      'Record the submission date, acknowledgement reference number, channel used, and administering authority in your local log.',
      'Keep physical copies in a secure folder at home; never photograph or upload Aadhaar biometrics, PINs, or bank login details.',
      'Ask the receiving counter when the physical certificate is expected to be entered into their pension system and how to request written confirmation.',
      'Print these instructions for a caregiver or family helper if going offline or visiting a branch without mobile data.',
    ],
    recommendedChannelIds: [
      'physical_bank_treasury_form',
      'ippb_doorstep_dlc',
      'psb_alliance_doorstep',
      'employer_trust_hr_desk',
    ],
    escalationNote:
      'Bring your stamped acknowledgement slip copy (keep the original) when following up with the bank branch, treasury, or employer trust.',
    doNotPromiseNote:
      'A local offline record is for your tracking only; it does not submit or guarantee processing by the authority.',
  },
  {
    id: 'delayed_status_sync',
    label: 'Delayed status sync (submitted, but status not updated)',
    categoryLabel: 'Delayed status sync',
    summary:
      'You received an acknowledgement reference or Pramaan ID, but the disbursing bank, portal, SPARSH, or treasury still shows pending or not updated.',
    checklist: [
      'Do not immediately submit multiple duplicate certificates through unofficial agents.',
      'Confirm the submission date, acknowledgement reference, and channel you used match the correct administering authority.',
      'Check status directly on the official portal (for example, Jeevan Pramaan PPO user view, SPARSH, EPFO, or State Treasury portal) without entering credentials into third-party websites.',
      'Allow time for inter-agency sync as noted by the issuing authority, and contact the Pension Disbursing Authority in writing with only the submission date and acknowledgement reference if the status stays unchanged.',
      'Record the written follow-up date and grievance/ticket number before escalating through your exact administering authority route.',
    ],
    recommendedChannelIds: [
      'physical_bank_treasury_form',
      'sparsh_portal_and_service_centre',
      'epfo_regional_and_umang',
    ],
    escalationNote:
      'Escalate through the exact competent authority: CPENGRAMS for Central/Defence, State Treasury/State Portal for State/UT, EPFiGMS for EPFO EPS-95, or Trust Grievance Officer for Employer plans.',
    doNotPromiseNote:
      'Portal acknowledgement does not guarantee uninterrupted payment. Confirm acceptance directly with the disbursing authority.',
  },
  {
    id: 'pension_authority_change',
    label: 'Pension authority changed / migrated (e.g., bank to SPARSH or treasury transfer)',
    categoryLabel: 'Authority change / migration',
    summary:
      'Your pension was migrated or transferred between agencies (for example, bank to SPARSH, one bank/treasury to another, or employer trust to statutory fund), causing routing or acknowledgement mismatches.',
    checklist: [
      'Pause resubmitting under the old disbursing authority until you confirm which authority currently administers your pension.',
      'Compare your latest official migration or transfer letter against the authority selected during life-certificate submission.',
      'Record both the previous authority name and the new authority name (no account numbers, PINs, or login credentials) along with any failure message.',
      'If a certificate was submitted to the outgoing authority after transfer, ask both the outgoing and incoming authorities in writing whether a fresh submission is required.',
      'Use the incoming authority’s official channel and save the new acknowledgement reference separately.',
    ],
    recommendedChannelIds: [
      'sparsh_portal_and_service_centre',
      'physical_bank_treasury_form',
      'epfo_regional_and_umang',
    ],
    escalationNote:
      'Include the transfer/migration notice date (never full identity or bank credentials) when asking the incoming authority to reconcile your status.',
    doNotPromiseNote:
      'This guide cannot verify migration status or transfer completion; confirm directly with both outgoing and incoming authorities.',
  },
  {
    id: 'deceased_pensioner',
    label: 'Deceased-pensioner case (separate death-notification guidance)',
    categoryLabel: 'Separate deceased-pensioner guidance',
    summary:
      'A life certificate must NEVER be submitted for a deceased pensioner. Use the separate death-notification and authority-guidance workflow below.',
    checklist: [
      'Stop any pending life-certificate renewal or doorstep visit immediately — life certificates apply strictly to living pensioners.',
      'Notify the administering authority (bank branch, SPARSH/DPDO, State Treasury, EPFO Regional Office, or Employer Pension Trust) in writing about the pensioner’s passing through its official channel.',
      'Keep an official record of the notification date, office name, and written acknowledgement reference (never enter biometrics, OTPs, PINs, or bank login details).',
      'Ask the administering authority which separate forms and official documents apply to pension cessation, final dues settlement, or potential family-pension review.',
      'Do not assume family-pension eligibility or payment continuation; wait for written confirmation from the competent authority.',
    ],
    recommendedChannelIds: ['physical_bank_treasury_form', 'employer_trust_hr_desk'],
    escalationNote:
      'This is NOT a life-certificate failure recovery path. Contact the competent authority directly for official bereavement and family-pension procedures.',
    doNotPromiseNote:
      'This guide never infers eligibility for family pension, survivor benefits, or arrears, and never confirms cessation dates or payouts.',
  },
]);

export const DECEASED_PENSIONER_GUIDANCE = Object.freeze({
  heading: 'Separate Guidance: Deceased Pensioner Cases',
  urgentWarning:
    'Do not submit a life certificate (digital, assisted, or physical) for a pensioner who has passed away. A life certificate certifies that the pensioner is alive.',
  issuingAuthority:
    'Competent Pension Disbursing Authority (Bank / Treasury / SPARSH / EPFO / Employer Trust)',
  applicablePeriod:
    'Notify the administering authority promptly according to the authority’s official instructions.',
  sourceUrl: 'https://doppw.gov.in',
  sourceScopeNote:
    'Central pension policy portal reference; State treasuries, EPFO, and employer trusts publish separate bereavement notification procedures.',
  lastVerifiedDate: GUIDE_VERIFIED_DATE,
  steps: [
    {
      step: 1,
      title: 'Stop life-certificate attempts immediately',
      detail:
        'Cancel any scheduled doorstep visit, CSC booking, or branch renewal appointment meant for a life certificate.',
    },
    {
      step: 2,
      title: 'Identify the correct administering authority',
      detail:
        'Check whether the pension was Central Civil (CPAO/bank), Defence (SPARSH/PCDA), State/UT Treasury, EPFO (EPS-95), or an Employer/Superannuation Trust.',
    },
    {
      step: 3,
      title: 'Submit formal death notification through the official counter or portal',
      detail:
        'Follow the authority’s published procedure and retain a dated, stamped acknowledgement reference. Do not share bank PINs, OTPs, or login passwords.',
    },
    {
      step: 4,
      title: 'Request written guidance on next administrative steps',
      detail:
        'Ask the authority directly about pension-cessation confirmation, any adjustment/recovery statement, and separate procedures for family-pension inquiry where applicable.',
    },
    {
      step: 5,
      title: 'Keep sensitive data private',
      detail:
        'Do not store Aadhaar numbers, biometrics, bank login credentials, or scanned certificates inside this browser guide.',
    },
  ],
  disclaimer:
    'Civic Help Setu does not determine family-pension eligibility, does not notify any authority on your behalf, and cannot promise payouts or timelines.',
});

export const TROUBLESHOOTING_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'confirm_authority_category',
    label: 'Confirm whether the pension is Central, State/UT, or Employer/Fund-administered.',
  },
  {
    id: 'verify_period_and_source',
    label: 'Check the applicable submission period on the latest official circular or portal URL.',
  },
  {
    id: 'record_ack_without_biometrics',
    label:
      'Record submission date, acknowledgement reference, channel, and failure message without storing biometric data, OTPs, PINs, or bank logins.',
  },
  {
    id: 'check_authority_change',
    label:
      'Check whether the pension authority recently changed (for example, migration to SPARSH or a new treasury/bank).',
  },
  {
    id: 'try_assisted_option',
    label:
      'If digital authentication failed, confirm an officially documented assisted alternative (IPPB doorstep, PSB Alliance doorstep, CSC, or physical branch/treasury form).',
  },
  {
    id: 'confirm_not_deceased_case',
    label: 'Confirm this is for a living pensioner (use the separate deceased-pensioner guidance otherwise).',
  },
  {
    id: 'document_escalation_step',
    label: 'Save the written follow-up date and official escalation route if status remains un-updated.',
  },
]);
