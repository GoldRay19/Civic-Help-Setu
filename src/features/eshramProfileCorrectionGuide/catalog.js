/**
 * @file catalog.js
 * @description Grounded data catalog for Issue #3304:
 * Unorganised-Worker eShram Profile Correction and Record-Safety Guide.
 *
 * Guardrails:
 * - Never collects, stores, or asks for OTPs, Aadhaar numbers, full 12-digit UANs,
 *   passwords, bank account numbers, or identity documents.
 * - Clarifies that e-Shram UAN registration or profile correction alone does NOT
 *   guarantee any specific scheme benefit, cash payout, pension, or State welfare-board enrolment.
 * - Explicitly prevents duplicating e-Shram registration or confusing e-Shram NDUW
 *   updates with State Gig/Platform Worker Welfare Board registrations.
 * - Official portal records (`isIllustrativeDemo: false`) link strictly to HTTPS URLs
 *   on allowlisted `.gov.in` / `.nic.in` / `.org.in` domains.
 */

export const CATALOG_REFERENCE_DATE = '2026-12-27';

export const FRESHNESS_THRESHOLDS = Object.freeze({
  agingDays: 90,
  staleDays: 180,
});

export const ALLOWED_AUTHORITY_HOSTS = Object.freeze([
  'eshram.gov.in',
  'register.eshram.gov.in',
  'gms.eshram.gov.in',
  'labour.gov.in',
  'clc.gov.in',
  'web.umang.gov.in',
  'csc.gov.in',
  'myaadhaar.uidai.gov.in',
  'uidai.gov.in',
  'npci.org.in',
  'pgportal.gov.in',
  'epfindia.gov.in',
  'esic.gov.in',
  'labour.rajasthan.gov.in',
  'jankalyan.rajasthan.gov.in',
  'sevasindhu.karnataka.gov.in',
  'labour.karnataka.gov.in',
  'tnuwwb.tn.gov.in',
  'labour.tn.gov.in',
  'nalsa.gov.in',
  'cybercrime.gov.in',
  'pib.gov.in',
  'indiacode.nic.in',
]);

export const PROVENANCE_TYPES = Object.freeze({
  OFFICIAL_PORTAL: 'official_portal',
  ILLUSTRATIVE_DEMO: 'illustrative_demo',
});

export const NO_BENEFIT_GUARANTEE_GUARDRAIL =
  'No Benefit Guarantee & No Duplicate Registration: Obtaining or updating an e-Shram 12-digit Universal Account Number (UAN) adds or corrects your record in the National Database of Unorganised Workers (NDUW). Registration or profile correction alone does NOT guarantee any monthly cash transfer, automatic pension, free insurance payout, or State welfare-board benefit — every scheme requires meeting separate statutory eligibility rules and separate enrolment or contribution terms. Civic Help Setu never asks for OTPs or full identity numbers, never connects to government servers, and never submits official updates.';

export const RECORD_SAFETY_URGENT_CALLOUT = Object.freeze({
  title: 'Record-Safety Rules & Official Support Helplines (Never Share OTPs or Full IDs)',
  numbers: [
    '14434 / 1800-889-6811 (Official e-Shram Toll-Free Helpline — Ministry of Labour & Employment, 9 AM–6 PM daily)',
    '1947 (UIDAI Aadhaar Helpline — check Aadhaar update status without sharing OTPs)',
    '1930 (National Cyber Crime Helpline — report fake e-Shram update websites, agent fees, or OTP phishing)',
    '15100 (NALSA Free Legal Aid Helpline — welfare exclusion disputes or board grievance support)',
  ],
  instruction:
    'Self-registration and online profile updates on register.eshram.gov.in / eshram.gov.in cost ₹0. Never enter your 12-digit Aadhaar, full 12-digit UAN, OTP, password, or bank account number into third-party sites or this guide.',
});

export const WORKER_WORK_PROFILES = Object.freeze([
  {
    id: 'unorganised_general',
    label: 'Unorganised Worker (Construction, Domestic, Street Vendor, Agriculture, Home-Based)',
    summary:
      'Maintains one central e-Shram UAN under NDUW and separately tracks any applicable State BOCW or Unorganised Welfare Board membership.',
  },
  {
    id: 'platform_gig_worker',
    label: 'App-Based Gig / Platform Worker (Delivery, Ride-Hailing, Logistics, Home Services)',
    summary:
      'May already have an e-Shram UAN seeded via the Platform Aggregator Module AND may hold or apply for a separate State Gig-Worker Welfare Board ID — never create duplicate registrations on either portal.',
  },
  {
    id: 'mixed_migrant_worker',
    label: 'Inter-State Migrant or Mixed Gig + Offline Worker',
    summary:
      'Keeps permanent Aadhaar address separate from current work-location address on e-Shram while checking destination/home State welfare-board residency rules separately.',
  },
  {
    id: 'unsure_aggregator_onboarded',
    label: 'Unsure Whether Already Registered (Camp / CSC / Aggregator App)',
    summary:
      'Check "Already Registered -> Update Profile / Know Your UAN" on register.eshram.gov.in or call 14434 before attempting any new registration.',
  },
]);

