/**
 * Authoritative source registry, recognised volunteer programme guidance,
 * clearly labelled illustrative expired/unverified test examples, role
 * boundaries, safeguarding guidance, and privacy-safe document prep checklist
 * for Community Emergency Volunteer Registration & Credential Verification (#8046).
 *
 * PRIVACY RULE: Never add personal volunteer rosters, names, phone numbers,
 * personal email addresses, home addresses, or unverified intake timelines.
 */

export const GUIDE_META = {
  id: 'community-emergency-volunteer-guide',
  issueNumber: 8046,
  referenceDate: '2026-12-30',
  staleThresholdDays: 90,
  title: 'Community Emergency Volunteer Registration and Credential Verification Guide',
  shortTitle: 'Emergency Volunteer Guide',
  summary:
    'Plain-language guidance for residents who want to volunteer through recognised government or authorised relief organisations. Check official registration pathways, identity verification, safeguarding rules, role boundaries, and credential claims without exposing personal data.',
  disclaimer:
    'Civic Help Setu does not register volunteers, issue credentials, verify individual ID cards in real time, maintain a public volunteer roster, or confirm live batch availability. Confirm every detail directly on the responsible official portal before sharing documents or attending training.',
};

export const OFFICIAL_HOST_ALLOWLIST = [
  'ndma.gov.in',
  'aapdamitra.ndma.gov.in',
  'civildefencevolunteers.gov.in',
  'dgfscdhg.gov.in',
  'citizen.indianredcross.org',
  'indianredcross.org',
  'mybharat.gov.in',
  'nss.gov.in',
  'services.india.gov.in',
  'india.gov.in',
];

