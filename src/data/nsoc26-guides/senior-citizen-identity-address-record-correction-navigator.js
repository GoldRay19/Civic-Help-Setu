export const GUIDE_VERIFIED_DATE = '2026-12-30';

export const INDIAN_STATES_AND_UTS = [
  'Andaman and Nicobar Islands',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Lakshadweep',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

export const CORRECTION_TYPES = [
  { id: 'all', label: 'All corrections' },
  { id: 'address', label: 'Address correction' },
  { id: 'name', label: 'Name correction' },
  { id: 'dob', label: 'Date of birth / age' },
  { id: 'card', label: 'Senior card / welfare record' },
];

export const JURISDICTION_LEVELS = [
  { id: 'all', label: 'All authorities' },
  { id: 'national', label: 'National authority' },
  { id: 'state_ut', label: 'State / UT authority' },
  { id: 'local_disbursing', label: 'Local / disbursing authority' },
];

export const TEXT_SIZE_OPTIONS = [
  { id: 'standard', label: 'Standard', scale: 1 },
  { id: 'large', label: 'Large', scale: 1.15 },
  { id: 'xlarge', label: 'Extra large', scale: 1.3 },
];

export const RECORD_CORRECTION_SERVICES = [
  {
    id: 'aadhaar',
    order: 1,
    name: 'Aadhaar Card (Identity & Address)',
    authority: 'Unique Identification Authority of India (UIDAI)',
    jurisdictionLevel: 'national',
    jurisdictionLabel: 'National authority (India)',
    isJurisdictionSpecific: false,
    correctionTypes: ['address', 'name', 'dob'],
    officialUrl: 'https://myaadhaar.uidai.gov.in/',
    secondarySources: [
      {
        label: 'UIDAI official update information',
        url: 'https://uidai.gov.in/',
        lastVerified: '2026-12-30',
      },
      {
        label: 'Book Aadhaar Seva Kendra appointment',
        url: 'https://appointments.uidai.gov.in/',
        lastVerified: '2026-03-01',
      },
    ],
    lastVerified: '2026-12-30',
    availabilityStatus: 'available',
    shortSummary:
      'Many residents start here when updating an address, because an updated Aadhaar letter is widely accepted by other departments as address proof.',
    channelSummary:
      'Address updates can usually be done online with a registered mobile number for OTP, or in person. Name and date of birth corrections generally require visiting an authorised Aadhaar Seva Kendra or designated bank/post office centre with original documents.',
    feeNote:
      'Check the current fee table on uidai.gov.in before paying. Online document updates (PoI/PoA) and standalone demographic update fees can change by UIDAI notification; always collect an official acknowledgement slip showing the fee paid.',
    steps: [
      {
        id: 'aadhaar-check-field',
        text: 'Decide whether you need an address change, name spelling correction, or date of birth correction.',
      },
      {
        id: 'aadhaar-check-limits',
        text: 'Confirm current lifetime update limits and accepted supporting documents on uidai.gov.in before starting.',
      },
      {
        id: 'aadhaar-choose-channel',
        text: 'Use myaadhaar.uidai.gov.in for eligible online address updates if your mobile number is linked. Otherwise, book a slot at an authorised Aadhaar Seva Kendra, bank, or post office centre.',
      },
      {
        id: 'aadhaar-carry-originals',
        text: 'If visiting a centre, bring original supporting documents for scanning. Ask to verify every letter of the updated spelling on the operator screen before confirming.',
      },
      {
        id: 'aadhaar-keep-urn',
        text: 'Save the acknowledgement slip with the SRN or URN privately and track status only on myaadhaar.uidai.gov.in.',
      },
    ],
    documentsToCheck: [
      'Accepted Proof of Address (for address updates), such as a utility bill, passport, bank passbook, or registered rent agreement listed in the current UIDAI document list.',
      'Accepted Proof of Identity with the correct name (for name updates), or Gazette notification / marriage certificate where applicable.',
      'Accepted Date of Birth proof (for date of birth corrections) listed in the current UIDAI schedule.',
    ],
    unavailableOrConditional:
      'Exact update fees, local centre timings, and whether biometric re-capture or doorstep assistance is available at a given branch depend on current UIDAI circulars and local operator availability.',
    seniorSupportNote:
      'Ask your bank or post office Aadhaar centre if priority seating, wheelchair access, or iris scan alternatives (when fingerprints are worn) are available. Never share your OTP with anyone assisting you.',
    escalationRoute:
      'Call the UIDAI toll-free helpline 1947 or use the official grievance page on myaadhaar.uidai.gov.in with your acknowledgement number (SRN/URN).',
    caution:
      'Do not use unauthorised cyber cafes or pay unofficial service charges. Name and date of birth changes have strict lifetime limits under UIDAI rules.',
  },
  {
    id: 'voter-id',
    order: 2,
    name: 'Voter ID / Electoral Roll (EPIC)',
    authority: 'Election Commission of India (ECI) & Electoral Registration Officer (ERO)',
    jurisdictionLevel: 'national',
    jurisdictionLabel: 'National portal · Constituency ERO approval',
    isJurisdictionSpecific: true,
    correctionTypes: ['address', 'name', 'dob'],
    officialUrl: 'https://voters.eci.gov.in/',
    secondarySources: [
      {
        label: 'Election Commission of India',
        url: 'https://www.eci.gov.in/',
        lastVerified: '2026-12-30',
      },
    ],
    lastVerified: '2026-12-30',
    availabilityStatus: 'available',
    shortSummary:
      'Use Form 8 to shift an existing voter address or correct entries such as name, age, or relative name. Do not apply again with Form 6 if you already have an EPIC.',
    channelSummary:
      'Submit Form 8 online at voters.eci.gov.in or in paper form through your local Booth Level Officer (BLO) / Electoral Registration Officer (ERO).',
    feeNote:
      'Form 8 is a statutory electoral roll service. Confirm any replacement card instructions directly with the ERO or official portal.',
    steps: [
      {
        id: 'voter-confirm-epic',
        text: 'Confirm you already have an EPIC (Voter ID) number so you use Form 8 instead of Form 6 (which is only for new voters).',
      },
      {
        id: 'voter-choose-purpose',
        text: 'Select the matching option in Form 8: shifting of residence (same or different constituency) or correction of existing entries.',
      },
      {
        id: 'voter-check-docs',
        text: 'Review the supporting documents requested on Form 8 for your chosen correction before submitting.',
      },
      {
        id: 'voter-submit',
        text: 'Submit online via voters.eci.gov.in or request help from your local Booth Level Officer (BLO) if offline submission is easier.',
      },
      {
        id: 'voter-track-blo',
        text: 'Keep the reference number privately, cooperate with any official BLO field verification, and verify the updated roll entry online.',
      },
    ],
    documentsToCheck: [
      'Existing EPIC (Voter ID) number for lookup (do not enter it on Civic Help Setu).',
      'Current proof of ordinary residence accepted on Form 8 when shifting address.',
      'Accepted proof of name or date of birth / age for corrections.',
    ],
    unavailableOrConditional:
      'Field verification timelines, Booth Level Officer schedules, and roll-revision cut-off dates vary by State/UT and Assembly Constituency.',
    seniorSupportNote:
      'Form 8 also includes options for marking Persons with Disabilities (PwD) where applicable. Ask your local ERO office about assisted paper filing if online forms are hard to read.',
    escalationRoute:
      'Check application status on voters.eci.gov.in and escalate delays to the concerned Electoral Registration Officer (ERO) or District Election Officer (DEO) listed on your State CEO website.',
    caution:
      'Filing Form 6 for a new entry while already enrolled elsewhere can create duplicate voter entries. Always use Form 8 to shift or correct an existing record.',
  },
  {
    id: 'pan-card',
    order: 3,
    name: 'PAN Card (Permanent Account Number)',
    authority: 'Income Tax Department via authorised portals (Protean & UTIITSL)',
    jurisdictionLevel: 'national',
    jurisdictionLabel: 'National authority (India)',
    isJurisdictionSpecific: false,
    correctionTypes: ['address', 'name', 'dob'],
    officialUrl: 'https://www.incometax.gov.in/',
    secondarySources: [
      {
        label: 'Protean (formerly NSDL) PAN correction portal',
        url: 'https://onlineservices.proteantech.in/paam/endUserRegisterContact.html',
        lastVerified: '2026-12-30',
      },
      {
        label: 'UTIITSL PAN services portal',
        url: 'https://www.pan.utiitsl.com/',
        lastVerified: '2026-12-30',
      },
      {
        label: 'Income Tax Department information portal',
        url: 'https://incometaxindia.gov.in/',
        lastVerified: '2026-12-30',
      },
    ],
    lastVerified: '2026-12-30',
    availabilityStatus: 'available',
    shortSummary:
      'Address updates for your income tax e-filing profile can be done in Profile settings, while changes to your printed PAN record (name, date of birth, or official PAN data) go through Protean or UTIITSL.',
    channelSummary:
      'Choose either Aadhaar e-KYC / e-Sign (paperless if your mobile is linked to Aadhaar), scanned document upload, or physical form submission to an authorised PAN service centre.',
    feeNote:
      'Check the current government-authorised processing fee on Protean or UTIITSL before paying; fees differ for Indian vs overseas dispatch and e-PAN vs physical card.',
    steps: [
      {
        id: 'pan-separate-type',
        text: 'Check whether you only need to update contact/address details in your Income Tax e-filing profile or actually correct PAN master data (name, date of birth, or address).',
      },
      {
        id: 'pan-pick-portal',
        text: 'For PAN data corrections, open either Protean (onlineservices.proteantech.in) or UTIITSL (pan.utiitsl.com) — avoid third-party lookalike sites.',
      },
      {
        id: 'pan-choose-mode',
        text: 'Select paperless Aadhaar e-KYC / e-Sign if your details match Aadhaar and mobile OTP works, or choose document upload / physical submission.',
      },
      {
        id: 'pan-verify-docs',
        text: 'Match the proof of identity, address, and date of birth against the portal’s current document list, especially if correcting spelling or legal name.',
      },
      {
        id: 'pan-save-ack',
        text: 'Pay only on the authorised portal, save the acknowledgement coupon number privately, and track status on the same portal.',
      },
    ],
    documentsToCheck: [
      'Existing PAN card copy or number (for the official portal only).',
      'Proof matching the corrected name, date of birth, or address from the Protean/UTIITSL accepted list.',
      'Gazette notification, marriage certificate, or affidavit only if required by the official checklist for a legal name change.',
    ],
    unavailableOrConditional:
      'Exact processing times and authorised local TIN-FC / PAN facilitation centre locations vary by city and submission mode.',
    seniorSupportNote:
      'If paperless OTP authentication is difficult, ask a trusted authorised TIN-FC / PAN centre about physical form submission. Keep your signature and OTP private.',
    escalationRoute:
      'Track using the acknowledgement number on the portal where you applied (Protean or UTIITSL). For income tax e-filing profile issues, use the official Income Tax Department helpdesk listed on incometax.gov.in.',
    caution:
      'Never submit PAN details or pay extra "agent fees" on unofficial websites. A single spelling mismatch between PAN and Aadhaar can affect e-KYC and pension or bank linking.',
  },
  {
    id: 'passport',
    order: 4,
    name: 'Passport (Change in Personal Particulars / Address)',
    authority: 'Ministry of External Affairs (Passport Seva / PSK / POPSK)',
    jurisdictionLevel: 'national',
    jurisdictionLabel: 'National authority · Regional Passport Office',
    isJurisdictionSpecific: false,
    correctionTypes: ['address', 'name', 'dob'],
    officialUrl: 'https://www.passportindia.gov.in/',
    secondarySources: [],
    lastVerified: '2026-12-30',
    availabilityStatus: 'available',
    shortSummary:
      'Updating an address, name, or personal particulars on an Indian passport requires applying for a "Re-issue of Passport" under "Change in existing personal particulars".',
    channelSummary:
      'Fill the form and schedule an appointment on passportindia.gov.in, then attend a Passport Seva Kendra (PSK) or Post Office Passport Seva Kendra (POPSK) in person.',
    feeNote:
      'Check the current fee calculator on passportindia.gov.in for 36-page vs 60-page booklets and Normal vs Tatkaal service before booking.',
    steps: [
      {
        id: 'passport-select-reissue',
        text: 'Log in to passportindia.gov.in and choose "Re-issue of Passport", then pick "Change in existing personal particulars" and tick the exact field to change.',
      },
      {
        id: 'passport-match-proof',
        text: 'Enter the corrected address or name word-for-word as printed on your supporting official document.',
      },
      {
        id: 'passport-book-psk',
        text: 'Pay online and book an appointment at a convenient PSK or POPSK (Post Office Passport Seva Kendra).',
      },
      {
        id: 'passport-attend',
        text: 'Carry your current original passport, self-attested copies of relevant pages, and original supporting proofs to the appointment for photograph and verification.',
      },
      {
        id: 'passport-pvr',
        text: 'Keep your Application Reference Number (ARN) privately and be prepared if Police Verification is requested for an address change.',
      },
    ],
    documentsToCheck: [
      'Current/existing original passport and photocopies of the first two and last two pages.',
      'Accepted Proof of Present Address listed on passportindia.gov.in (for address changes).',
      'Official supporting documents for name, spouse name, or date of birth changes as required by the Document Advisor on passportindia.gov.in.',
    ],
    unavailableOrConditional:
      'Appointment wait times, Tatkaal eligibility for specific corrections, and whether Police Verification is pre- or post-issue vary by Regional Passport Office and case details.',
    seniorSupportNote:
      'Check on passportindia.gov.in whether your PSK/POPSK has senior-citizen counters or wheelchair access. Bring a family member only to accompany you; complete biometrics and signatures yourself.',
    escalationRoute:
      'Use the official feedback/grievance channel or Regional Passport Office appointment enquiry listed on passportindia.gov.in.',
    caution:
      'Never book passport appointments through unofficial brokers or paid "fast-track" websites. Tatkaal eligibility does not apply to every correction type.',
  },
  {
    id: 'driving-licence',
    order: 5,
    name: 'Driving Licence (Address or Name Correction)',
    authority: 'MoRTH Sarathi Portal & State Transport Department / RTO',
    jurisdictionLevel: 'state_ut',
    jurisdictionLabel: 'State / UT & RTO-specific',
    isJurisdictionSpecific: true,
    correctionTypes: ['address', 'name'],
    officialUrl: 'https://sarathi.parivahan.gov.in/',
    secondarySources: [
      {
        label: 'Parivahan Sewa main portal',
        url: 'https://parivahan.gov.in/',
        lastVerified: '2026-12-30',
      },
    ],
    lastVerified: '2026-12-30',
    availabilityStatus: 'available',
    shortSummary:
      'Processed through your State/UT Transport Department via Sarathi Parivahan. Some states allow contactless Aadhaar e-KYC updates, while others require an RTO visit.',
    channelSummary:
      'Open sarathi.parivahan.gov.in, choose your State/UT, and select Change of Address or Change of Name / Correction under Driving Licence Related Services.',
    feeNote:
      'Central service fees plus State-specific smart card and postal charges vary by State/UT. Check the fee shown inside your State’s Sarathi portal before paying.',
    steps: [
      {
        id: 'dl-select-state',
        text: 'Select the State/UT where your licence is registered on sarathi.parivahan.gov.in.',
      },
      {
        id: 'dl-choose-service',
        text: 'Choose "Change of Address" and/or "Change of Name" after confirming your licence details.',
      },
      {
        id: 'dl-check-contactless',
        text: 'Check whether your State/UT supports contactless Aadhaar e-KYC or requires submitting documents in person at the RTO.',
      },
      {
        id: 'dl-upload-docs',
        text: 'Upload clear scans of accepted address or name-change proofs and pay only through the official Sarathi fee payment screen.',
      },
      {
        id: 'dl-save-receipt',
        text: 'Save the application number and fee receipt privately and check status on the same portal.',
      },
    ],
    documentsToCheck: [
      'Current Driving Licence copy.',
      'Accepted Proof of Address (for address change).',
      'Accepted name-change / spelling proof (such as marriage certificate, Gazette notification, or approved ID depending on State rules).',
    ],
    unavailableOrConditional:
      'Contactless online approval, smart-card fees, physical verification rules, and senior-citizen medical certificate requirements (if also renewing) vary by State/UT and RTO. Verify your specific State rules on Sarathi.',
    seniorSupportNote:
      'If renewing a licence alongside a correction, confirm age-related renewal validity and medical form rules with your State RTO — do not assume identical rules across states.',
    escalationRoute:
      'Track status via "Application Status" on sarathi.parivahan.gov.in and contact the registering RTO or State Transport Commissioner office listed on the State page.',
    caution:
      'Do not confuse a Driving Licence update with a Vehicle RC address update — those are separate applications (Vahan vs Sarathi).',
  },
  {
    id: 'ration-card',
    order: 6,
    name: 'Ration Card / PDS Household Record',
    authority: 'State / UT Food, Civil Supplies & Consumer Affairs Department',
    jurisdictionLevel: 'state_ut',
    jurisdictionLabel: 'State / UT-specific (no single national form)',
    isJurisdictionSpecific: true,
    correctionTypes: ['address', 'name'],
    officialUrl: 'https://nfsa.gov.in/',
    secondarySources: [
      {
        label: 'NFSA State/UT portals directory',
        url: 'https://nfsa.gov.in/portal/State_UT_Portals',
        lastVerified: '2026-03-01',
      },
    ],
    lastVerified: '2026-12-30',
    availabilityStatus: 'unavailable_local',
    shortSummary:
      'Every State and UT runs its own ration card correction portal and rules. Use NFSA to jump to your official State/UT food portal instead of relying on generic forms.',
    channelSummary:
      'Start at nfsa.gov.in, pick your State/UT portal, or visit the local Food & Civil Supplies / Taluka Supply Office for correction forms.',
    feeNote:
      'Fees, online availability, and physical card replacement charges differ by State/UT and are not listed here because they cannot be confirmed uniformly.',
    steps: [
      {
        id: 'ration-find-state',
        text: 'Open nfsa.gov.in and select your official State or UT portal (State/UT rules and forms differ).',
      },
      {
        id: 'ration-distinguish',
        text: 'Separate name spelling correction, address change within the same district, and inter-state relocation. If you only need monthly rations while away, ask about ONORC portability first.',
      },
      {
        id: 'ration-check-docs',
        text: 'Confirm the exact supporting proof list and any surrender/migration certificate requirement from your State Food department.',
      },
      {
        id: 'ration-submit',
        text: 'Submit through your State/UT portal, authorised citizen service centre, or local Food Supply Office and collect a dated acknowledgement.',
      },
      {
        id: 'ration-verify-fps',
        text: 'Confirm the updated entry and Fair Price Shop assignment before cancelling or giving up an old card.',
      },
    ],
    documentsToCheck: [
      'Existing ration card details (for the official State portal or supply office only).',
      'Proof of identity/name matching the household member’s correction request.',
      'Proof of current residence and (for permanent inter-state transfers) any surrender/deletion certificate required by your State/UT.',
    ],
    unavailableOrConditional:
      'UNAVAILABLE NATIONALLY: Civic Help Setu does not store live State-by-State ration card correction portal links, fees, or processing deadlines. Online re-issuance for inter-state moves is not uniform across all States and UTs.',
    seniorSupportNote:
      'Older residents with worn fingerprints can ask their Fair Price Shop or District Food Officer about approved alternative authentication or nominee provisions under their State PDS rules.',
    escalationRoute:
      'Use the grievance helpline or District Supply Officer contact listed on your State/UT Food & Civil Supplies portal.',
    caution:
      'Never cancel an existing ration card during relocation until you confirm the replacement procedure and ONORC portability rules with the Food department.',
  },
  {
    id: 'pension-record',
    order: 7,
    name: 'Pension Record (PPO & Disbursing Address)',
    authority: 'Pension Disbursing Authority (Bank / CPPC / Post Office) or Former Head of Office / PAO',
    jurisdictionLevel: 'local_disbursing',
    jurisdictionLabel: 'Scheme & disbursing-authority specific',
    isJurisdictionSpecific: true,
    correctionTypes: ['address', 'name'],
    officialUrl: 'https://pensionersportal.gov.in/',
    secondarySources: [
      {
        label: 'CPENGRAMS Pension Grievance Portal',
        url: 'https://pgportal.gov.in/pension',
        lastVerified: '2026-12-30',
      },
      {
        label: 'Jeevan Pramaan (Digital Life Certificate)',
        url: 'https://jeevanpramaan.gov.in/',
        lastVerified: '2026-03-01',
      },
    ],
    lastVerified: '2026-12-30',
    availabilityStatus: 'available',
    shortSummary:
      'Which office handles a pension correction depends on the record: address changes generally go to your Pension Disbursing Authority (bank/CPPC/post office), while errors in the Pension Payment Order (PPO) usually go through your former Head of Office / PAO.',
    channelSummary:
      'Submit address updates to your pension-disbursing bank branch / CPPC or post office. Route PPO spelling or legal name corrections through your former department / sanctioning authority to obtain a Corrigendum PPO.',
    feeNote:
      'Check directly with your pension scheme and disbursing institution. Central, Defence, Railway, EPFO, and State/UT social-welfare pensions follow separate procedures.',
    steps: [
      {
        id: 'pension-locate-error',
        text: 'Check whether the mistake is only in your bank/post office profile OR inside the Pension Payment Order (PPO) / sanction order itself.',
      },
      {
        id: 'pension-address-pda',
        text: 'For residential address updates, submit a written request with accepted address proof to your Pension Disbursing Authority (bank branch / CPPC / post office).',
      },
      {
        id: 'pension-name-ppo',
        text: 'For name or core identity errors in the PPO, apply through your former Head of Office (HOO) or Pay & Accounts Office (PAO) to issue a Corrigendum PPO, then give a copy to your bank.',
      },
      {
        id: 'pension-life-cert',
        text: 'After the correction, confirm your updated details match what is used for your annual life certificate (Jeevan Pramaan or physical certificate).',
      },
      {
        id: 'pension-track',
        text: 'Save stamped copies of your request letters and acknowledgement numbers privately.',
      },
    ],
    documentsToCheck: [
      'Copy of PPO or pension sanction letter (keep privately; never enter PPO numbers here).',
      'Accepted KYC / address proof requested by your bank, post office, or treasury.',
      'For formal name changes in a PPO: ask the former department whether an affidavit, newspaper notice, or Gazette notification is required.',
    ],
    unavailableOrConditional:
      'Defence, Railway, EPFO, telecom (SAMPANN), and State/UT old-age social pensions each use distinct portals and offices. This guide does not confirm scheme-specific deadlines or forms.',
    seniorSupportNote:
      'Ask your pension-disbursing bank about doorstep document pickup if you have mobility difficulties. Never hand over your ATM PIN, netbanking password, or OTP.',
    escalationRoute:
      'For eligible Central Government pensions, lodge a grievance on CPENGRAMS (pgportal.gov.in/pension). For State/UT social pensions, use the State Social Welfare / Treasury grievance channel.',
    caution:
      'Central Pension Accounting Office (CPAO) does not change a personal address on its own; always check which authority owns the record before mailing originals.',
  },
  {
    id: 'bank-kyc',
    order: 8,
    name: 'Bank Account KYC & Address Update',
    authority: 'Your Bank / Post Office (under RBI KYC Master Directions)',
    jurisdictionLevel: 'local_disbursing',
    jurisdictionLabel: 'National RBI rules · Branch execution',
    isJurisdictionSpecific: false,
    correctionTypes: ['address', 'name', 'dob'],
    officialUrl: 'https://www.rbi.org.in/',
    secondarySources: [
      {
        label: 'RBI Master Direction – KYC (reference)',
        url: 'https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=11566',
        lastVerified: '2026-03-01',
      },
    ],
    lastVerified: '2026-12-30',
    availabilityStatus: 'available',
    shortSummary:
      'If only your address changed (and other KYC details are unchanged), RBI norms allow submitting a self-declaration remotely through authorised bank channels. Senior citizens (70+) and infirm customers can ask about doorstep banking pickup.',
    channelSummary:
      'Use your bank’s official mobile app, internet banking, registered email, post, or home branch. Confirm with your bank whether doorstep KYC document pickup is offered at your branch.',
    feeNote:
      'Confirm directly with your bank whether any doorstep service fee applies under the bank’s board-approved schedule.',
    steps: [
      {
        id: 'bank-check-change',
        text: 'Confirm whether you are updating only your address or also correcting your name or date of birth.',
      },
      {
        id: 'bank-self-decl',
        text: 'For an address-only change with no other KYC changes, ask your bank how to submit a self-declaration via official online banking, registered email, or post.',
      },
      {
        id: 'bank-ovd',
        text: 'Keep an Officially Valid Document (OVD) ready — such as Aadhaar, Passport, Voter ID, Driving Licence, or NREGA job card — noting that another bank’s passbook is generally not a primary OVD.',
      },
      {
        id: 'bank-senior-tag',
        text: 'Confirm that your fully KYC-compliant account reflects your verified date of birth and senior-citizen status.',
      },
      {
        id: 'bank-confirm',
        text: 'Keep the written or SMS acknowledgement confirming the KYC update, and double-check that linked pension or utility alerts remain active.',
      },
    ],
    documentsToCheck: [
      'Accepted Officially Valid Document (OVD) matching the updated address or name.',
      'Your existing bank passbook / account statement only as internal reference with your own branch.',
      'Self-declaration form if submitting an address-only change remotely.',
    ],
    unavailableOrConditional:
      'Exact online workflows, doorstep banking coverage areas, and processing timelines vary by individual bank and branch policy.',
    seniorSupportNote:
      'Under RBI guidelines for senior citizens (70+) and infirm/differently-abled customers, banks are expected to make concerted efforts to offer basic banking and KYC document pickup at home. Call your official branch number printed on your passbook — never a search-engine ad number.',
    escalationRoute:
      'First raise a written complaint with your bank’s Branch Manager or Nodal Grievance Officer. Keep the complaint number to escalate through the RBI Integrated Ombudsman Scheme if unresolved.',
    caution:
      'Banks do NOT call asking for OTPs, CVVs, PINs, or remote-access apps to "update KYC". Hang up immediately if someone threatens to freeze your account unless you share a code.',
  },
  {
    id: 'state-senior-card',
    order: 9,
    name: 'State / UT Senior Citizen Identity Card',
    authority: 'State / UT Social Welfare Department or District Office',
    jurisdictionLevel: 'state_ut',
    jurisdictionLabel: 'State / UT-specific · Not universally issued',
    isJurisdictionSpecific: true,
    correctionTypes: ['card', 'name', 'address', 'dob'],
    officialUrl: 'https://www.socialjustice.gov.in/',
    secondarySources: [
      {
        label: 'Department of Social Justice & Empowerment (Elderline 14567)',
        url: 'https://dosje.gov.in/',
        lastVerified: '2026-12-30',
      },
    ],
    lastVerified: null,
    availabilityStatus: 'unavailable',
    shortSummary:
      'There is no single universal national Senior Citizen Identity Card. Some States/UTs issue their own cards or use existing government IDs instead. Always confirm locally before applying or correcting.',
    channelSummary:
      'Contact your State/UT Social Welfare Department, District Social Welfare Officer, or call Elderline 14567 to confirm whether a separate card exists in your area.',
    feeNote:
      'UNAVAILABLE — Card availability, minimum age rules, fees, and correction procedures vary completely by State/UT and are not confirmed centrally.',
    steps: [
      {
        id: 'scard-check-exists',
        text: 'Ask your State/UT Social Welfare Department (or Elderline 14567) whether a separate Senior Citizen Card is issued in your State/UT.',
      },
      {
        id: 'scard-alternative',
        text: 'If no separate card is issued, ask which standard ID (such as Aadhaar, Voter ID, or Passport) is accepted for local senior concessions.',
      },
      {
        id: 'scard-verify-correction',
        text: 'If your State/UT issues a card that has an error, request the department’s current written correction process and fee notice.',
      },
      {
        id: 'scard-concessions',
        text: 'Verify any transport, healthcare, or municipal concessions directly with the agency offering that concession.',
      },
    ],
    documentsToCheck: [
      'Confirm the exact document list directly with your State/UT Social Welfare Department — do not assume a universal checklist.',
    ],
    unavailableOrConditional:
      'UNAVAILABLE: Verified State-by-State portal URLs, card designs, renewal rules, and correction fees are not currently available in this guide. Do not rely on third-party sites claiming a single national senior card form.',
    seniorSupportNote:
      'Call Elderline (14567, toll-free, 8:00 AM–8:00 PM, all 7 days in participating States/UTs) for guidance on local senior-citizen welfare offices and schemes.',
    escalationRoute:
      'Use the grievance contact of your State/UT Social Welfare Department or District Collector office.',
    caution:
      'A senior-citizen card from one State/UT may not automatically grant concessions in another State/UT or with private providers.',
  },
];

export const OFFICIAL_SUPPORT_CHANNELS = [
  {
    name: 'Elderline — National Helpline for Senior Citizens',
    contact: '14567 (toll-free, 8:00 AM–8:00 PM, 7 days in participating States/UTs)',
    scope: 'Ministry of Social Justice & Empowerment / NISD',
    url: 'https://dosje.gov.in/',
    lastVerified: '2026-12-30',
  },
  {
    name: 'UIDAI Aadhaar Helpline',
    contact: '1947 (toll-free)',
    scope: 'National Aadhaar updates and grievances',
    url: 'https://uidai.gov.in/',
    lastVerified: '2026-12-30',
  },
  {
    name: 'CPENGRAMS — Pension Grievance Redressal',
    contact: 'Online filing (for eligible Central pensions)',
    scope: 'Department of Pension & Pensioners’ Welfare',
    url: 'https://pgportal.gov.in/pension',
    lastVerified: '2026-12-30',
  },
  {
    name: 'National Government Services Portal',
    contact: 'Service discovery across Ministries & States/UTs',
    scope: 'Official directory',
    url: 'https://services.india.gov.in/',
    lastVerified: '2026-03-01',
  },
];

export default {
  id: 'senior-citizen-identity-address-record-correction-navigator',
  title: 'Senior Citizen Identity and Address Record Correction Navigator',
  summary:
    'A plain-language, keyboard-accessible step-by-step guide helping older residents find which authority handles identity or address corrections, check official links and verification dates, and build a printable preparation list.',
  focus:
    'Plain-language routing across Aadhaar, Voter ID, PAN, Passport, Driving Licence, Ration Card, Pension/PPO, Bank KYC, and State/UT Senior Citizen Cards — without collecting sensitive personal data or guaranteeing outcomes.',
  jurisdictionNote:
    'Procedures, accepted documents, fees, deadlines, and local offices vary by authority and State/UT. Confirm current requirements directly on the linked official government portal before submitting any application. This guide is a preparation aid, not an official government service.',
  pageComponent: 'SeniorCitizenIdentityAddressNavigator',
  lastVerified: GUIDE_VERIFIED_DATE,
  steps: RECORD_CORRECTION_SERVICES.map((service) => ({
    title: service.name,
    detail: service.shortSummary,
  })),
  checklist: RECORD_CORRECTION_SERVICES.flatMap((service) =>
    service.steps.slice(0, 1).map((step) => ({
      id: step.id,
      label: `${service.name}: ${step.text}`,
      detail: service.authority,
    }))
  ),
  scenarios: [
    {
      title: 'I only need to update my address after moving',
      response:
        'Start by checking Aadhaar and your Bank KYC / Pension Disbursing Authority, then update Voter ID (Form 8), PAN, Passport, Driving Licence, and Ration Card separately. Updating one record does not automatically update the others.',
    },
    {
      title: 'My name is spelled differently on two records',
      response:
        'Compare both records with the official authority that issued the record containing the mistake. For pensions, check whether the mismatch is inside the PPO (former Head of Office / PAO) or only in your bank profile.',
    },
    {
      title: 'A portal link looks old, missing, or state-specific',
      response:
        'Do not rely on guesswork or unofficial intermediaries. Check the badge on each card: "Outdated" means re-check the portal before acting, and "Unavailable" means confirm directly with your State/UT department or Elderline 14567.',
    },
    {
      title: 'I have difficulty visiting an office or reading small screens',
      response:
        'Use the Text size control at the top of this page, print your checklist for an accompanying family member, and ask the responsible authority directly about senior-citizen counters, doorstep bank pickup (70+/infirm), or authorised offline filing.',
    },
  ],
  sourceHints: [
    'UIDAI myAadhaar: https://myaadhaar.uidai.gov.in/ (last verified 2026-12-30)',
    'Election Commission Voters Service Portal (Form 8): https://voters.eci.gov.in/ (last verified 2026-12-30)',
    'Income Tax Department: https://www.incometax.gov.in/ (last verified 2026-12-30)',
    'Passport Seva: https://www.passportindia.gov.in/ (last verified 2026-12-30)',
    'MoRTH Sarathi Parivahan: https://sarathi.parivahan.gov.in/ (last verified 2026-12-30)',
    'NFSA State/UT Ration Card Portals: https://nfsa.gov.in/ (last verified 2026-12-30)',
    'Pensioners Portal: https://pensionersportal.gov.in/ (last verified 2026-12-30)',
    'RBI Official Website: https://www.rbi.org.in/ (last verified 2026-12-30)',
    'Ministry of Social Justice & Empowerment / Elderline 14567: https://dosje.gov.in/ (last verified 2026-12-30)',
  ],
  records: RECORD_CORRECTION_SERVICES,
  supportChannels: OFFICIAL_SUPPORT_CHANNELS,
};
