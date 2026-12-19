/**
 * @file pwdDisasterSupportData.js
 * @description Structured, jurisdiction-aware provisions for PwD emergency preparedness,
 * evacuation support, post-disaster relief access, lost-document replacement, and
 * essential assistive-device replacement/repair (#3744).
 *
 * Truthfulness & provenance rules:
 * - Every rule and state record explicitly tracks issuingAuthority, officialSourceUrl,
 *   publicationDate (or null + dateBasis when unprinted), effectiveDate (or null),
 *   jurisdiction ({ level, states, districts, localBody }), status, and lastVerifiedAt.
 * - Explicitly distinguishes: active, expired, paused, unavailable, and unverified.
 * - Never invents relief amounts, deadlines, local contacts, or guaranteed outcomes.
 */

import { INDIAN_STATES_AND_UTS } from './jurisdictions.js';

export { INDIAN_STATES_AND_UTS };

export const STALE_SOURCE_MAX_AGE_DAYS = 180;

export const PWD_DISASTER_STATUSES = Object.freeze([
  'active',
  'expired',
  'paused',
  'unavailable',
  'unverified',
]);

export const PWD_DISASTER_CATEGORIES = Object.freeze([
  { id: 'evacuation_support', label: 'Evacuation & Shelter Access' },
  { id: 'relief_access', label: 'Post-Disaster Relief Access' },
  { id: 'lost_document_replacement', label: 'Lost-Document Replacement' },
  { id: 'assistive_device_replacement', label: 'Assistive-Device Repair & Replacement' },
]);

export const PWD_SUPPORT_NEEDS = Object.freeze([
  {
    id: 'mobility_wheelchair',
    label: 'Mobility / Wheelchair or Tricycle Support',
    plainHint: 'Step-free evacuation routes, ground-floor camp cots, accessible toilets, wheelchair/tricycle repair',
  },
  {
    id: 'vision_braille',
    label: 'Blindness / Low Vision Support',
    plainHint: 'Audio/screen-reader alerts, tactile/escort guidance, cane or Braille aid replacement',
  },
  {
    id: 'hearing_communication',
    label: 'Deaf / Hard of Hearing or Speech Support',
    plainHint: 'Visual caption alerts, SMS/text communication cards, hearing aid battery/repair support',
  },
  {
    id: 'intellectual_developmental',
    label: 'Intellectual, Autism, or High-Support Care Needs',
    plainHint: 'Quiet shelter zone, caregiver/guardian accompaniment, plain-language steps',
  },
  {
    id: 'medical_power_dependent',
    label: 'Power-Dependent Assistive Equipment / Chronic Care',
    plainHint: 'Priority backup power charging at camp, non-identifying battery/supply readiness',
  },
  {
    id: 'general_caregiver',
    label: 'General PwD / Caregiver Preparedness',
    plainHint: 'All-hazard evacuation checklist, UDID/document recovery, and official contacts',
  },
]);

export const NON_GUARANTEE_DISCLAIMER =
  'Informational guide only. Civic Help Setu never collects home addresses, GPS locations, or medical diagnoses, and does not register beneficiaries, dispatch rescue, or guarantee relief amounts or assistive-device replacement. Confirm active relief camps and state provisions directly with your District Emergency Operations Centre (1077) or State Disaster Management Authority.';

const nationalJurisdiction = () => ({
  level: 'national',
  states: [],
  districts: [],
  localBody: '',
});

const stateJurisdiction = (stateName) => ({
  level: 'state',
  states: [stateName],
  districts: [],
  localBody: '',
});