export const STATE_WELFARE_CONTEXTS = Object.freeze([
  {
    id: 'central_only',
    name: 'All India / Checking Central e-Shram NDUW First',
    boardName: 'Central e-Shram Portal (Ministry of Labour & Employment)',
    boardPortalLabel: 'e-Shram Official Portal',
    boardPortalUrl: 'https://eshram.gov.in/',
    secondaryLabel: 'Code on Social Security, 2020 (India Code)',
    secondaryUrl: 'https://www.indiacode.nic.in/bitstream/123456789/16823/1/a2020-36.pdf',
    separationRule:
      'e-Shram is a single national NDUW database managed by MoLE. State gig-worker or unorganised welfare boards are separate statutory bodies; updating e-Shram does not create or replace a State board record.',
    isFallback: false,
  },
  {
    id: 'rajasthan',
    name: 'Rajasthan (Platform Based Gig Workers Welfare Board)',
    boardName: 'Rajasthan Platform Based Gig Workers Welfare Board (Jan Kalyan / Labour Dept)',
    boardPortalLabel: 'Rajasthan Jan Kalyan Portal',
    boardPortalUrl: 'https://jankalyan.rajasthan.gov.in/',
    secondaryLabel: 'Rajasthan Labour Department',
    secondaryUrl: 'https://labour.rajasthan.gov.in/',
    separationRule:
      'Rajasthan enacted a separate state gig-worker framework. Correcting your central e-Shram profile on register.eshram.gov.in does NOT automatically update or duplicate a Rajasthan Welfare Board ID — maintain your single e-Shram UAN and check Rajasthan Jan Kalyan separately.',
    isFallback: false,
  },
  {
    id: 'karnataka',
    name: 'Karnataka (State Unorganised Workers Social Security Board / Seva Sindhu)',
    boardName: 'Karnataka State Unorganised Workers Social Security Board',
    boardPortalLabel: 'Seva Sindhu Karnataka Portal',
    boardPortalUrl: 'https://sevasindhu.karnataka.gov.in/',
    secondaryLabel: 'Karnataka Labour Department',
    secondaryUrl: 'https://labour.karnataka.gov.in/',
    separationRule:
      'Karnataka gig-worker insurance and unorganised board registrations run through Seva Sindhu / state notifications separately from central e-Shram updates. Never open a second e-Shram account to fix a Karnataka board record.',
    isFallback: false,
  },
  {
    id: 'tamil_nadu',
    name: 'Tamil Nadu (Tamil Nadu Unorganised Workers Welfare Board — TNUWWB)',
    boardName: 'Tamil Nadu Unorganised Workers Welfare Board (TNUWWB)',
    boardPortalLabel: 'TNUWWB Registration & Welfare Portal',
    boardPortalUrl: 'https://www.tnuwwb.tn.gov.in/',
    secondaryLabel: 'Tamil Nadu Labour Department',
    secondaryUrl: 'https://labour.tn.gov.in/',
    separationRule:
      'TNUWWB registration (including separate state platform-worker welfare applications) is administered by Tamil Nadu separately from MoLE e-Shram. Update e-Shram on register.eshram.gov.in and TNUWWB records directly on tnuwwb.tn.gov.in without duplicating either.',
    isFallback: false,
  },
  {
    id: 'other_state_ut',
    name: 'Other State / UT (Verify Official State Labour Department Directly)',
    boardName: 'Respective State / UT Labour Department & Welfare Board Directory',
    boardPortalLabel: 'CLC State Labour Departments Directory',
    boardPortalUrl: 'https://clc.gov.in/state-labour-departments/',
    secondaryLabel: 'Ministry of Labour & Employment',
    secondaryUrl: 'https://labour.gov.in/',
    separationRule:
      'Never substitute another State’s welfare-board portal. Confirm directly with your State/UT Labour Department whether a notified gig or unorganised worker welfare board exists, and keep your single central e-Shram UAN updated separately on register.eshram.gov.in.',
    isFallback: true,
  },
]);