export const OFFICIAL_SOURCES = [
  {
    id: 'src-ndma-aapda-mitra',
    title: 'Aapda Mitra & Yuva Aapda Mitra Scheme Portal',
    authority: 'National Disaster Management Authority (NDMA), Ministry of Home Affairs',
    owner: 'NDMA Community-Based Disaster Risk Reduction Division (with SDMA/DDMA)',
    jurisdiction: 'All-India (implemented via State/UT SDMAs & District DDMAs)',
    url: 'https://aapdamitra.ndma.gov.in/',
    lastVerified: '2026-12-30',
    reviewCadenceDays: 90,
    availabilityStatus: 'reachable',
    dataKind: 'official_portal',
    uncertaintyNote:
      'Portal URL and scheme purpose verified; active district-level batch dates, age cutoffs, and local onboarding seats vary by SDMA/DDMA and are not listed here.',
  },
  {
    id: 'src-ndma-main',
    title: 'National Disaster Management Authority Official Website',
    authority: 'National Disaster Management Authority (NDMA), Government of India',
    owner: 'NDMA Public Information & Policy Unit',
    jurisdiction: 'All-India (Central Framework)',
    url: 'https://ndma.gov.in/',
    lastVerified: '2026-12-30',
    reviewCadenceDays: 90,
    availabilityStatus: 'reachable',
    dataKind: 'official_portal',
    uncertaintyNote:
      'Official national policy portal; operational volunteering is routed through State/UT and District Disaster Management Authorities.',
  },
  {
    id: 'src-civil-defence',
    title: 'Civil Defence Volunteers Official Portal',
    authority: 'Directorate General Fire Services, Civil Defence & Home Guards (MHA)',
    owner: 'DGFSCDHG / State Civil Defence Directorates',
    jurisdiction: 'All-India (implemented by State/UT Civil Defence offices)',
    url: 'https://civildefencevolunteers.gov.in/',
    lastVerified: '2026-12-30',
    reviewCadenceDays: 90,
    availabilityStatus: 'reachable',
    dataKind: 'official_portal',
    uncertaintyNote:
      'Portal URL verified; enrolment windows, police verification steps, and training locations are decided by the respective State/UT or district Civil Defence controller.',
  },
  {
    id: 'src-dgfscdhg',
    title: 'Directorate General Fire Services, Civil Defence & Home Guards',
    authority: 'Ministry of Home Affairs, Government of India',
    owner: 'DGFSCDHG Headquarters',
    jurisdiction: 'All-India (Central Directorate)',
    url: 'https://dgfscdhg.gov.in/',
    lastVerified: '2026-12-30',
    reviewCadenceDays: 90,
    availabilityStatus: 'reachable',
    dataKind: 'official_portal',
    uncertaintyNote:
      'Reference directorate website for Civil Defence and Home Guards framework; verify local notices before applying.',
  },
  {
    id: 'src-ircs-citizen',
    title: 'Indian Red Cross Society Citizen & Volunteer Portal',
    authority: 'Indian Red Cross Society (IRCS)',
    owner: 'IRCS National Headquarters & State/District Branches',
    jurisdiction: 'All-India (branch-level onboarding)',
    url: 'https://citizen.indianredcross.org/',
    lastVerified: '2026-12-30',
    reviewCadenceDays: 90,
    availabilityStatus: 'reachable',
    dataKind: 'official_portal',
    uncertaintyNote:
      'Official volunteer registration gateway verified; training schedules, first-aid course requirements, and branch acceptance vary by district branch.',
  },
  {
    id: 'src-ircs-main',
    title: 'Indian Red Cross Society Official Website',
    authority: 'Indian Red Cross Society (IRCS)',
    owner: 'IRCS National Headquarters',
    jurisdiction: 'All-India',
    url: 'https://www.indianredcross.org/',
    lastVerified: '2026-12-30',
    reviewCadenceDays: 90,
    availabilityStatus: 'reachable',
    dataKind: 'official_portal',
    uncertaintyNote:
      'Main institutional website for confirming branch affiliation and official notices.',
  },
  {
    id: 'src-mybharat',
    title: 'MY Bharat (Mera Yuva Bharat) Official Platform',
    authority: 'Ministry of Youth Affairs and Sports, Government of India',
    owner: 'Department of Youth Affairs, MoYAS',
    jurisdiction: 'All-India (youth engagement & disaster-readiness partnerships)',
    url: 'https://mybharat.gov.in/',
    lastVerified: '2026-12-30',
    reviewCadenceDays: 90,
    availabilityStatus: 'reachable',
    dataKind: 'official_portal',
    uncertaintyNote:
      'General youth volunteer platform that coordinates with authorised disaster-readiness drives such as Yuva Aapda Mitra; membership alone is not emergency deployment authorisation.',
  },
  {
    id: 'src-nss',
    title: 'National Service Scheme (NSS) Official Portal',
    authority: 'Ministry of Youth Affairs and Sports, Government of India',
    owner: 'NSS Directorate & Institutional Programme Officers',
    jurisdiction: 'All-India (enrolled students via recognised institutions)',
    url: 'https://nss.gov.in/',
    lastVerified: '2026-12-30',
    reviewCadenceDays: 90,
    availabilityStatus: 'reachable',
    dataKind: 'official_portal',
    uncertaintyNote:
      'Student-unit programme administered through affiliated schools, colleges, and universities; confirm emergency deployment authorisation with the unit and DDMA.',
  },
  {
    id: 'src-state-ddma-unavailable',
    title: 'Illustrative Example: Unreachable District Volunteer Notice Feed',
    authority: 'District Disaster Management Authority (Illustrative Placeholder)',
    owner: 'Example only — confirm your actual district DDMA portal',
    jurisdiction: 'District-level (Illustrative Example)',
    url: 'https://services.india.gov.in/',
    lastVerified: '2026-06-15',
    reviewCadenceDays: 90,
    availabilityStatus: 'unavailable',
    dataKind: 'illustrative_example',
    uncertaintyNote:
      'Illustrative unavailable-source record demonstrating how Civic Help Setu handles stale or unreachable local feeds without fabricating availability or approval status.',
  },
];

export const RECOGNITION_TIERS = {
  government: {
    id: 'government',
    label: 'Government Programme',
    symbol: '✓',
    description: 'Statutory or government-managed volunteer framework.',
  },
  authorised_relief: {
    id: 'authorised_relief',
    label: 'Authorised Relief Organisation',
    symbol: '✓',
    description: 'Established statutory or officially recognised humanitarian body.',
  },
  informal_unverified: {
    id: 'informal_unverified',
    label: 'Unverified / Informal Group',
    symbol: '!',
    description: 'Not recognised as an approved government emergency responder.',
  },
  expired_archive: {
    id: 'expired_archive',
    label: 'Expired / Archived Example',
    symbol: '⊘',
    description: 'No longer active for onboarding or credential validity.',
  },
};