export const PWD_DISASTER_RULES = Object.freeze([
  {
    id: 'rpwd-sec8-disaster-protection',
    category: 'evacuation_support',
    title: 'Equal Protection & Safety in Disasters (RPwD Act, 2016 — Section 8)',
    summary:
      'Section 8 of the Rights of Persons with Disabilities Act, 2016 entitles persons with disabilities to equal protection and safety in situations of risk, armed conflict, humanitarian emergencies, and natural disasters. National and State Disaster Management Authorities must take measures to include PwDs in disaster management activities and keep accessible records/evacuation protocols.',
    plainLanguage:
      'By law (RPwD Act Section 8), disaster authorities must include persons with disabilities in evacuation, emergency alerts, and relief camp planning.',
    status: 'active',
    issuingAuthority: 'Ministry of Law & Justice / DEPwD, Government of India',
    officialSourceUrl:
      'https://cdnbbsr.s3waas.gov.in/s3e58aea67b01fa747687f038dfde066f6/uploads/2023/10/202310161053958942.pdf',
    publicationDate: '2016-12-28',
    effectiveDate: '2017-04-19',
    dateBasis: 'Gazette of India Extraordinary dated 28 December 2016; enforced from 19 April 2017.',
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    expiresAt: null,
    supportedNeeds: [
      'mobility_wheelchair',
      'vision_braille',
      'hearing_communication',
      'intellectual_developmental',
      'medical_power_dependent',
      'general_caregiver',
    ],
    linkedRoute: '/accessible-routes',
    linkedRouteLabel: 'Inspect Accessible Evacuation Routes',
    translations: {
      hi: {
        title: 'आपदाओं में समान सुरक्षा और संरक्षण (आरपीडब्ल्यूडी अधिनियम, 2016 — धारा 8)',
        plainLanguage:
          'कानून (आरपीडब्ल्यूडी अधिनियम धारा 8) के अनुसार, आपदा प्राधिकरणों को निकासी, आपातकालीन अलर्ट और राहत शिविर योजना में दिव्यांगजनों को शामिल करना आवश्यक है।',
      },
      bn: {
        title: 'দুর্যোগে সমান সুরক্ষা ও নিরাপত্তা (আরপিডব্লিউডি আইন, ২০১৬ — ধারা ৮)',
        plainLanguage:
          'আইন অনুযায়ী (ধারা ৮), দুর্যোগ কর্তৃপক্ষকে উদ্ধার, জরুরি সতর্কতা ও ত্রাণ শিবির পরিকল্পনায় প্রতিবন্ধী ব্যক্তিদের অন্তর্ভুক্ত করতে হবে।',
      },
      ta: {
        title: 'பேரிடர்களில் சமமான பாதுகாப்பு (RPwD சட்டம், 2016 — பிரிவு 8)',
        plainLanguage:
          'சட்டப்படி (பிரிவு 8), பேரிடர் ஆணையங்கள் வெளியேற்றம், அவசர எச்சரிக்கை மற்றும் நிவாரண முகாம் திட்டமிடலில் மாற்றுத்திறனாளிகளை சேர்க்க வேண்டும்.',
      },
    },
  },
  {
    id: 'ndma-didrr-evacuation-guidelines',
    category: 'evacuation_support',
    title: 'NDMA Disability-Inclusive Disaster Risk Reduction (DiDRR) Preparedness Framework',
    summary:
      'NDMA DiDRR guidance directs State/District Disaster Management Authorities to provide multi-format early warnings (audio, visual, captioned), accessible transport/evacuation support, and barrier-free relief shelters with accessible toilets and ground-floor cots.',
    plainLanguage:
      'Early warnings should be available in both audio and visual text, and temporary relief camps should offer step-free access, ground-floor resting spaces, and accessible sanitation.',
    status: 'active',
    issuingAuthority: 'National Disaster Management Authority (NDMA), Government of India',
    officialSourceUrl: 'https://ndma.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    dateBasis: 'Published on NDMA official portal; individual state SDMA adoption orders carry separate dates.',
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    expiresAt: null,
    supportedNeeds: [
      'mobility_wheelchair',
      'vision_braille',
      'hearing_communication',
      'intellectual_developmental',
      'medical_power_dependent',
      'general_caregiver',
    ],
    linkedRoute: '/disaster-relief-board',
    linkedRouteLabel: 'View Verified Relief Camps',
    translations: {
      hi: {
        title: 'एनडीएमए दिव्यांगजन-समावेशी आपदा जोखिम न्यूनीकरण ढांचा',
        plainLanguage:
          'चेतावनी संदेश ऑडियो और दृश्य टेक्स्ट दोनों में होने चाहिए, और राहत शिविरों में रैंप, भूतल बिस्तर और सुलभ शौचालय होने चाहिए।',
      },
    },
  },
  {
    id: 'sdrf-ndrf-norms-2022-26-expired',
    category: 'relief_access',
    title: 'MHA SDRF/NDRF Relief Norms Cycle (2022–2026)',
    summary:
      'Central SDRF/NDRF relief norms reproduced in Puducherry Gazette G.O. Ms. No. 19 (19 October 2023) covered the 2022–23 to 2025–26 period ending 31 March 2026 (including disability/ex-gratia certification rules). No later 2026–31 central SDRF/NDRF norm revision has been verified here.',
    plainLanguage:
      'The 2022–2026 disaster relief norm cycle ended on 31 March 2026. Check current post-March 2026 state relief notifications with your District Collector or DEOC (1077) before relying on older rates.',
    status: 'expired',
    issuingAuthority: 'Ministry of Home Affairs / Puducherry Gazette (G.O. Ms. No. 19)',
    officialSourceUrl:
      'https://styandptg.py.gov.in/2023/OCTOBER/EXTRAORDINARYPART-I/123-PART-I%20dated%2024-10-2023.pdf',
    publicationDate: '2023-10-19',
    effectiveDate: '2022-04-01',
    dateBasis: 'Stated cycle 2022-04-01 to 2026-03-31; expired after 31 March 2026.',
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    expiresAt: '2026-03-31',
    supportedNeeds: ['mobility_wheelchair', 'vision_braille', 'hearing_communication', 'general_caregiver'],
    linkedRoute: '/relief-readiness',
    linkedRouteLabel: 'Open Relief Document Readiness Check',
    translations: {
      hi: {
        title: 'एसडीआरएफ/एनडीआरएफ राहत मानदंड चक्र (2022–2026 — अवधि समाप्त)',
        plainLanguage:
          '2022–2026 की राहत मानदंड अवधि 31 मार्च 2026 को समाप्त हो गई है। नई दरों के लिए जिला आपदा केंद्र (1077) से पुष्टि करें।',
      },
    },
  },
  {
    id: 'udid-lost-card-reissue',
    category: 'lost_document_replacement',
    title: 'Lost UDID Card & Disability Certificate Re-Download / Correction',
    summary:
      'If physical disability certificates or UDID cards are damaged or lost during a disaster, registered holders can log in to the Swavlamban portal (swavlambancard.gov.in) to download their e-UDID card or request card re-issue/profile update through the District Medical Authority / District Social Welfare Office.',
    plainLanguage:
      'You can re-download your digital UDID card on swavlambancard.gov.in or ask your District Social Welfare / Disability Office for re-issuance without repeating the full medical assessment if your record is already digitized.',
    status: 'active',
    issuingAuthority: 'Department of Empowerment of Persons with Disabilities (DEPwD), Government of India',
    officialSourceUrl: 'https://www.swavlambancard.gov.in',
    publicationDate: null,
    effectiveDate: '2017-06-15',
    dateBasis: 'Swavlamban UDID portal workflow active nationally; local district reprint turnaround times vary and are not fixed nationally.',
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    expiresAt: null,
    supportedNeeds: [
      'mobility_wheelchair',
      'vision_braille',
      'hearing_communication',
      'intellectual_developmental',
      'medical_power_dependent',
      'general_caregiver',
    ],
    linkedRoute: '/udid-journey-navigator',
    linkedRouteLabel: 'Open UDID Journey Navigator',
    translations: {
      hi: {
        title: 'खोए हुए यूडीआईडी कार्ड और दिव्यांगता प्रमाणपत्र की पुनः प्राप्ति',
        plainLanguage:
          'यदि आपदा में यूडीआईडी कार्ड खो गया है, तो swavlambancard.gov.in से ई-यूडीआईडी डाउनलोड करें या जिला समाज कल्याण कार्यालय से संपर्क करें।',
      },
    },
  },
  {
    id: 'disaster-lost-identity-docs-exemption',
    category: 'lost_document_replacement',
    title: 'Lost Aadhaar, Voter ID & Ration Card Recovery After Flood or Fire',
    summary:
      'For documents lost in floods or fire disasters, digital downloads remain active on UIDAI (myaadhaar.uidai.gov.in), ECI (voters.eci.gov.in), and NFSA (nfsa.gov.in). Many states waive police FIR/NCR requirements when disaster loss is certified by the local Tehsildar/Revenue Officer; confirm state-specific waivers before applying.',
    plainLanguage:
      'Download digital Aadhaar, Voter ID, or Ration Card copies from official portals first. In disaster loss cases, ask the local Revenue Officer / Tehsildar whether a disaster certificate replaces a police lost report.',
    status: 'active',
    issuingAuthority: 'UIDAI, Election Commission of India & Food/Civil Supplies Departments',
    officialSourceUrl: 'https://myaadhaar.uidai.gov.in',
    publicationDate: null,
    effectiveDate: '2024-01-01',
    dateBasis: 'Digital download routes active on official portals; disaster police-report waivers depend on State Revenue instructions.',
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    expiresAt: null,
    supportedNeeds: [
      'mobility_wheelchair',
      'vision_braille',
      'hearing_communication',
      'intellectual_developmental',
      'medical_power_dependent',
      'general_caregiver',
    ],
    linkedRoute: '/offline-emergency-card',
    linkedRouteLabel: 'Open Offline Emergency Card',
    translations: {
      hi: {
        title: 'बाढ़ या आग के बाद खोए आधार, मतदाता पहचान पत्र और राशन कार्ड की पुनर्प्राप्ति',
        plainLanguage:
          'आधिकारिक पोर्टल से डिजिटल कॉपी डाउनलोड करें। आपदा में खोने पर तहसीलदार/राजस्व अधिकारी से आपदा हानि प्रमाणपत्र के बारे में पूछें।',
      },
    },
  },
  {
    id: 'adip-revised-scheme-2024-period-expired',
    category: 'assistive_device_replacement',
    title: 'ADIP Assistive-Device Scheme (OM 26 Sep 2024 — 15th FC Cycle Ended 31 Mar 2026)',
    summary:
      'DEPwD Office Memorandum dated 26 September 2024 governed assistive device assessment, fitting, free maintenance (para 11.0), travel/boarding ceilings, and motorised device subsidies (Rs 50,000 ceiling) through ALIMCO, National Institutes, CRCs, and DDRCs during the 15th Finance Commission period (01.04.2022 to 31.03.2026). No official 2026–31 continuation order was found on the department pages checked.',
    plainLanguage:
      'The 2024 ADIP scheme text covers replacement/repair via ALIMCO, CRCs, and DDRCs, but its printed 15th Finance Commission period ended on 31 March 2026. Confirm current 2026–27 intake with ALIMCO (1800 180 5129) or your District Disability Office.',
    status: 'expired',
    issuingAuthority: 'Department of Empowerment of Persons with Disabilities (DEPwD), MoSJE',
    officialSourceUrl:
      'https://cdnbbsr.s3waas.gov.in/s3e58aea67b01fa747687f038dfde066f6/uploads/2024/09/202409271355861874.pdf',
    publicationDate: '2024-09-26',
    effectiveDate: '2024-09-26',
    dateBasis: 'OM dated 26 Sep 2024; para 14 limits commitments to 15th Finance Commission cycle ending 2026-03-31.',
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    expiresAt: '2026-03-31',
    supportedNeeds: ['mobility_wheelchair', 'vision_braille', 'hearing_communication', 'intellectual_developmental'],
    linkedRoute: null,
    linkedRouteLabel: '',
    translations: {
      hi: {
        title: 'एडिप सहायक उपकरण योजना (26 सितंबर 2024 आदेश — 15वां वित्त आयोग चक्र 31 मार्च 2026 को समाप्त)',
        plainLanguage:
          '2024 एडिप योजना की अवधि 31 मार्च 2026 को समाप्त हो चुकी है। नई मरम्मत या उपकरण सहायता के लिए एलिम्को (1800 180 5129) से पुष्टि करें।',
      },
    },
  },
  {
    id: 'adip-mobile-app-repair-paused',
    category: 'assistive_device_replacement',
    title: 'ADIP Mobile App Repair & New-Device Request Route',
    summary:
      'Paragraph 10.0(c) of the 26 September 2024 ADIP scheme text described a mobile app for submitting repair requests for existing assistive devices to the nearest Implementing Agency. Public launch and post-March 2026 operational status have not been confirmed, so this self-service route is marked paused/unconfirmed; approach the nearest DDRC, CRC, or ALIMCO centre directly.',
    plainLanguage:
      'Do not rely on the ADIP mobile app repair route being active without checking first. Contact the nearest District Disability Rehabilitation Centre (DDRC), CRC, or ALIMCO directly for emergency repair.',
    status: 'paused',
    issuingAuthority: 'Department of Empowerment of Persons with Disabilities (DEPwD)',
    officialSourceUrl: 'https://depwd.gov.in/en/adip-scheme/',
    publicationDate: '2024-09-26',
    effectiveDate: null,
    dateBasis: 'OM para 10.0(c) stated the app "will be launched"; live operational launch is unconfirmed.',
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    expiresAt: null,
    supportedNeeds: ['mobility_wheelchair', 'vision_braille', 'hearing_communication'],
    linkedRoute: null,
    linkedRouteLabel: '',
  },
  {
    id: 'arjun-portal-disaster-turnaround-unavailable',
    category: 'assistive_device_replacement',
    title: 'ARJUN Portal Disaster-Priority Turnaround & Online Status Details',
    summary:
      'The ARJUN portal (adip.depwd.gov.in) requires beneficiary/agency login. Publicly readable pages do not publish disaster-specific priority replacement timelines, emergency repair vouchers, or real-time stock counts.',
    plainLanguage:
      'Emergency turnaround days and online replacement request steps inside the login-gated ARJUN portal are unavailable to inspect publicly. Ask your Implementing Agency or DDRC.',
    status: 'unavailable',
    issuingAuthority: 'DEPwD / ALIMCO Implementing Agencies',
    officialSourceUrl: 'https://adip.depwd.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    dateBasis: 'Portal title readable publicly; internal login-protected forms and turnaround SLAs unavailable.',
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    expiresAt: null,
    supportedNeeds: ['mobility_wheelchair', 'vision_braille', 'hearing_communication', 'general_caregiver'],
    linkedRoute: null,
    linkedRouteLabel: '',
  },
  {
    id: 'delhi-ddma-accessible-evacuation',
    category: 'evacuation_support',
    title: 'Delhi DDMA Accessible Evacuation & Shelter Coordination',
    summary:
      'Delhi Disaster Management Authority publishes district emergency control guidance and coordinates designated shelters audited in Civic Help Setu evacuation route records. Dedicated door-to-door wheelchair transport booking numbers per ward are not published on the central portal and must be confirmed with DDMA/DEOC 1077.',
    plainLanguage:
      'In Delhi, check step-free evacuation routes and call DDMA 1077 early if a person with disability needs assisted evacuation.',
    status: 'active',
    issuingAuthority: 'Delhi Disaster Management Authority (DDMA), Govt. of NCT of Delhi',
    officialSourceUrl: 'https://delhi.gov.in/disaster-management',
    publicationDate: null,
    effectiveDate: null,
    dateBasis: 'Confirmed on DDMA official portal; specific ward transport schedules unavailable without DEOC confirmation.',
    jurisdiction: stateJurisdiction('Delhi'),
    lastVerifiedAt: '2026-12-19',
    expiresAt: null,
    supportedNeeds: ['mobility_wheelchair', 'vision_braille', 'hearing_communication', 'general_caregiver'],
    linkedRoute: '/accessible-routes',
    linkedRouteLabel: 'Inspect Delhi Accessible Routes',
  },
  {
    id: 'up-relief-commissioner-accessible-camps',
    category: 'relief_access',
    title: 'Uttar Pradesh Relief Commissioner Accessible Camp & DEOC Provisions',
    summary:
      'UP Relief Commissioner (rahat.up.gov.in) and District Emergency Operations Centres (1070 / 1077) coordinate flood and heatwave relief camps with accessibility checks (ramps, ground-floor cots, illuminated paths, accessible sanitation). Dedicated post-disaster assistive-device replacement cash tariffs are not verified in state relief norms.',
    plainLanguage:
      'In Uttar Pradesh, call 1070 or 1077 for accessible relief camp locations. Ask the District Magistrate / DEOC or District Divyangjan Empowerment Officer about emergency device repair.',
    status: 'active',
    issuingAuthority: 'Relief Commissioner & UPSDMA, Government of Uttar Pradesh',
    officialSourceUrl: 'https://rahat.up.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    dateBasis: 'Official portal verified; post-disaster assistive-device cash tariffs unverified and omitted.',
    jurisdiction: stateJurisdiction('Uttar Pradesh'),
    lastVerifiedAt: '2026-12-19',
    expiresAt: null,
    supportedNeeds: [
      'mobility_wheelchair',
      'vision_braille',
      'hearing_communication',
      'intellectual_developmental',
      'general_caregiver',
    ],
    linkedRoute: '/disaster-relief-board',
    linkedRouteLabel: 'Open UP Disaster Relief Board',
  },
  {
    id: 'tn-scd-assistive-device-route',
    category: 'assistive_device_replacement',
    title: 'Tamil Nadu Commissionerate for Welfare of the Differently Abled — Assistive Devices',
    summary:
      'Tamil Nadu provides district-level applications for tricycles, foldable wheelchairs, battery-operated wheelchairs, modified CP wheelchairs, and retrofitted scooters through the District Differently Abled Welfare Officer (pages updated April 2024; helpline 044-28444940). Post-disaster fast-track replacement timelines and current-year stock windows are not stated on those pages.',
    plainLanguage:
      'In Tamil Nadu, contact your District Differently Abled Welfare Officer (or helpline 044-28444940) for assistive device replacement. Disaster fast-track turnaround timelines are unverified.',
    status: 'active',
    issuingAuthority: 'Commissionerate for Welfare of the Differently Abled, Government of Tamil Nadu',
    officialSourceUrl: 'https://www.scd.tn.gov.in/assistive_device.php',
    publicationDate: null,
    effectiveDate: '2024-04-01',
    dateBasis: 'Department pages print footer "Last Update April 2024"; current-year disaster fast-track timelines unavailable.',
    jurisdiction: stateJurisdiction('Tamil Nadu'),
    lastVerifiedAt: '2026-12-19',
    expiresAt: null,
    supportedNeeds: ['mobility_wheelchair', 'intellectual_developmental'],
    linkedRoute: null,
    linkedRouteLabel: '',
  },
  {
    id: 'karnataka-dwdsc-udid-facilitation',
    category: 'lost_document_replacement',
    title: 'Karnataka Differently Abled & Senior Citizens Empowerment — UDID & State Facilitation',
    summary:
      'Karnataka Department for Empowerment of Differently Abled & Senior Citizens coordinates District Medical Boards and UDID facilitation alongside Swavlamban. Separate Karnataka SDMA post-disaster assistive-device replacement cash limits remain unverified.',
    plainLanguage:
      'In Karnataka, use swavlambancard.gov.in or contact the District Differently Abled Welfare Office for lost UDID card recovery; ask SDMA/DEOC 1077 for disaster relief camp access.',
    status: 'active',
    issuingAuthority: 'Dept. for Empowerment of Differently Abled & Senior Citizens, Govt. of Karnataka',
    officialSourceUrl: 'https://dwdsc.karnataka.gov.in',
    publicationDate: null,
    effectiveDate: null,
    dateBasis: 'Official department portal verified; state disaster assistive-device grant rules unverified.',
    jurisdiction: stateJurisdiction('Karnataka'),
    lastVerifiedAt: '2026-12-19',
    expiresAt: null,
    supportedNeeds: ['mobility_wheelchair', 'vision_braille', 'hearing_communication', 'general_caregiver'],
    linkedRoute: '/udid-journey-navigator',
    linkedRouteLabel: 'Open UDID Journey Navigator',
  },
  {
    id: 'unverified-state-disaster-assistive-grant',
    category: 'assistive_device_replacement',
    title: 'State-Specific Post-Disaster Assistive-Device Replacement Grants (Unverified)',
    summary:
      'Most State Disaster Management Authorities do not publish uniform, machine-verifiable reimbursement amounts or replacement turnaround deadlines specifically for damaged wheelchairs, hearing aids, or visual aids. Civic Help Setu labels this unverified rather than guessing amounts or deadlines.',
    plainLanguage:
      'No guaranteed state reimbursement amount or replacement deadline is confirmed here for most states. Ask your District Collector / DEOC (1077) and District Disability Welfare Office for current relief orders.',
    status: 'unverified',
    issuingAuthority: 'Respective State Disaster Management Authorities (SDMAs)',
    officialSourceUrl: 'https://ndma.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    dateBasis: 'Checked national NDMA directory; state-by-state disaster device replacement circulars not published uniformly.',
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    expiresAt: null,
    supportedNeeds: [
      'mobility_wheelchair',
      'vision_braille',
      'hearing_communication',
      'intellectual_developmental',
      'medical_power_dependent',
      'general_caregiver',
    ],
    linkedRoute: null,
    linkedRouteLabel: '',
  },
]);