export const CORRECTION_CHANNELS = Object.freeze([
  {
    id: 'eshram_self_portal',
    name: 'e-Shram Self-Service Portal ("Already Registered -> Update Profile")',
    url: 'https://register.eshram.gov.in/',
    authMethod: 'Aadhaar-linked mobile OTP (free self-service)',
    feeRule: '₹0 (Completely free online self-service)',
    canUpdate: [
      'Current / migrant residential address & state/district',
      'Bank account number & IFSC code',
      'Primary & secondary occupation (NCO codes, including gig/platform roles) & skills',
      'Educational qualification, marital/nominee details & income slab',
      'Re-syncing Aadhaar demographic fields via "Update e-KYC Information" after a UIDAI update',
    ],
    cannotFixAlone: [
      'Cannot override locked Aadhaar Name, DOB, or Gender directly unless UIDAI is updated first',
      'Cannot log in if your Aadhaar-linked mobile number is inactive/lost',
    ],
    safetyRule:
      'Verify the address bar reads register.eshram.gov.in or eshram.gov.in before entering an OTP on the official site. Never share that OTP with any helper or website.',
  },
  {
    id: 'umang_portal',
    name: 'UMANG Official Portal / App (e-Shram Services)',
    url: 'https://web.umang.gov.in/',
    authMethod: 'UMANG login + Aadhaar-linked mobile OTP',
    feeRule: '₹0 (Official MeitY citizen app/web portal)',
    canUpdate: [
      'Access e-Shram profile update and download existing UAN card on mobile',
      'Check basic registration details without creating a duplicate account',
    ],
    cannotFixAlone: [
      'Same UIDAI e-KYC lock applies to Name, DOB, Gender, and inactive Aadhaar-linked SIMs',
    ],
    safetyRule:
      'Use only the verified UMANG portal/app; never download APK files sent over messaging chats.',
  },
  {
    id: 'csc_assisted',
    name: 'Common Service Centre (CSC) / State Seva Kendra Assisted Biometric Route',
    url: 'https://csc.gov.in/',
    authMethod: 'Biometric fingerprint / iris authentication at physical centre',
    feeRule: 'New e-Shram registration is ₹0 to the worker (MoLE reimburses CSC). For profile updates at CSC, ask for an official receipt and confirm the prescribed government fee.',
    canUpdate: [
      'Profile updates when the worker lacks a smartphone or Aadhaar-linked mobile OTP fails',
      'Downloading / printing existing e-Shram UAN card via biometric e-KYC',
    ],
    cannotFixAlone: [
      'Cannot manually edit Aadhaar demographic fields that mismatch UIDAI',
      'Cannot bypass statutory EPFO / ESIC / income-tax exclusions',
    ],
    safetyRule:
      'Do not leave copies of Aadhaar, bank passbooks, or signed blank forms behind. Always verify the updated UAN card printout before leaving.',
  },
  {
    id: 'uidai_myaadhaar',
    name: 'UIDAI myAadhaar Portal & Aadhaar Seva Kendra (Upstream Identity Fix)',
    url: 'https://myaadhaar.uidai.gov.in/',
    authMethod: 'OTP (address/document updates when mobile is linked) or in-person biometric visit at ASK (mobile linking, name/DOB/gender)',
    feeRule: 'Standard UIDAI prescribed fee at Aadhaar Seva Kendra / online portal (check myaadhaar.uidai.gov.in)',
    canUpdate: [
      'Correcting Name spelling, Date of Birth, or Gender in UIDAI records',
      'Linking or updating an Aadhaar-registered mobile number at an Aadhaar Seva Kendra',
      'Updating permanent Aadhaar address',
    ],
    cannotFixAlone: [
      'Updating UIDAI alone does not refresh your e-Shram card until you return to register.eshram.gov.in and run "Update e-KYC Information"',
    ],
    safetyRule:
      'Collect your UIDAI Update Request Number (URN) slip safely; never post full Aadhaar or URN receipts publicly.',
  },
  {
    id: 'npci_bank_seeding',
    name: 'Bank Branch & NPCI Aadhaar DBT Seeding Check',
    url: 'https://myaadhaar.uidai.gov.in/bank-seeding-status',
    authMethod: 'Check active DBT bank mapping via UIDAI/NPCI; submit Aadhaar DBT consent at bank branch',
    feeRule: '₹0 at your bank branch / UIDAI mapper check',
    canUpdate: [
      'Verify whether your bank account is actively seeded on the NPCI mapper for Direct Benefit Transfers (DBT)',
      'Switch DBT mapping from a closed/dormant account to your active bank account',
    ],
    cannotFixAlone: [
      'Does not automatically update the bank number displayed on e-Shram — update both bank NPCI seeding and e-Shram Bank Details',
    ],
    safetyRule:
      'Never share ATM PINs, net-banking passwords, CVV, or bank OTPs to "activate DBT" over phone calls.',
  },
]);