export const ROLE_AREAS = [
  'Community First Response',
  'Civil Defence & Evacuation Support',
  'First Aid & Relief Logistics',
  'Youth Preparedness & Awareness',
  'Communication & Helpdesk Support',
];

export const VOLUNTEER_PROGRAMMES = [
  {
    id: 'prog-aapda-mitra',
    title: 'Aapda Mitra & Yuva Aapda Mitra Scheme',
    aliases: ['aapda mitra', 'yuva aapda mitra', 'yams', 'ndma volunteer'],
    issuingAuthority: 'National Disaster Management Authority (NDMA) with SDMA/DDMA',
    jurisdiction: 'All-India (State/District execution)',
    recognitionTier: 'government',
    roleAreas: ['Community First Response', 'Civil Defence & Evacuation Support', 'First Aid & Relief Logistics'],
    sourceId: 'src-ndma-aapda-mitra',
    secondarySourceId: 'src-ndma-main',
    officialRegistrationPath:
      'Register via the official Aapda Mitra portal or follow your State/District Disaster Management Authority onboarding notification.',
    trainingOverview:
      'Structured disaster-preparedness training covering basic first aid, CPR, safe evacuation support, and early-hours response coordination prior to specialist arrival.',
    identityVerificationOverview:
      'Identity verification and digital ID issuance are handled exclusively through NDMA/SDMA/DDMA official processes and designated training centres.',
    safeguardingOverview:
      'Volunteers operate under DDMA/incident-command supervision and must stay within trained, assigned duties.',
    expiryStatus: 'active',
    expiresOn: null,
    lastVerified: '2026-12-30',
    dataKind: 'official_guidance',
    uncertaintyNote:
      'Intake windows, age criteria, and partner youth cohorts depend on the active SDMA/DDMA batch notice. Confirm directly on aapdamitra.ndma.gov.in.',
  },
  {
    id: 'prog-civil-defence',
    title: 'Civil Defence Volunteers',
    aliases: ['civil defence', 'civil defense', 'dgfscdhg', 'warden volunteer'],
    issuingAuthority: 'Directorate General Fire Services, Civil Defence & Home Guards (MHA)',
    jurisdiction: 'All-India (State/UT Civil Defence controllers)',
    recognitionTier: 'government',
    roleAreas: ['Civil Defence & Evacuation Support', 'Communication & Helpdesk Support'],
    sourceId: 'src-civil-defence',
    secondarySourceId: 'src-dgfscdhg',
    officialRegistrationPath:
      'Submit enquiries or enrolment applications only through the official Civil Defence Volunteers portal or your district Civil Defence office.',
    trainingOverview:
      'Role-based civil defence orientation and periodic drills assigned by the State/UT directorate after enrolment approval.',
    identityVerificationOverview:
      'Formal enrolment includes official identity and background verification handled by the competent State/UT authority.',
    safeguardingOverview:
      'Volunteers must follow official command chains, carry valid issued ID only when tasked, and never claim policing powers outside authorised orders.',
    expiryStatus: 'active',
    expiresOn: null,
    lastVerified: '2026-12-30',
    dataKind: 'official_guidance',
    uncertaintyNote:
      'Local eligibility, verification steps, and training dates are published by State/UT offices. No availability timeline is asserted here.',
  },
  {
    id: 'prog-ircs-volunteer',
    title: 'Indian Red Cross Society Volunteer Programme',
    aliases: ['indian red cross', 'red cross', 'ircs', 'ircs volunteer'],
    issuingAuthority: 'Indian Red Cross Society (IRCS)',
    jurisdiction: 'All-India (National, State & District Branches)',
    recognitionTier: 'authorised_relief',
    roleAreas: ['First Aid & Relief Logistics', 'Community First Response', 'Communication & Helpdesk Support'],
    sourceId: 'src-ircs-citizen',
    secondarySourceId: 'src-ircs-main',
    officialRegistrationPath:
      'Use the official IRCS citizen and volunteer portal or verify directly with your authorised district Red Cross branch.',
    trainingOverview:
      'Branch-level induction and certified first-aid/relief training tracks governed by IRCS guidelines.',
    identityVerificationOverview:
      'Membership and volunteer verification are conducted through the IRCS portal and local branch office; keep personal ID copies off informal chat groups.',
    safeguardingOverview:
      'Adhere to humanitarian neutrality, confidentiality of affected residents, and branch supervision rules.',
    expiryStatus: 'active',
    expiresOn: null,
    lastVerified: '2026-12-30',
    dataKind: 'official_guidance',
    uncertaintyNote:
      'Course offerings and certificate validity/renewal intervals vary by branch and course type. Verify directly on citizen.indianredcross.org.',
  },
  {
    id: 'prog-mybharat-youth',
    title: 'MY Bharat Youth Preparedness Volunteering',
    aliases: ['my bharat', 'mybharat', 'mera yuva bharat'],
    issuingAuthority: 'Ministry of Youth Affairs and Sports, Government of India',
    jurisdiction: 'All-India (Youth platform; partner drives)',
    recognitionTier: 'government',
    roleAreas: ['Youth Preparedness & Awareness', 'Communication & Helpdesk Support'],
    sourceId: 'src-mybharat',
    secondarySourceId: 'src-ndma-aapda-mitra',
    officialRegistrationPath:
      'Create a profile only on mybharat.gov.in and look for officially tagged disaster-preparedness or Yuva Aapda Mitra opportunities.',
    trainingOverview:
      'Civic and preparedness activities hosted by authorised partner agencies. Check whether a specific event includes certified emergency training.',
    identityVerificationOverview:
      'Platform verification does not by itself authorise field disaster deployment; confirm task-specific credentials with the host authority.',
    safeguardingOverview:
      'Youth participants require clear supervision, parental/institutional consent where applicable, and non-hazardous role assignments.',
    expiryStatus: 'active',
    expiresOn: null,
    lastVerified: '2026-12-30',
    dataKind: 'official_guidance',
    uncertaintyNote:
      'A general MY Bharat account is not a standalone emergency-responder credential. Check event-specific authorisation.',
  },
  {
    id: 'prog-nss-emergency-support',
    title: 'National Service Scheme (NSS) Preparedness Units',
    aliases: ['nss', 'national service scheme'],
    issuingAuthority: 'Ministry of Youth Affairs and Sports (via recognised institutions)',
    jurisdiction: 'All-India (Institutional student units)',
    recognitionTier: 'government',
    roleAreas: ['Youth Preparedness & Awareness', 'First Aid & Relief Logistics', 'Communication & Helpdesk Support'],
    sourceId: 'src-nss',
    secondarySourceId: 'src-ndma-aapda-mitra',
    officialRegistrationPath:
      'Enrol through the NSS Programme Officer at a recognised school, college, or university listed under official NSS channels.',
    trainingOverview:
      'Community awareness, relief-collection logistics, and authorised preparedness camps coordinated with local authorities.',
    identityVerificationOverview:
      'Student enrolment and participation records are verified by the educational institution and NSS Programme Officer.',
    safeguardingOverview:
      'Students must remain under institutional faculty supervision and must not undertake specialist rescue or medical tasks.',
    expiryStatus: 'active',
    expiresOn: null,
    lastVerified: '2026-12-30',
    dataKind: 'official_guidance',
    uncertaintyNote:
      'NSS service certificates confirm community service participation, not independent emergency-response licensing.',
  },
  {
    id: 'prog-illustrative-expired',
    title: 'Illustrative Example: Expired 2023–2024 Preparedness Cohort Certificate',
    aliases: ['old cohort', 'expired cohort', '2023 volunteer certificate', 'expired safety certificate'],
    issuingAuthority: 'Illustrative Closed Training Batch (Not Active)',
    jurisdiction: 'Illustrative Example (Expired)',
    recognitionTier: 'expired_archive',
    roleAreas: ['Community First Response'],
    sourceId: 'src-state-ddma-unavailable',
    secondarySourceId: null,
    officialRegistrationPath:
      'Closed — do not rely on an expired batch certificate for deployment or active onboarding.',
    trainingOverview:
      'Demonstrates how expired or unrenewed certificates are clearly separated from active recognised pathways.',
    identityVerificationOverview:
      'Expired badges are not valid responder credentials; seek a current refresher batch through your DDMA or recognised authority.',
    safeguardingOverview:
      'Never deploy under an expired badge without current authority re-approval.',
    expiryStatus: 'expired',
    expiresOn: '2024-03-31',
    lastVerified: '2026-06-15',
    dataKind: 'illustrative_example',
    uncertaintyNote:
      'Illustrative test record only (not an actual government closure notice). Demonstrates expired-programme handling and stale-source flagging.',
  },
  {
    id: 'prog-illustrative-unverified',
    title: 'Illustrative Example: Unverified Social-Media "Rapid Squad" Badge',
    aliases: ['rapid squad', 'whatsapp rescue group', 'informal squad', 'unverified badge', 'private rescue pass'],
    issuingAuthority: 'Unverified Informal Group (Not Approved)',
    jurisdiction: 'Unverified / Unknown',
    recognitionTier: 'informal_unverified',
    roleAreas: ['Communication & Helpdesk Support'],
    sourceId: null,
    secondarySourceId: null,
    officialRegistrationPath:
      'No verified official government or authorised relief organisation registration pathway.',
    trainingOverview:
      'No verified accredited curriculum, assessment record, or renewal oversight.',
    identityVerificationOverview:
      'Never send Aadhaar copies, OTPs, bank details, or registration fees to informal chat groups claiming responder status.',
    safeguardingOverview:
      'Unverified groups lack accountable safeguarding oversight and official command authority.',
    expiryStatus: 'unverified',
    expiresOn: null,
    lastVerified: null,
    dataKind: 'illustrative_example',
    uncertaintyNote:
      'Illustrative warning example only. Unverified groups are never presented as approved emergency responders.',
  },
];