const VERIFIED_STATE_OVERRIDES = {
  Delhi: {
    status: 'active',
    issuingAuthority: 'Delhi Disaster Management Authority (DDMA), Govt. of NCT of Delhi',
    officialSourceUrl: 'https://delhi.gov.in/disaster-management',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-19',
    evacuationProvision: 'DDMA shelter & accessible route framework active (linked to audited route records). Door-to-door accessible transport schedule unavailable online — call 1077.',
    reliefAccessProvision: 'General camp access and 1077 helpline verified; dedicated PwD relief supplement amount unverified.',
    lostDocumentProvision: 'Swavlamban UDID (swavlambancard.gov.in), e-Aadhaar, and ECI Form 8 digital/reprint routes active; state disaster NCR waiver unverified.',
    assistiveDeviceProvision: 'National ADIP 2022–26 cycle expired 2026-03-31; confirm active DDRC/ALIMCO camps with District Social Welfare Office.',
  },
  'Uttar Pradesh': {
    status: 'active',
    issuingAuthority: 'Relief Commissioner & UPSDMA, Government of Uttar Pradesh',
    officialSourceUrl: 'https://rahat.up.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-19',
    evacuationProvision: 'DEOC 1077 & Relief Commissioner 1070 coordination active; shelter accessibility checks (ramps, ground-floor cots, lit paths) documented in relief camp norms.',
    reliefAccessProvision: 'District relief camps and 1070/1077 helplines verified; confirm camp ramp/sanitation status before travel.',
    lostDocumentProvision: 'Swavlamban UDID and digital Aadhaar/Voter/Ration portals active; ask local Tehsildar/SDM about flood-loss certification.',
    assistiveDeviceProvision: 'State-specific post-disaster assistive-device replacement cash amount unverified; contact District Divyangjan Empowerment Officer or ALIMCO (1800 180 5129).',
  },
  'Tamil Nadu': {
    status: 'active',
    issuingAuthority: 'Commissionerate for Welfare of the Differently Abled, Government of Tamil Nadu',
    officialSourceUrl: 'https://www.scd.tn.gov.in/assistive_device.php',
    publicationDate: null,
    effectiveDate: '2024-04-01',
    lastVerifiedAt: '2026-12-19',
    evacuationProvision: 'TN SDMA PwD-specific evacuation transport roster unverified on assistive-device pages; contact District Emergency Control (1077).',
    reliefAccessProvision: 'State-level PwD disaster relief supplement circular unverified; confirm with District Collector / DEOC (1077).',
    lostDocumentProvision: 'UDID / National Identity Card for Differently Abled replacement handled via District Differently Abled Welfare Officer and Swavlamban.',
    assistiveDeviceProvision: 'Tricycle, wheelchair, battery wheelchair, and CP wheelchair schemes documented (updated April 2024); helpline 044-28444940; current-year disaster fast-track window unavailable.',
  },
  Karnataka: {
    status: 'active',
    issuingAuthority: 'Dept. for Empowerment of Differently Abled & Senior Citizens, Govt. of Karnataka',
    officialSourceUrl: 'https://dwdsc.karnataka.gov.in',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-19',
    evacuationProvision: 'Karnataka SDMA PwD evacuation vehicle protocol unverified here; contact District Disaster Control (1077).',
    reliefAccessProvision: 'State-specific PwD disaster relief supplement unverified; confirm with District Administration.',
    lostDocumentProvision: 'UDID & Disability Certificate facilitation verified via Swavlamban and District Medical Boards.',
    assistiveDeviceProvision: 'State disaster device replacement cash norm unverified; check with District Disabled Welfare Office / DDRC.',
  },
  Puducherry: {
    status: 'expired',
    issuingAuthority: 'Government of Puducherry (G.O. Ms. No. 19 dated 19 October 2023)',
    officialSourceUrl:
      'https://styandptg.py.gov.in/2023/OCTOBER/EXTRAORDINARYPART-I/123-PART-I%20dated%2024-10-2023.pdf',
    publicationDate: '2023-10-19',
    effectiveDate: '2022-04-01',
    expiresAt: '2026-03-31',
    lastVerifiedAt: '2026-12-19',
    evacuationProvision: 'Puducherry SDMA PwD evacuation transport roster unverified; contact DEOC 1077.',
    reliefAccessProvision: 'Reproduced MHA SDRF/NDRF norms (2022–26) ended on 31 March 2026 — marked expired until newer Gazette order is verified.',
    lostDocumentProvision: 'Swavlamban UDID and national digital portals active.',
    assistiveDeviceProvision: 'Post-disaster assistive-device replacement provision unverified in G.O. Ms. No. 19.',
  },
};