export const MISMATCH_CATEGORIES = Object.freeze([
  {
    id: 'aadhaar_demographic',
    title: 'Name Spelling, Date of Birth, or Gender Mismatch (Aadhaar e-KYC Lock)',
    symptom:
      'e-Shram displays an older/misspelled name, wrong DOB, or wrong gender and blocks manual editing inside the e-Shram form.',
    rootCause:
      'e-Shram fetches core demographic fields directly from UIDAI via Aadhaar e-KYC; those fields are locked against arbitrary manual edits.',
    primaryChannelId: 'uidai_myaadhaar',
    followUpChannelId: 'eshram_self_portal',
    selfServicePossible: false,
    upstreamDependency: 'Must update UIDAI Aadhaar record first, wait for sync, then click "Update e-KYC Information" on register.eshram.gov.in.',
    steps: [
      'Compare your e-Shram card summary with your current Aadhaar card (do not enter your Aadhaar number here).',
      'Update the misspelled name, DOB, or gender on UIDAI (myaadhaar.uidai.gov.in or an Aadhaar Seva Kendra with valid proof).',
      'Once UIDAI confirms the update, log into register.eshram.gov.in ("Already Registered -> Update Profile") and run "Update e-KYC Information" to pull fresh UIDAI data.',
      'If you also hold a State Gig/Unorganised Welfare Board ID, verify whether that State portal needs a matching demographic update separately.',
    ],
    duplicationWarning:
      'Do NOT try registering a second time with an alternate ID or family member’s Aadhaar to "fix" a name spelling.',
  },
  {
    id: 'mobile_lost_unlinked',
    title: 'Aadhaar-Linked Mobile Number Changed, Lost, or OTP Not Arriving',
    symptom:
      'Cannot log into register.eshram.gov.in because the OTP goes to an old SIM, or your Aadhaar has no linked mobile number.',
    rootCause:
      'Self-service e-Shram login relies on Aadhaar-linked mobile OTP; an inactive SIM prevents online self-service updates.',
    primaryChannelId: 'csc_assisted',
    followUpChannelId: 'uidai_myaadhaar',
    selfServicePossible: false,
    upstreamDependency: 'Immediate workaround via CSC biometric authentication; permanent fix via Aadhaar Seva Kendra mobile-number update.',
    steps: [
      'For urgent updates or card download without OTP, visit an authorised Common Service Centre (CSC) / State Seva Kendra for biometric e-KYC.',
      'For long-term self-service control, visit an Aadhaar Seva Kendra / authorised bank-post counter to link your active mobile number to Aadhaar via biometrics.',
      'After UIDAI links your new number, use register.eshram.gov.in ("Update Profile") to update your contact number inside e-Shram as well.',
    ],
    duplicationWarning:
      'Never register a second e-Shram profile using a relative’s phone/Aadhaar because you lost your old SIM.',
  },
  {
    id: 'already_registered_duplicate',
    title: '"This Aadhaar Is Already Registered" / Aggregator-Created UAN Conflict',
    symptom:
      'Portal shows "Already Registered" when attempting new registration, or your delivery/ride platform onboarded you via the e-Shram Aggregator Module.',
    rootCause:
      'Each eligible worker holds only one permanent 12-digit e-Shram UAN. An earlier CSC camp, self-session, or platform aggregator API feed already generated your UAN.',
    primaryChannelId: 'eshram_self_portal',
    followUpChannelId: 'csc_assisted',
    selfServicePossible: true,
    upstreamDependency: 'Use "Already Registered -> Update Profile / Know Your UAN" instead of creating a new record.',
    steps: [
      'Stop any new-registration flow immediately once you see "Already Registered".',
      'Open register.eshram.gov.in -> "Already Registered -> Update Profile" (or "Know Your UAN") using your Aadhaar-linked mobile OTP or CSC biometrics.',
      'Review the existing profile fields (NCO occupation, current address, bank details) and update them in place so your permanent 12-digit UAN stays single and accurate.',
      'If an aggregator registered incorrect occupation or contact fields, update your e-Shram profile directly and raise a ticket on gms.eshram.gov.in if blocked.',
    ],
    duplicationWarning:
      'Creating a duplicate registration or mixing up your e-Shram UAN with a separate State Gig Welfare Board portal causes record rejection and missed welfare mapping.',
  },
  {
    id: 'bank_ifsc_npci_dbt',
    title: 'Bank Account, Merged IFSC, or NPCI DBT Aadhaar-Seeding Mismatch',
    symptom:
      'Bank account closed, IFSC changed after bank merger, account holder name mismatches, or DBT transfers fail despite updating bank details on e-Shram.',
    rootCause:
      'Updating account/IFSC inside e-Shram does not automatically enable NPCI Aadhaar DBT seeding; only one bank account can be actively DBT-mapped on the NPCI mapper.',
    primaryChannelId: 'eshram_self_portal',
    followUpChannelId: 'npci_bank_seeding',
    selfServicePossible: true,
    upstreamDependency: 'Must confirm BOTH e-Shram Bank Details AND active NPCI Aadhaar DBT mapping at your bank branch.',
    steps: [
      'Confirm your active bank account’s current IFSC code and verify the account holder name matches your Aadhaar record.',
      'Log into register.eshram.gov.in -> "Already Registered -> Update Profile" -> "Bank Account Details" to save the active account and IFSC.',
      'Check your NPCI DBT mapping status via myaadhaar.uidai.gov.in/bank-seeding-status or npci.org.in.',
      'If DBT seeding is inactive or mapped to an old bank, submit an Aadhaar DBT Seeding consent request at your active bank branch.',
    ],
    duplicationWarning:
      'Remember: updating your bank account on e-Shram does not automatically update bank details saved on a separate State Gig/BOCW Welfare Board.',
  },
  {
    id: 'occupation_nco_gig_tag',
    title: 'Occupation (NCO Code) or Gig / Platform Category Mismatch',
    symptom:
      'Profile lists a generic or outdated trade instead of your real gig/platform, delivery, driving, domestic, or construction NCO-2015 occupation code.',
    rootCause:
      'Workers or camps often pick an inaccurate NCO code, or confuse selecting "Platform Worker" in e-Shram with joining a State Gig-Worker Welfare Board.',
    primaryChannelId: 'eshram_self_portal',
    followUpChannelId: 'csc_assisted',
    selfServicePossible: true,
    upstreamDependency: 'Update NCO occupation in e-Shram AND verify State Gig/BOCW Welfare Board membership separately if applicable in your state.',
    steps: [
      'Look up your primary and secondary work roles (for example, parcel/food delivery, app-based cab/auto driving, construction trade, domestic work) in the e-Shram NCO selector.',
      'Update "Occupation & Skills" on register.eshram.gov.in -> "Already Registered -> Update Profile".',
      'Check whether your state has an active State Gig/Unorganised Welfare Board; if yes, keep that State registration separate and do not create a duplicate e-Shram UAN.',
    ],
    duplicationWarning:
      'Selecting a gig/platform NCO code in e-Shram does NOT automatically enrol you into Rajasthan, Karnataka, Tamil Nadu, or other State welfare boards.',
  },
  {
    id: 'current_migrant_address',
    title: 'Current Work-Location Address Outdated (Inter-State Migrant Worker)',
    symptom:
      'Permanent Aadhaar address is in your home state, while your current residence or work city/district changed.',
    rootCause:
      'Workers skip updating Current Address after migrating, or assume they must change their permanent Aadhaar address before updating e-Shram.',
    primaryChannelId: 'eshram_self_portal',
    followUpChannelId: 'umang_portal',
    selfServicePossible: true,
    upstreamDependency: 'e-Shram allows updating Current Residential Address independently of Permanent Aadhaar Address.',
    steps: [
      'Keep your permanent address intact if your family home has not changed.',
      'Log into register.eshram.gov.in (or UMANG) -> "Already Registered -> Update Profile" -> "Address" and update only your Current State / District / Work Location.',
      'Check your work state’s Labour Department separately to see if local migrant or welfare-board benefits require separate state residency/portal registration.',
    ],
    duplicationWarning:
      'Moving to a new state does NOT require or allow a second e-Shram UAN — your 12-digit UAN is portable across India.',
  },
  {
    id: 'welfare_board_confusion',
    title: 'Confusion Between e-Shram UAN and State Gig-Worker / BOCW Welfare Board',
    symptom:
      'Unsure whether fixing e-Shram updates your State Gig/Platform Welfare Board or BOCW card, or prompted by someone to register twice.',
    rootCause:
      'e-Shram (NDUW) is a Central Ministry of Labour & Employment registry; State Gig/Unorganised/BOCW Welfare Boards are distinct statutory state portals.',
    primaryChannelId: 'eshram_self_portal',
    followUpChannelId: 'csc_assisted',
    selfServicePossible: true,
    upstreamDependency: 'Maintain ONE central e-Shram UAN and ONE separate State Welfare Board registration (where notified) without duplicating either.',
    steps: [
      'Check whether your correction belongs to your national e-Shram UAN (register.eshram.gov.in) or to a State board portal (such as Rajasthan Jan Kalyan, Karnataka Seva Sindhu, or TNUWWB).',
      'Update e-Shram details strictly through register.eshram.gov.in / CSC / UMANG.',
      'Update State Welfare Board details strictly through your State Board’s official portal — never submit a second application as a "new worker" to fix a mismatch.',
    ],
    duplicationWarning:
      'Holding an e-Shram UAN and a State Welfare Board ID are NOT duplicates of each other — duplicating the SAME portal’s registration is what creates record conflicts.',
  },
  {
    id: 'epfo_esic_biometric_block',
    title: 'EPFO / ESIC / Taxpayer Exclusion Flag or CSC Biometric Failure',
    symptom:
      'Registration or update flags EPFO/ESIC coverage, or worn/dry fingerprints repeatedly fail biometric verification at a CSC.',
    rootCause:
      'Income-tax payers and active EPFO/ESIC members are legally excluded from e-Shram under NDUW rules; manual labour can also degrade fingerprint scans.',
    primaryChannelId: 'csc_assisted',
    followUpChannelId: 'uidai_myaadhaar',
    selfServicePossible: false,
    upstreamDependency: 'Verify actual EPF/ESIC status at epfindia.gov.in / esic.gov.in; for biometric failures, try iris scan at CSC or link mobile at ASK.',
    steps: [
      'If an exclusion flag appears, check your actual EPF UAN / ESIC status on epfindia.gov.in or esic.gov.in. If you are currently covered by EPFO/ESIC or pay income tax, you are ineligible for e-Shram.',
      'If your former employer closed or misreported an EPF/ESIC record and you are now an eligible unorganised worker, confirm exit dates on EPFO/ESIC portals and raise an e-Shram GMS ticket (gms.eshram.gov.in) with non-sensitive facts.',
      'If CSC fingerprint scanning fails due to worn ridges, clean hands/scanner, request iris authentication if available at the CSC, or link your mobile number at an Aadhaar Seva Kendra so you can use OTP self-service.',
    ],
    duplicationWarning:
      'Never submit false self-declarations to bypass EPFO/ESIC exclusion rules; ineligible records can be deactivated and benefits recovered.',
  },
]);