export const ROLE_BOUNDARIES = [
  {
    id: 'bound-allowed-helpdesk',
    category: 'Permitted Support (When Authorised)',
    status: 'permitted',
    title: 'Information & Helpdesk Relay',
    detail:
      'Sharing officially published advisories, shelter locations, and helpline directions without modifying dates, eligibility, or warning levels.',
  },
  {
    id: 'bound-allowed-logistics',
    category: 'Permitted Support (When Authorised)',
    status: 'permitted',
    title: 'Supervised Relief & Logistics Support',
    detail:
      'Sorting supplies, assisting accessibility queues, or supporting registration desks strictly under the supervision of a recognised authority or branch.',
  },
  {
    id: 'bound-allowed-evac',
    category: 'Permitted Support (When Authorised)',
    status: 'permitted',
    title: 'Trained Early-Hours Assistance',
    detail:
      'Tasks explicitly covered by your current, non-expired training certificate and active DDMA/Civil Defence/IRCS tasking order.',
  },
  {
    id: 'bound-prohibited-medical',
    category: 'Prohibited Outside Authorisation',
    status: 'prohibited',
    title: 'Clinical Care, Diagnosis, or Prescriptions',
    detail:
      'Do not diagnose illnesses, prescribe or administer medicines, triage patients clinically, or run blood-collection screening without valid statutory medical licensing and official tasking.',
  },
  {
    id: 'bound-prohibited-rescue',
    category: 'Prohibited Outside Authorisation',
    status: 'prohibited',
    title: 'Unauthorised Technical Search, Rescue, or Structural Clearance',
    detail:
      'Do not enter collapsed buildings, flood currents, downed power lines, or hazardous zones, and never declare a building structurally safe.',
  },
  {
    id: 'bound-prohibited-enforcement',
    category: 'Prohibited Outside Authorisation',
    status: 'prohibited',
    title: 'Law-Enforcement, Inspection, or Fine Collection',
    detail:
      'Volunteer badges do not grant authority to arrest, detain, inspect private premises, confiscate items, issue challans, or collect fees/donations in a government authority’s name.',
  },
  {
    id: 'bound-prohibited-data',
    category: 'Prohibited Outside Authorisation',
    status: 'prohibited',
    title: 'Personal Rosters & Vulnerable-Person Data Handling',
    detail:
      'Do not publish volunteer phone numbers or home addresses, photograph minors or distressed residents, or collect Aadhaar/medical IDs on personal chat apps.',
  },
];