export const PWD_STATE_PROVISIONS = Object.freeze(
  INDIAN_STATES_AND_UTS.map((stateName) => {
    const override = VERIFIED_STATE_OVERRIDES[stateName];
    if (override) {
      return {
        id: `state-provision-${stateName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        stateName,
        jurisdiction: stateJurisdiction(stateName),
        ...override,
      };
    }
    return {
      id: `state-provision-${stateName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      stateName,
      jurisdiction: stateJurisdiction(stateName),
      status: 'unverified',
      issuingAuthority: `${stateName} State Disaster Management Authority (SDMA) — Unverified`,
      officialSourceUrl: 'https://ndma.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      expiresAt: null,
      lastVerifiedAt: '2026-12-19',
      evacuationProvision: `State SDMA PwD evacuation support provisions for ${stateName} have not yet been verified. Do not assume accessible transport is arranged automatically; contact DEOC 1077.`,
      reliefAccessProvision: `State-specific PwD relief rules or additional ex-gratia provisions for ${stateName} are unverified.`,
      lostDocumentProvision: 'National Swavlamban UDID (swavlambancard.gov.in), UIDAI, and ECI portals apply, while state disaster fee/NCR waivers are unverified.',
      assistiveDeviceProvision: `State-level post-disaster assistive-device repair or replacement rules for ${stateName} are unverified. Ask the District Social Welfare / Disability Office or ALIMCO (1800 180 5129).`,
    };
  })
);

export const PWD_OFFICIAL_CONTACTS = Object.freeze([
  {
    id: 'contact-erss-112',
    label: 'National Emergency Response Support System (Police, Fire, Ambulance)',
    number: '112',
    hours: '24x7 Toll-Free',
    scope: 'Emergency evacuation & immediate rescue assistance',
    status: 'active',
    issuingAuthority: 'Ministry of Home Affairs, Government of India',
    officialSourceUrl: 'https://112.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
  },
  {
    id: 'contact-ndma-1070',
    label: 'National / State Disaster Management Control Room',
    number: '1070',
    hours: '24x7 Toll-Free',
    scope: 'State Disaster Management Authority / Relief Commissioner coordination',
    status: 'active',
    issuingAuthority: 'National Disaster Management Authority (NDMA)',
    officialSourceUrl: 'https://ndma.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
  },
  {
    id: 'contact-deoc-1077',
    label: 'District Emergency Operations Centre (DEOC)',
    number: '1077',
    hours: '24x7 (District availability varies)',
    scope: 'Local shelter accessibility, accessible transport & district relief desk',
    status: 'active',
    issuingAuthority: 'District Disaster Management Authorities (via NDMA framework)',
    officialSourceUrl: 'https://ndma.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
  },
  {
    id: 'contact-ambulance-108',
    label: 'Emergency Medical & Ambulance Service',
    number: '108',
    hours: '24x7 Toll-Free',
    scope: 'Medical transport & emergency health assistance',
    status: 'active',
    issuingAuthority: 'National Health Mission (MoHFW)',
    officialSourceUrl: 'https://nhm.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
  },
  {
    id: 'contact-elderline-14567',
    label: 'Elder Line (Senior Citizens & Older PwDs)',
    number: '14567',
    hours: '8:00 AM – 8:00 PM',
    scope: 'Rescue, shelter referral & support for older persons including older PwDs',
    status: 'active',
    issuingAuthority: 'Ministry of Social Justice & Empowerment',
    officialSourceUrl: 'https://socialjustice.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
  },
  {
    id: 'contact-alimco-adip',
    label: 'ALIMCO / ADIP Assistive Device Helpline',
    number: '18001805129',
    displayNumber: '1800 180 5129',
    hours: 'Check working hours on DEPwD page before calling',
    scope: 'Assistive device repair/replacement enquiries & Implementing Agency guidance',
    status: 'active',
    issuingAuthority: 'Department of Empowerment of Persons with Disabilities (DEPwD)',
    officialSourceUrl: 'https://depwd.gov.in/en/adip-scheme/',
    publicationDate: '2024-09-26',
    effectiveDate: null,
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
  },
  {
    id: 'contact-tn-scd',
    label: 'Tamil Nadu Differently Abled Welfare Technical Officer',
    number: '04428444940',
    displayNumber: '044-28444940',
    hours: 'Office hours (confirm on official site)',
    scope: 'Tamil Nadu State assistive-device grievances & district officer escalation',
    status: 'active',
    issuingAuthority: 'Commissionerate for Welfare of the Differently Abled, Tamil Nadu',
    officialSourceUrl: 'https://www.scd.tn.gov.in/assistive_device.php',
    publicationDate: null,
    effectiveDate: '2024-04-01',
    jurisdiction: stateJurisdiction('Tamil Nadu'),
    lastVerifiedAt: '2026-12-19',
  },
]);

export const PWD_PREPAREDNESS_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'prep_waterproof_docs',
    category: 'documents',
    label: 'Keep copies of UDID / Disability Certificate and photo ID in a waterproof pouch (and offline digital copy)',
    essential: true,
    sourceLabel: 'NDMA & Swavlamban guidance',
  },
  {
    id: 'prep_device_spares',
    category: 'assistive_device',
    label: 'Pack spare assistive-device essentials (hearing-aid batteries, wheelchair puncture kit, cane tip, glasses, chargers/power bank)',
    essential: true,
    sourceLabel: 'NDMA DiDRR preparedness checklist',
  },
  {
    id: 'prep_device_label',
    category: 'assistive_device',
    label: 'Note device type/model name on paper inside your bag (never store personal Aadhaar/address on public maps)',
    essential: true,
    sourceLabel: 'DEPwD / ALIMCO repair preparedness',
  },
  {
    id: 'prep_communication_card',
    category: 'communication',
    label: 'Prepare a plain-language emergency communication card stating preferred communication or access support (no sensitive IDs)',
    essential: true,
    sourceLabel: 'NDMA DiDRR inclusive rescue guidance',
  },
  {
    id: 'prep_accessible_shelter',
    category: 'evacuation',
    label: 'Verify nearest step-free relief camp or DEOC (1077) contact before flood/cyclone/heatwave season',
    essential: true,
    sourceLabel: 'NDMA & DDMA relief shelter norms',
  },
  {
    id: 'prep_medication_non_public',
    category: 'health',
    label: 'Pack a 3-to-5 day essential supply kit offline; keep medical details private and off public tools',
    essential: false,
    sourceLabel: 'NDMA emergency survival kit',
  },
]);

export const ACCESSIBLE_ALERT_CHANNELS = Object.freeze([
  {
    id: 'visual_high_contrast',
    label: 'High-contrast visual alert banners',
    description: 'Highlights active warnings and status notices with high-contrast borders and bold icons.',
  },
  {
    id: 'captioned_plain_text',
    label: 'Plain-language text & captions',
    description: 'Shows short, jargon-free action sentences suitable for screen readers and low-bandwidth SMS.',
  },
  {
    id: 'spoken_readout',
    label: 'Screen-reader / speech synthesis button',
    description: 'Provides one-click spoken alert summary via the device speech synthesizer.',
  },
  {
    id: 'reduced_sensory',
    label: 'Quiet / non-flashing visual cue',
    description: 'Avoids flashing or jarring motion while keeping emergency warnings clear.',
  },
]);