export const BENEFIT_MYTH_VS_REALITY = Object.freeze([
  {
    id: 'cash_myth',
    myth: 'Myth: Getting or updating an e-Shram card guarantees ₹1,000–₹3,000 monthly cash or automatic pension.',
    reality:
      'Reality: e-Shram is a National Database of Unorganised Workers (NDUW). Registration or profile correction alone does NOT pay automatic monthly cash or pension.',
  },
  {
    id: 'separate_scheme_rules',
    myth: 'Myth: Having a corrected e-Shram UAN automatically enrols me in PM-SYM, AB-PMJAY, or State Gig Welfare cash benefits.',
    reality:
      'Reality: Each central or state scheme (PM-SYM pension contributions, PMSBY accidental insurance, AB-PMJAY, State Gig/BOCW boards) enforces its own statutory age, occupation, income, and separate enrolment rules.',
  },
  {
    id: 'state_board_merge',
    myth: 'Myth: Updating my e-Shram profile also updates or replaces my State Gig-Worker / BOCW Welfare Board registration.',
    reality:
      'Reality: State Welfare Boards are separate statutory registries. Keep ONE e-Shram UAN and ONE State board registration (where applicable) updated on their respective official portals without duplicating either.',
  },
  {
    id: 'agent_fee_myth',
    myth: 'Myth: I must pay private agents or share my Aadhaar OTP on WhatsApp links to fix a profile error.',
    reality:
      'Reality: Self-service updates on register.eshram.gov.in are 100% free (₹0). Never share OTPs, passwords, biometrics, or full identity numbers with intermediaries or unofficial websites.',
  },
]);