export const SAFEGUARDING_REQUIREMENTS = [
  {
    id: 'sg-id-channel',
    title: 'Verify identity only via official portals or authorised offices',
    detail:
      'Share original ID proofs only at official government/authorised portals (HTTPS `.gov.in`, `.nic.in`, or `indianredcross.org`) or designated physical desks. Never send Aadhaar photos, PAN, or OTPs over WhatsApp, Telegram, or personal email.',
  },
  {
    id: 'sg-no-unofficial-fees',
    title: 'Watch for unauthorised registration fees or instant-badge promises',
    detail:
      'Treat any request for UPI transfers to personal accounts, "fast-track responder cards," or paid unverified certificates as a red flag. Confirm fee policies directly on the official authority portal.',
  },
  {
    id: 'sg-supervision',
    title: 'Work under accountable supervision and the buddy system',
    detail:
      'Authorised deployments assign a clear supervisor, duty boundary, safety briefing, and sign-in/out log held privately by the authority—never on a public web roster.',
  },
  {
    id: 'sg-vulnerable',
    title: 'Protect children, older adults, and persons with disabilities',
    detail:
      'Do not work alone unsupervised with minors or vulnerable adults, do not promise medical or legal outcomes, and report safeguarding concerns immediately to the supervising official or statutory district helpline.',
  },
  {
    id: 'sg-privacy',
    title: 'Minimise personal data at every step',
    detail:
      'Keep emergency contacts and medical notes private and offline. Do not upload sensitive records to Civic Help Setu or post personal contact lists in public repositories.',
  },
];