export const SELF_CHECK_ITEMS = Object.freeze([
  {
    id: 'sc-no-otp-full-id',
    stage: '1. Record-Safety & Anti-Duplication (No OTP / Full ID Entry)',
    label: 'Confirm you are NOT entering OTPs, passwords, 12-digit Aadhaar, or full 12-digit UAN here or on unverified links',
    detail:
      'This self-check works purely from non-sensitive category selections. Use only masked tags locally (e.g., "UAN-last4-XXXX") and verify official URLs end in eshram.gov.in, uidai.gov.in, csc.gov.in, or official state .gov.in portals.',
    officialUrl: 'https://eshram.gov.in/',
    officialLabel: 'e-Shram Official Portal',
  },
  {
    id: 'sc-single-uan-check',
    stage: '1. Record-Safety & Anti-Duplication (No OTP / Full ID Entry)',
    label: 'Check whether an e-Shram UAN already exists before starting any new registration',
    detail:
      'If you previously visited a camp/CSC or worked on a digital platform integrated with the e-Shram Aggregator Module, use "Already Registered -> Update Profile / Know Your UAN" instead of creating a duplicate.',
    officialUrl: 'https://register.eshram.gov.in/',
    officialLabel: 'register.eshram.gov.in',
  },
  {
    id: 'sc-gig-board-separation',
    stage: '1. Record-Safety & Anti-Duplication (No OTP / Full ID Entry)',
    label: 'Separate your central e-Shram UAN correction from your State Gig-Worker / BOCW Welfare Board record',
    detail:
      'Do not duplicate a State Welfare Board registration while fixing e-Shram, and do not create a second e-Shram UAN to fix a State board mismatch.',
    officialUrl: 'https://clc.gov.in/state-labour-departments/',
    officialLabel: 'State Labour Departments Directory',
  },
  {
    id: 'sc-uidai-lock-check',
    stage: '2. Mismatch Classification & Upstream Prerequisites',
    label: 'Check if the mismatch is a locked Aadhaar demographic field (Name, DOB, Gender)',
    detail:
      'If Aadhaar itself has the wrong name, DOB, or gender, fix it on UIDAI myAadhaar / Aadhaar Seva Kendra first, then run "Update e-KYC Information" inside e-Shram.',
    officialUrl: 'https://myaadhaar.uidai.gov.in/',
    officialLabel: 'UIDAI myAadhaar Portal',
  },
  {
    id: 'sc-mobile-otp-access',
    stage: '2. Mismatch Classification & Upstream Prerequisites',
    label: 'Verify whether your Aadhaar-linked mobile number is active for self-service OTP',
    detail:
      'If your SIM changed or no mobile is linked to Aadhaar, use an authorised CSC biometric update or visit an Aadhaar Seva Kendra rather than paying informal agents.',
    officialUrl: 'https://csc.gov.in/',
    officialLabel: 'Common Service Centres (CSC)',
  },
  {
    id: 'sc-bank-npci-check',
    stage: '2. Mismatch Classification & Upstream Prerequisites',
    label: 'Verify BOTH e-Shram bank/IFSC details AND active NPCI Aadhaar DBT seeding status',
    detail:
      'Editing your bank number in e-Shram alone does not activate NPCI DBT mapping; confirm your preferred bank account is actively DBT-seeded.',
    officialUrl: 'https://myaadhaar.uidai.gov.in/bank-seeding-status',
    officialLabel: 'Check Bank Seeding Status (UIDAI)',
  },
  {
    id: 'sc-nco-occupation-check',
    stage: '2. Mismatch Classification & Upstream Prerequisites',
    label: 'Verify primary/secondary NCO occupation code and current migrant work address',
    detail:
      'Update changed gig/platform trades or migrant current city/district inside e-Shram without changing your permanent address unless needed.',
    officialUrl: 'https://eshram.gov.in/faqs',
    officialLabel: 'e-Shram Official FAQs',
  },
  {
    id: 'sc-exclusion-verification',
    stage: '3. Record-Safety, Exclusion & Anti-Scam Verification',
    label: 'Confirm you are not barred by active EPFO, ESIC, or income-tax payer exclusions',
    detail:
      'Verify former or active EPF/ESIC coverage directly on official portals; never submit inaccurate declarations.',
    officialUrl: 'https://www.epfindia.gov.in/',
    officialLabel: 'EPFO Official Portal',
  },
  {
    id: 'sc-zero-fee-scam-check',
    stage: '3. Record-Safety, Exclusion & Anti-Scam Verification',
    label: 'Refuse unofficial fees, WhatsApp APK links, and requests to hand over Aadhaar/OTP/PINs',
    detail:
      'Report fake e-Shram update sites or OTP scams on 1930 (cybercrime.gov.in) immediately.',
    officialUrl: 'https://cybercrime.gov.in/',
    officialLabel: 'National Cyber Crime Portal (1930)',
  },
  {
    id: 'sc-device-privacy-check',
    stage: '3. Record-Safety, Exclusion & Anti-Scam Verification',
    label: 'Complete official portal logins only on a trusted personal device and log out cleanly at CSCs',
    detail:
      'Check the updated UAN printout at a CSC and avoid leaving copies of identity documents or banking passbooks behind.',
    officialUrl: 'https://eshram.gov.in/helpdesk',
    officialLabel: 'e-Shram Helpdesk',
  },
  {
    id: 'sc-benefit-caveat-check',
    stage: '4. Benefit Caveats & Official Grievance Follow-Up',
    label: 'Acknowledge that e-Shram registration or correction alone does NOT guarantee any specific benefit',
    detail:
      'Review separate eligibility, age, contribution, and application terms on the scheme directory before assuming payout entitlement.',
    officialUrl: 'https://eshram.gov.in/social-security-welfare-schemes',
    officialLabel: 'e-Shram Social Security Schemes Directory',
  },
  {
    id: 'sc-grievance-ticket-check',
    stage: '4. Benefit Caveats & Official Grievance Follow-Up',
    label: 'Use GMS (gms.eshram.gov.in), helpline 14434, or CPGRAMS if a valid update remains stuck',
    detail:
      'Store only non-sensitive ticket IDs and submission dates privately; escalate unresolved issues with your GMS docket reference.',
    officialUrl: 'https://gms.eshram.gov.in/',
    officialLabel: 'e-Shram Grievance Management System',
  },
]);

export const SUPPORT_AND_GRIEVANCE_RECORDS = Object.freeze([
  {
    id: 'eshram-main-portal',
    category: 'Official Correction Portal',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    title: 'e-Shram Official Portal (Ministry of Labour & Employment)',
    authority: 'Ministry of Labour & Employment (MoLE), Govt. of India',
    url: 'https://eshram.gov.in/',
    channelInfo: 'Official home portal for NDUW announcements, FAQs, Aggregator info, and update entry.',
    lastVerifiedDate: '2026-12-27',
    benefitCaveat: 'NDUW registration & profile updates do not guarantee automatic cash or scheme approval.',
  },
  {
    id: 'eshram-register-update',
    category: 'Official Correction Portal',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    title: 'e-Shram Self-Registration & Profile Update ("Already Registered -> Update Profile")',
    authority: 'Ministry of Labour & Employment (MoLE), Govt. of India',
    url: 'https://register.eshram.gov.in/',
    channelInfo: 'Free (₹0) self-service updates for address, bank/IFSC, NCO occupation, skills, and e-KYC refresh via Aadhaar OTP.',
    lastVerifiedDate: '2026-12-27',
    benefitCaveat: 'Single permanent UAN per eligible worker — never re-register if UAN already exists.',
  },
  {
    id: 'eshram-gms',
    category: 'Official Grievance Channel',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    title: 'e-Shram Grievance Management System (GMS)',
    authority: 'Ministry of Labour & Employment (MoLE), Govt. of India',
    url: 'https://gms.eshram.gov.in/',
    channelInfo: 'Official portal to file and track registration/profile update grievances; SMS option (7527070800) listed on GMS — confirm current SMS format on gms.eshram.gov.in.',
    lastVerifiedDate: '2026-12-27',
    benefitCaveat: 'Resolves registration/portal issues only; does not adjudicate separate State welfare payouts.',
  },
  {
    id: 'eshram-helpdesk',
    category: 'Official Support Helpline',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    title: 'e-Shram National Helpdesk (14434 / 1800-889-6811)',
    authority: 'Ministry of Labour & Employment (MoLE), Govt. of India',
    url: 'https://eshram.gov.in/helpdesk',
    channelInfo: 'Toll-free 14434 and 1800-889-6811 (9 AM–6 PM daily, 10 Indian languages); official support email eshramcare-mole@gov.in; Shram Shakti Bhawan helpdesk.',
    lastVerifiedDate: '2026-12-27',
    benefitCaveat: 'Helpline agents never need your Aadhaar OTP or banking PIN; hang up if asked.',
  },
  {
    id: 'eshram-schemes-directory',
    category: 'Benefit Eligibility Reference',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    title: 'e-Shram Social Security & Welfare Schemes Directory',
    authority: 'Ministry of Labour & Employment (MoLE), Govt. of India',
    url: 'https://eshram.gov.in/social-security-welfare-schemes',
    channelInfo: 'Official list of linked social-security schemes and their independent eligibility rules.',
    lastVerifiedDate: '2026-12-27',
    benefitCaveat: 'Separate eligibility criteria, age limits, and scheme applications apply to each benefit.',
  },
  {
    id: 'umang-eshram',
    category: 'Official Correction Portal',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    title: 'UMANG Official Portal (e-Shram Services)',
    authority: 'Ministry of Electronics & Information Technology (MeitY)',
    url: 'https://web.umang.gov.in/',
    channelInfo: 'Official mobile/web platform supporting e-Shram profile view, update, and UAN download.',
    lastVerifiedDate: '2026-12-27',
    benefitCaveat: 'Requires Aadhaar-linked mobile OTP; use CSC biometric route if SIM is inactive.',
  },
  {
    id: 'csc-seva-kendra',
    category: 'Assisted Biometric Channel',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    title: 'Common Service Centres (CSC) / State Seva Kendra',
    authority: 'CSC e-Governance Services India Ltd. (MeitY)',
    url: 'https://csc.gov.in/',
    channelInfo: 'Biometric fingerprint/iris assisted e-Shram update and UAN reprint when OTP is unavailable.',
    lastVerifiedDate: '2026-12-27',
    benefitCaveat: 'New registration is free (₹0); ask for an official receipt and verify updates before leaving.',
  },
  {
    id: 'uidai-myaadhaar',
    category: 'Upstream Identity & DBT Check',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    title: 'UIDAI myAadhaar Portal & Aadhaar Seva Kendra Info (1947)',
    authority: 'Unique Identification Authority of India (UIDAI)',
    url: 'https://myaadhaar.uidai.gov.in/',
    channelInfo: 'Fix upstream Name/DOB/Gender or locate an Aadhaar Seva Kendra to link/change mobile number via biometrics.',
    lastVerifiedDate: '2026-12-27',
    benefitCaveat: 'After UIDAI updates complete, run "Update e-KYC Information" on register.eshram.gov.in.',
  },
  {
    id: 'npci-bank-seeding',
    category: 'Upstream Identity & DBT Check',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    title: 'NPCI Aadhaar DBT Mapper & UIDAI Bank Seeding Status',
    authority: 'National Payments Corporation of India (NPCI) / UIDAI',
    url: 'https://myaadhaar.uidai.gov.in/bank-seeding-status',
    channelInfo: 'Check which single bank account is actively DBT-seeded on NPCI (also see npci.org.in).',
    lastVerifiedDate: '2026-12-27',
    benefitCaveat: 'Active NPCI DBT mapping enables direct transfers ONLY if you qualify for and enrol in an eligible scheme.',
  },
  {
    id: 'cpgrams-escalation',
    category: 'Official Grievance Channel',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    title: 'CPGRAMS (Centralised Public Grievance Redress & Monitoring System)',
    authority: 'Department of Administrative Reforms & Public Grievances (DARPG)',
    url: 'https://pgportal.gov.in/',
    channelInfo: 'Formal escalation portal for unresolved Ministry of Labour & Employment / e-Shram grievances after GMS.',
    lastVerifiedDate: '2026-12-27',
    benefitCaveat: 'Include non-sensitive GMS docket ID and dates; never attach raw Aadhaar copies publicly.',
  },
  {
    id: 'epfo-esic-check',
    category: 'Exclusion Verification',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    title: 'EPFO / ESIC Member Status Check (Statutory Exclusions)',
    authority: 'Employees’ Provident Fund Organisation / ESIC',
    url: 'https://www.epfindia.gov.in/',
    channelInfo: 'Verify active vs exited EPF/ESIC coverage (also check esic.gov.in) if an e-Shram exclusion alert appears.',
    lastVerifiedDate: '2026-12-27',
    benefitCaveat: 'Active EPFO/ESIC members are statutorily excluded from e-Shram NDUW.',
  },
  {
    id: 'state-boards-directory',
    category: 'State Welfare Boards (Separate)',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    title: 'State Labour Departments & Gig Welfare Boards Directory',
    authority: 'Chief Labour Commissioner (Central) / State Labour Departments',
    url: 'https://clc.gov.in/state-labour-departments/',
    channelInfo: 'Locate your State/UT Labour Department or State Gig/Unorganised Welfare Board without substituting another state.',
    lastVerifiedDate: '2026-12-27',
    benefitCaveat: 'State welfare board enrolment is separate from e-Shram; never duplicate registrations across either.',
  },
  {
    id: 'nalsa-cybercrime',
    category: 'Fraud & Legal Aid Support',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    title: 'NALSA Free Legal Aid (15100) & National Cyber Crime Portal (1930)',
    authority: 'National Legal Services Authority / MHA I4C',
    url: 'https://cybercrime.gov.in/',
    channelInfo: 'Report e-Shram update/OTP phishing scams via 1930 (cybercrime.gov.in) or seek free legal aid via 15100 (nalsa.gov.in).',
    lastVerifiedDate: '2026-12-27',
    benefitCaveat: 'Official portal updates never demand private agent fees or OTP sharing.',
  },
  {
    id: 'demo-aggregator-mismatch',
    category: 'Official Correction Portal',
    provenanceType: PROVENANCE_TYPES.ILLUSTRATIVE_DEMO,
    isIllustrativeDemo: true,
    title: '[Illustrative Demo] Delivery Rider Resolving Aggregator Pre-Onboarded UAN Conflict',
    authority: 'Civic Help Setu — Educational Walkthrough (Non-Official)',
    url: 'https://register.eshram.gov.in/',
    channelInfo: 'Synthetic example: rider sees "Already Registered", recovers existing UAN via "Update Profile", updates NCO delivery code & current city, and keeps Rajasthan/Karnataka board ID separate.',
    lastVerifiedDate: '2026-12-27',
    benefitCaveat: '[Illustrative Demo] Not an official status notice and does not guarantee any welfare payout.',
  },
  {
    id: 'demo-uidai-npci-chain',
    category: 'Upstream Identity & DBT Check',
    provenanceType: PROVENANCE_TYPES.ILLUSTRATIVE_DEMO,
    isIllustrativeDemo: true,
    title: '[Illustrative Demo] Domestic Worker Fixing Name Spelling & Closed-Bank DBT Failure',
    authority: 'Civic Help Setu — Educational Walkthrough (Non-Official)',
    url: 'https://myaadhaar.uidai.gov.in/',
    channelInfo: 'Synthetic example: worker updates misspelled name at Aadhaar Seva Kendra, refreshes "Update e-KYC Information" on register.eshram.gov.in, updates IFSC, and confirms NPCI DBT mapping at bank branch.',
    lastVerifiedDate: '2026-12-27',
    benefitCaveat: '[Illustrative Demo] Fixing bank DBT mapping enables transfers only for schemes where separate eligibility is approved.',
  },
]);