export const DOCUMENT_PREP_CHECKLIST = [
  {
    id: 'doc-official-notice',
    label: 'Confirm the active official onboarding notice URL',
    detail: 'Verify HTTPS domain (.gov.in, .nic.in, or indianredcross.org) and check the notice publication/closing date.',
    privacyTip: 'Record the public URL only—no personal account links with query tokens.',
  },
  {
    id: 'doc-photo-id',
    label: 'Prepare accepted government photo ID (offline only)',
    detail: 'Check which ID documents the specific authority accepts before visiting the desk or official portal.',
    privacyTip: 'Do NOT type Aadhaar, PAN, passport, or voter ID numbers into this guide.',
  },
  {
    id: 'doc-age-residence',
    label: 'Confirm age, eligibility, and jurisdiction proof',
    detail: 'Check minimum age, local district residency, or institutional enrolment requirements (e.g., NSS).',
    privacyTip: 'Keep exact home addresses and family records offline.',
  },
  {
    id: 'doc-prior-training',
    label: 'Check validity & expiry of any prior training certificate',
    detail: 'Confirm issuing authority name, issue/expiry date, and whether a refresher assessment is required.',
    privacyTip: 'An expired or informal certificate does not establish current responder status.',
  },
  {
    id: 'doc-emergency-contact',
    label: 'Note your emergency contact details offline',
    detail: 'Keep a trusted family/friend contact ready strictly for the official onboarding form.',
    privacyTip: 'Do NOT store phone numbers or emails in Civic Help Setu.',
  },
  {
    id: 'doc-accessibility',
    label: 'List any reasonable accessibility or language accommodations',
    detail: 'Prepare questions about step-free venues, sign-language/captioning, large-print handbooks, or low-mobility support roles.',
    privacyTip: 'Share medical details only if necessary and strictly with the official organiser.',
  },
  {
    id: 'doc-safeguarding',
    label: 'Review code of conduct and reporting line',
    detail: 'Ask who supervises the duty shift, what roles are excluded, and how to raise a safety or safeguarding concern confidentially.',
    privacyTip: 'Keep concern details confidential; do not post personal allegations publicly.',
  },
];

export const ACCESSIBILITY_GUIDANCE = [
  'This guide uses semantic headings, keyboard-navigable tabs (Arrow keys, Home, End), labelled form controls, and visible focus outlines.',
  'Status badges pair text and symbols (✓, !, ⊘) with colour so meaning never depends on colour alone.',
  'Zero heavy images, external fonts, or auto-refresh polling—built for low-bandwidth and intermittent mobile connections.',
  'When contacting a recognised authority, residents with disabilities may ask about step-free training venues, accessible digital forms, screen-reader handouts, captioning or sign-language interpretation, and non-physical support roles (helpdesk, translation, or communication coordination).',
];