export const TRACKER_CHANNELS = Object.freeze([
  { id: 'eshram_self', label: 'e-Shram Online Profile Update (register.eshram.gov.in)' },
  { id: 'eshram_gms', label: 'e-Shram Grievance Management System (gms.eshram.gov.in)' },
  { id: 'csc_biometric', label: 'Common Service Centre (CSC) Biometric Update' },
  { id: 'uidai_ask', label: 'UIDAI myAadhaar / Aadhaar Seva Kendra Update' },
  { id: 'bank_npci', label: 'Bank Branch / NPCI DBT Seeding Request' },
  { id: 'cpgrams', label: 'CPGRAMS Escalation (pgportal.gov.in)' },
  { id: 'state_board', label: 'Separate State Gig / Unorganised Welfare Board Portal' },
]);

export const TRACKER_STATUS_OPTIONS = Object.freeze([
  { id: 'prepared_local', label: 'Prepared Locally (Not Yet Submitted on Official Portal)' },
  { id: 'submitted_official', label: 'Submitted on Official Portal / CSC / ASK' },
  { id: 'pending_upstream', label: 'Waiting for Upstream UIDAI / Bank NPCI Sync' },
  { id: 'grievance_open', label: 'Grievance Open on GMS / CPGRAMS' },
  { id: 'verified_updated', label: 'Confirmed Updated on Official Portal' },
]);

export const ILLUSTRATIVE_DEMO_LOG_ENTRY = Object.freeze({
  id: 'demo-log-entry-1',
  isIllustrativeDemo: true,
  maskedTag: '[Illustrative Demo] GMS-SAMPLE-2026-014 (UAN-last4-DEMO)',
  channelId: 'eshram_gms',
  mismatchId: 'already_registered_duplicate',
  submittedDate: '2026-12-18',
  lastCheckedDate: '2026-12-26',
  status: 'grievance_open',
  notes:
    '[Illustrative Demo] Checked existing UAN via Update Profile instead of duplicating registration; keeping State gig welfare board separate.',
});
