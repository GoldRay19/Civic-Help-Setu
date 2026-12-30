/**
 * Source-grounded catalog for Public Shelter Pet Accommodation & Animal
 * Reunification Support Directory (#8093).
 *
 * Transparency & privacy policy:
 * - Every `sourceUrl` uses a clean HTTPS Indian official `.gov.in` or `.nic.in`
 *   domain already referenced in this repository (no query strings or tokens).
 * - Entries are strictly partitioned by `verificationTier`:
 *     1. `official_reference` — Published official government/statutory service
 *        framework entry (never invents local bed counts or private contacts).
 *     2. `illustrative_demo` — Clearly tagged sample shelter/boarding policy
 *        records demonstrating policy fields, capacity/update uncertainty, and
 *        contact patterns (NOT live availability feeds or real street addresses).
 *     3. `unconfirmed_community` — Clearly tagged sample community reports
 *        demonstrating how unverified tips are quarantined, labelled, and
 *        restricted to coarse public zones without owner private details or
 *        exact vulnerable-animal locations.
 */

export const CATALOG_RULE_VERSION = '2026.12-v1';
export const CATALOG_REFERENCE_DATE = '2026-12-30';
export const FRESHNESS_MAX_AGE_DAYS = 180;

export const STATES_UT = Object.freeze([
  { id: 'all_india', label: 'All India / National' },
  { id: 'kerala', label: 'Kerala' },
  { id: 'delhi', label: 'Delhi (NCT)' },
  { id: 'maharashtra', label: 'Maharashtra' },
  { id: 'karnataka', label: 'Karnataka' },
  { id: 'tamil_nadu', label: 'Tamil Nadu' },
  { id: 'assam', label: 'Assam' },
  { id: 'west_bengal', label: 'West Bengal' },
  { id: 'odisha', label: 'Odisha' },
]);

export const VERIFICATION_TIER_META = Object.freeze({
  official_reference: {
    id: 'official_reference',
    code: '[OFFICIAL]',
    label: 'Official Authority Reference',
    tone: 'ok',
    description:
      'Published on a government (.gov.in / .nic.in) portal. Local operational hours, space, and admission rules must still be confirmed with the desk.',
  },
  illustrative_demo: {
    id: 'illustrative_demo',
    code: '[DEMO]',
    label: 'Illustrative Sample Policy',
    tone: 'info',
    description:
      'Sample record showing how published shelter pet policies, capacity states, and verification dates appear. NOT a live bed count or active shelter listing.',
  },
  unconfirmed_community: {
    id: 'unconfirmed_community',
    code: '[UNCONFIRMED]',
    label: 'Unconfirmed Community Report',
    tone: 'warn',
    description:
      'Community-submitted note NOT yet verified by a municipal or animal welfare authority. Exact locations of vulnerable animals and owner details are withheld.',
  },
});

export const FRESHNESS_BADGES = Object.freeze({
  verified: {
    id: 'verified',
    code: '[VERIFIED]',
    label: 'Verified Within 180 Days',
    tone: 'ok',
  },
  outdated: {
    id: 'outdated',
    code: '[OUTDATED]',
    label: 'Outdated (>180 days)',
    tone: 'warn',
  },
  conflicting: {
    id: 'conflicting',
    code: '[CONFLICT]',
    label: 'Conflicting Reports',
    tone: 'danger',
  },
  unavailable: {
    id: 'unavailable',
    code: '[UNAVAILABLE]',
    label: 'Source Unavailable',
    tone: 'muted',
  },
  incomplete: {
    id: 'incomplete',
    code: '[INCOMPLETE]',
    label: 'Incomplete Details',
    tone: 'warn',
  },
});

export const CAPACITY_STATE_META = Object.freeze({
  reported_available: {
    code: '[SPACE-REPORTED]',
    label: 'Space Reported (Confirm Before Travel)',
    tone: 'ok',
    note: 'Published snapshot indicates space may be open; this is NOT a reservation.',
  },
  limited_space: {
    code: '[LIMITED]',
    label: 'Limited Space (Snapshot)',
    tone: 'warn',
    note: 'Crate or separate-zone capacity may fill quickly during severe weather.',
  },
  full_reported: {
    code: '[FULL]',
    label: 'Reported Full — Ask for Overflow',
    tone: 'danger',
    note: 'Do not travel relying on this slot; ask the control room for alternate boarding.',
  },
  call_to_confirm: {
    code: '[CONFIRM]',
    label: 'Call / Check Portal to Confirm',
    tone: 'info',
    note: 'No live count published. Contact the desk or official portal before arriving.',
  },
  conflicting: {
    code: '[CAP-CONFLICT]',
    label: 'Conflicting Capacity Updates',
    tone: 'danger',
    note: 'Two notices disagree on pet-space availability. Treat as unconfirmed.',
  },
  outdated: {
    code: '[CAP-STALE]',
    label: 'Outdated Update (>180 days)',
    tone: 'warn',
    note: 'Snapshot is stale and must not be used to plan evacuation travel.',
  },
  unavailable: {
    code: '[CAP-NA]',
    label: 'Capacity Feed Unavailable',
    tone: 'muted',
    note: 'Authority does not publish live shelter occupancy online.',
  },
  incomplete: {
    code: '[CAP-PARTIAL]',
    label: 'Incomplete Policy / Space Info',
    tone: 'warn',
    note: 'Published notice mentions animal support without detailing usable capacity.',
  },
});

export const PROVIDER_TYPE_META = Object.freeze({
  pet_friendly_shelter: { id: 'pet_friendly_shelter', label: 'Pet-Friendly Shelter' },
  co_location_annex: { id: 'co_location_annex', label: 'Co-Location Shelter Annex' },
  temporary_boarding: { id: 'temporary_boarding', label: 'Temporary Boarding Support' },
  animal_welfare_authority: { id: 'animal_welfare_authority', label: 'Animal Welfare Authority' },
  municipal_reunification_desk: {
    id: 'municipal_reunification_desk',
    label: 'Municipal Reunification Desk',
  },
  community_report: { id: 'community_report', label: 'Unconfirmed Community Report' },
});

export const SPECIES_LABELS = Object.freeze({
  dogs: 'Dogs',
  cats: 'Cats',
  small_pets: 'Small pets (caged)',
  service_animals: 'Service / assistance animals',
  birds: 'Birds (covered carrier)',
  livestock_referral: 'Livestock (1962 / AHD referral)',
});

export const COMMUNITY_REPORT_CATEGORIES = Object.freeze([
  { id: 'policy_change', label: 'Shelter pet policy change or clarification' },
  { id: 'temporary_boarding_lead', label: 'Temporary boarding or foster support lead' },
  { id: 'capacity_update', label: 'Capacity or closure update' },
  { id: 'reunification_desk_update', label: 'Lost-and-found reunification desk update' },
  { id: 'outdated_or_broken_link', label: 'Outdated verification date or broken link' },
  { id: 'privacy_or_safety_concern', label: 'Privacy or vulnerable-animal location concern' },
]);

export const OFFICIAL_HELPLINES = Object.freeze([
  {
    id: 'helpline_112',
    number: '112',
    label: 'National Emergency Response',
    note: 'Immediate life-safety danger to people during floods, fire, or evacuation.',
  },
  {
    id: 'helpline_1077',
    number: '1077',
    label: 'District Disaster Control Room',
    note: 'Confirm active relief shelters, overflow options, and municipal animal-care desks.',
  },
  {
    id: 'helpline_1070',
    number: '1070',
    label: 'State Disaster Helpline',
    note: 'Statewide evacuation advisories and inter-district coordination.',
  },
  {
    id: 'helpline_1962',
    number: '1962',
    label: 'Mobile Veterinary Unit (where active)',
    note: 'Veterinary triage and livestock/animal support via State Animal Husbandry Dept.',
  },
]);

/**
 * Verified official `.gov.in` / `.nic.in` sources already grounded in this repo.
 */
export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'src_awbi',
    title: 'Animal Welfare Board of India (AWBI)',
    authority: 'Animal Welfare Board of India',
    category: 'animal_welfare',
    geography: 'All India',
    sourceUrl: 'https://awbi.gov.in/',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: CATALOG_RULE_VERSION,
    freshnessState: 'verified',
    summary:
      'National statutory advisory body on animal welfare standards, recognized animal welfare organizations, and humane care guidance.',
  },
  {
    id: 'src_dahd_mvu',
    title: 'DAHD — Livestock Health & Mobile Veterinary Unit (1962)',
    authority: 'Department of Animal Husbandry & Dairying',
    category: 'veterinary',
    geography: 'All India',
    sourceUrl: 'https://www.dahd.gov.in/schemes-programmes/lhdcp',
    lastVerifiedAt: '2026-12-29',
    ruleVersion: CATALOG_RULE_VERSION,
    freshnessState: 'verified',
    summary:
      'Central framework covering ESVHD-MVU (1962) mobile veterinary units and disease-control programmes implemented through state departments.',
  },
  {
    id: 'src_ndma',
    title: 'National Disaster Management Authority (NDMA)',
    authority: 'NDMA, Government of India',
    category: 'disaster',
    geography: 'All India',
    sourceUrl: 'https://ndma.gov.in/',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: CATALOG_RULE_VERSION,
    freshnessState: 'verified',
    summary:
      'National disaster preparedness guidelines, shelter frameworks, and community resilience advisories.',
  },
  {
    id: 'src_sachet',
    title: 'NDMA SACHET Common Alerting Protocol',
    authority: 'NDMA',
    category: 'disaster',
    geography: 'All India',
    sourceUrl: 'https://sachet.ndma.gov.in/',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: CATALOG_RULE_VERSION,
    freshnessState: 'verified',
    summary:
      'Geo-targeted official weather and disaster alerts to help plan early evacuation with companion animals.',
  },
  {
    id: 'src_indiacode',
    title: 'India Code — Statutory Acts Repository',
    authority: 'Ministry of Law and Justice',
    category: 'legal',
    geography: 'All India',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: CATALOG_RULE_VERSION,
    freshnessState: 'verified',
    summary:
      'Official repository for the Prevention of Cruelty to Animals Act, Disaster Management Act, and related statutory rules.',
  },
  {
    id: 'src_depwd',
    title: 'DePwD — Barrier-Free Accessibility Guidelines',
    authority: 'Department of Empowerment of Persons with Disabilities',
    category: 'accessibility',
    geography: 'All India',
    sourceUrl: 'https://depwd.gov.in/en/creation-of-barrier-free-environment/',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: CATALOG_RULE_VERSION,
    freshnessState: 'verified',
    summary:
      'Official accessibility guidance relevant to evacuees using ramps, barrier-free zones, and assistance animals.',
  },
  {
    id: 'src_kerala_ahd',
    title: 'Kerala Animal Husbandry — Mobile Veterinary Unit (1962)',
    authority: 'Animal Husbandry Department, Kerala',
    category: 'veterinary',
    geography: 'Kerala',
    sourceUrl: 'https://ahd.kerala.gov.in/en/mobile-veterinary-unit/',
    lastVerifiedAt: '2026-12-29',
    ruleVersion: CATALOG_RULE_VERSION,
    freshnessState: 'verified',
    summary:
      'Published state-level mobile veterinary support and 1962 call-centre referral details; confirm local ward dispatch directly.',
  },
  {
    id: 'src_kerala_sdma',
    title: 'Kerala State Disaster Management Authority (KSDMA)',
    authority: 'KSDMA',
    category: 'disaster',
    geography: 'Kerala',
    sourceUrl: 'https://sdma.kerala.gov.in/',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: CATALOG_RULE_VERSION,
    freshnessState: 'verified',
    summary:
      'State disaster advisories, relief camp activation orders, and district emergency contact routing.',
  },
  {
    id: 'src_delhi_mcd',
    title: 'Municipal Corporation of Delhi (MCD) Portal',
    authority: 'Municipal Corporation of Delhi',
    category: 'municipal',
    geography: 'Delhi (NCT)',
    sourceUrl: 'https://mcdonline.nic.in/portal',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: CATALOG_RULE_VERSION,
    freshnessState: 'verified',
    summary:
      'Official municipal portal for civic services, veterinary wing notices, and zonal helpline references.',
  },
  {
    id: 'src_delhi_vet_24x7',
    title: 'Delhi 24x7 Emergency Veterinary Hospital (Tis Hazari)',
    authority: 'Development Department, GNCTD',
    category: 'veterinary',
    geography: 'Delhi (NCT)',
    sourceUrl:
      'https://development.delhi.gov.in/development/24-x-7-emergency-services-veterinary-hospital-tis-hazari',
    lastVerifiedAt: '2026-12-29',
    ruleVersion: CATALOG_RULE_VERSION,
    freshnessState: 'verified',
    summary:
      'Published government emergency veterinary hospital notice for urgent animal stabilization and triage.',
  },
  {
    id: 'src_maharashtra_ahd',
    title: 'Maharashtra Animal Husbandry Department',
    authority: 'Department of Animal Husbandry, Maharashtra',
    category: 'veterinary',
    geography: 'Maharashtra',
    sourceUrl: 'https://ahd.maharashtra.gov.in/',
    lastVerifiedAt: '2026-12-29',
    ruleVersion: CATALOG_RULE_VERSION,
    freshnessState: 'verified',
    summary:
      'State veterinary dispensary directory, mobile unit references, and official animal health advisories.',
  },
  {
    id: 'src_mumbai_bmc',
    title: 'Brihanmumbai Municipal Corporation (BMC) Portal',
    authority: 'BMC, Mumbai',
    category: 'municipal',
    geography: 'Maharashtra',
    sourceUrl: 'https://portal.mcgm.gov.in/',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: CATALOG_RULE_VERSION,
    freshnessState: 'verified',
    summary:
      'Municipal monsoon preparedness, ward control rooms, and civic veterinary department notices.',
  },
  {
    id: 'src_karnataka_ahvs',
    title: 'Karnataka Animal Husbandry & Veterinary Services',
    authority: 'AHVS Department, Karnataka',
    category: 'veterinary',
    geography: 'Karnataka',
    sourceUrl: 'https://ahvs.karnataka.gov.in/',
    lastVerifiedAt: '2026-12-29',
    ruleVersion: CATALOG_RULE_VERSION,
    freshnessState: 'verified',
    summary:
      'State veterinary service portal and official notices for emergency care and district referral.',
  },
  {
    id: 'src_tn_ah',
    title: 'Tamil Nadu Animal Husbandry Portal',
    authority: 'Animal Husbandry Department, Tamil Nadu',
    category: 'veterinary',
    geography: 'Tamil Nadu',
    sourceUrl: 'https://tnahschemes.tn.gov.in/',
    lastVerifiedAt: '2026-12-29',
    ruleVersion: CATALOG_RULE_VERSION,
    freshnessState: 'verified',
    summary:
      'Official state portal for veterinary schemes, departmental notices, and district coordination.',
  },
  {
    id: 'src_assam_sdma',
    title: 'Assam State Disaster Management Authority (ASDMA)',
    authority: 'ASDMA',
    category: 'disaster',
    geography: 'Assam',
    sourceUrl: 'https://asdma.assam.gov.in/',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: CATALOG_RULE_VERSION,
    freshnessState: 'verified',
    summary:
      'Flood relief camp advisories and state-level disaster response updates including animal-safety guidance links.',
  },
  {
    id: 'src_wb_dmd',
    title: 'West Bengal Disaster Management & Civil Defence',
    authority: 'WBDMD',
    category: 'disaster',
    geography: 'West Bengal',
    sourceUrl: 'https://wbdmd.gov.in/',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: CATALOG_RULE_VERSION,
    freshnessState: 'verified',
    summary:
      'State cyclone/flood preparedness notices and district shelter control-room coordination.',
  },
  {
    id: 'src_odisha_grievance',
    title: 'Odisha Jana Sunani & Relief Escalation',
    authority: 'Government of Odisha',
    category: 'municipal',
    geography: 'Odisha',
    sourceUrl: 'https://janasunani.odisha.gov.in/',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: CATALOG_RULE_VERSION,
    freshnessState: 'verified',
    summary:
      'Official public grievance channel for escalating missing shelter-policy notices or municipal animal-desk issues.',
  },
  {
    id: 'src_states_dir',
    title: 'India.gov.in — States & UTs Official Websites',
    authority: 'National Informatics Centre (NIC)',
    category: 'municipal',
    geography: 'All India',
    sourceUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: CATALOG_RULE_VERSION,
    freshnessState: 'verified',
    summary:
      'Verified directory to locate official state, district, and municipal portals for regions not listed here.',
  },
  {
    id: 'src_pgportal',
    title: 'CPGRAMS Public Grievance Portal',
    authority: 'DARPG, Government of India',
    category: 'escalation',
    geography: 'All India',
    sourceUrl: 'https://pgportal.gov.in/',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: CATALOG_RULE_VERSION,
    freshnessState: 'verified',
    summary:
      'Central portal for written grievances if published shelter pet policies are contradicted or unavailable.',
  },
  {
    id: 'src_rtionline',
    title: 'RTI Online Portal',
    authority: 'DoPT, Government of India',
    category: 'escalation',
    geography: 'All India',
    sourceUrl: 'https://rtionline.gov.in/',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: CATALOG_RULE_VERSION,
    freshnessState: 'verified',
    summary:
      'Formal mechanism to request published municipal emergency animal-care plans or shelter accommodation orders.',
  },
]);

/**
 * Directory entries combining:
 * - Official authority / municipal reference desks (`official_reference`)
 * - Illustrative sample shelter & temporary boarding policy records (`illustrative_demo`)
 * - Clearly labelled unconfirmed community reports (`unconfirmed_community`)
 *
 * ZERO real citizen details, ZERO private phone numbers, ZERO exact addresses
 * of vulnerable animals.
 */
export const PROVIDER_DIRECTORY = Object.freeze([
  {
    id: 'prov_awbi_national',
    name: 'Animal Welfare Board of India — Standards & Referral',
    stateId: 'all_india',
    coarseZone: 'National (Statutory Body)',
    managingBody: 'Animal Welfare Board of India (AWBI)',
    verificationTier: 'official_reference',
    providerType: 'animal_welfare_authority',
    sourceUrl: 'https://awbi.gov.in/',
    sourceId: 'src_awbi',
    lastVerifiedAt: '2026-12-28',
    lastUpdatedAt: '2026-12-28',
    freshnessState: 'verified',
    capacityState: 'unavailable',
    updateStatusNote: 'Policy & statutory referral body; does not publish shelter bed capacity.',
    contactChannel: 'Verify current office desk and AWBI-recognized organizations via awbi.gov.in.',
    policySummary:
      'Publishes national animal welfare advisories, humane handling standards, and institutional references.',
    petPolicy: {
      acceptedSpecies: ['dogs', 'cats', 'small_pets', 'service_animals', 'birds', 'livestock_referral'],
      accommodationMode: 'Advisory & statutory referral (no direct boarding)',
      rulesNote:
        'Use AWBI references to verify recognized local animal welfare organizations before handing over a displaced pet.',
      requiresCarrierOrLeash: false,
      vaccinationNotice: 'Confirm disease-control protocols with the receiving local shelter.',
      serviceAnimalNote: 'Assistance animals should remain with handlers per barrier-free guidance.',
    },
    reunificationNote:
      'Directs residents to state animal husbandry departments and municipal animal welfare cells for lost-pet intake.',
    privacyNote: 'Do not publish owner identity documents on public noticeboards.',
  },
  {
    id: 'prov_dahd_1962',
    name: 'DAHD Mobile Veterinary Unit Coordination (1962)',
    stateId: 'all_india',
    coarseZone: 'National Framework (State-Executed)',
    managingBody: 'Department of Animal Husbandry & Dairying',
    verificationTier: 'official_reference',
    providerType: 'animal_welfare_authority',
    sourceUrl: 'https://www.dahd.gov.in/schemes-programmes/lhdcp',
    sourceId: 'src_dahd_mvu',
    lastVerifiedAt: '2026-12-29',
    lastUpdatedAt: '2026-12-29',
    freshnessState: 'verified',
    capacityState: 'call_to_confirm',
    updateStatusNote: 'Dispatch hours and species coverage depend on state/district activation.',
    contactChannel: 'Dial 1962 where activated by your state Animal Husbandry Department.',
    policySummary:
      'Supports mobile veterinary triage and emergency stabilization; not an overnight boarding facility.',
    petPolicy: {
      acceptedSpecies: ['livestock_referral', 'dogs', 'cats'],
      accommodationMode: 'Mobile veterinary triage & referral',
      rulesNote:
        'Priority is typically livestock and injured animals during disasters; confirm companion-animal coverage locally.',
      requiresCarrierOrLeash: true,
      vaccinationNotice: 'Keep vaccination cards ready if available; do not delay emergency triage.',
      serviceAnimalNote: 'Inform the operator if an assistance animal needs urgent stabilization.',
    },
    reunificationNote:
      'Ask the responding veterinary team which municipal holding centre receives rescued strays.',
    privacyNote: 'Share only coarse landmark/ward until the official unit requests callback details.',
  },
  {
    id: 'prov_delhi_vet_emergency',
    name: 'Delhi 24x7 Emergency Veterinary Hospital (Tis Hazari)',
    stateId: 'delhi',
    coarseZone: 'Central / North Delhi (Public Hospital)',
    managingBody: 'Development Department, GNCTD',
    verificationTier: 'official_reference',
    providerType: 'municipal_reunification_desk',
    sourceUrl:
      'https://development.delhi.gov.in/development/24-x-7-emergency-services-veterinary-hospital-tis-hazari',
    sourceId: 'src_delhi_vet_24x7',
    lastVerifiedAt: '2026-12-29',
    lastUpdatedAt: '2026-12-29',
    freshnessState: 'verified',
    capacityState: 'call_to_confirm',
    updateStatusNote: 'Emergency OPD status published; overnight boarding capacity not listed online.',
    contactChannel: 'Confirm current duty desk via the official GNCTD portal or MCD zonal control.',
    policySummary:
      'Government emergency veterinary stabilization facility; verify whether temporary holding is available.',
    petPolicy: {
      acceptedSpecies: ['dogs', 'cats', 'small_pets', 'service_animals', 'birds'],
      accommodationMode: 'Emergency veterinary triage (no guaranteed boarding)',
      rulesNote:
        'Keep dogs leashed and cats/birds in ventilated carriers. Confirm separate isolation space on arrival.',
      requiresCarrierOrLeash: true,
      vaccinationNotice: 'Carry prior rabies/vaccination record if safe to retrieve.',
      serviceAnimalNote: 'Flag assistance-animal status immediately for priority assessment.',
    },
    reunificationNote:
      'Record intake date, ward, and non-identifying description locally before checking municipal holding lists.',
    privacyNote: 'Never post private phone numbers or hospital patient records online.',
  },
  {
    id: 'prov_kerala_mvu',
    name: 'Kerala State AHD — 1962 MVU & Relief Referral',
    stateId: 'kerala',
    coarseZone: 'Statewide (District Control Routing)',
    managingBody: 'Animal Husbandry Department, Kerala',
    verificationTier: 'official_reference',
    providerType: 'animal_welfare_authority',
    sourceUrl: 'https://ahd.kerala.gov.in/en/mobile-veterinary-unit/',
    sourceId: 'src_kerala_ahd',
    lastVerifiedAt: '2026-12-29',
    lastUpdatedAt: '2026-12-29',
    freshnessState: 'verified',
    capacityState: 'call_to_confirm',
    updateStatusNote: 'Live vehicle queue and camp annex openings are not published on this snapshot.',
    contactChannel: '1962 (published Kerala livestock/MVU call centre) or District Control Room 1077.',
    policySummary:
      'Coordinates mobile veterinary response and guides district relief camps on animal health referrals.',
    petPolicy: {
      acceptedSpecies: ['dogs', 'cats', 'livestock_referral', 'birds'],
      accommodationMode: 'Mobile veterinary & camp-referral coordination',
      rulesNote:
        'Check with local panchayat/municipality camp officer for co-location vs separate annex assignment.',
      requiresCarrierOrLeash: true,
      vaccinationNotice: 'Disclose bite incidents or illness immediately so safe isolation can be arranged.',
      serviceAnimalNote: 'Request barrier-free placement via 1077 if evacuating with an assistance animal.',
    },
    reunificationNote:
      'Check district AHD & KSDMA camp notices using coarse panchayat/ward name and intake date.',
    privacyNote: 'Keep exact rescue coordinates out of public social posts.',
  },
  {
    id: 'prov_demo_ernakulam_colocation',
    name: 'Sample Coastal Relief Camp — Pet Co-Location Annex (DEMO)',
    stateId: 'kerala',
    coarseZone: 'Ernakulam District — Illustrative Zone A',
    managingBody: 'Illustrative Local Body & DDMA Policy Template',
    verificationTier: 'illustrative_demo',
    providerType: 'co_location_annex',
    sourceUrl: 'https://sdma.kerala.gov.in/',
    sourceId: 'src_kerala_sdma',
    lastVerifiedAt: '2026-12-20',
    lastUpdatedAt: '2026-12-22',
    freshnessState: 'verified',
    capacityState: 'limited_space',
    updateStatusNote:
      'Illustrative snapshot only: 10 crate bays shown in sample policy (4 vacant at snapshot). Verify locally.',
    contactChannel: 'District Disaster Control Room 1077 (template — no direct camp mobile listed).',
    policySummary:
      'Sample policy showing separate covered courtyard bays adjacent to a human relief shelter.',
    petPolicy: {
      acceptedSpecies: ['dogs', 'cats', 'small_pets', 'service_animals'],
      accommodationMode: 'Co-located covered annex (same compound, separate bay)',
      rulesNote:
        'Owners remain on-site for feeding and daily care. Sturdy leash or ventilated carrier required at intake.',
      requiresCarrierOrLeash: true,
      vaccinationNotice: 'Vaccination card requested; unverified pets routed to isolation bay.',
      serviceAnimalNote: 'Service/assistance animals permitted inside primary accessible zone.',
    },
    reunificationNote:
      'Issues numbered intake slips held privately by the handler; public board lists species & zone only.',
    privacyNote: 'Illustrative demo — zero real street address or resident data stored.',
  },
  {
    id: 'prov_demo_mumbai_boarding',
    name: 'Sample Civic Monsoon Boarding Partner — Temporary Care (DEMO)',
    stateId: 'maharashtra',
    coarseZone: 'Mumbai Suburban — Illustrative Ward Zone',
    managingBody: 'Illustrative Municipal-Recognized Boarding Template',
    verificationTier: 'illustrative_demo',
    providerType: 'temporary_boarding',
    sourceUrl: 'https://portal.mcgm.gov.in/',
    sourceId: 'src_mumbai_bmc',
    lastVerifiedAt: '2026-12-18',
    lastUpdatedAt: '2026-12-21',
    freshnessState: 'verified',
    capacityState: 'reported_available',
    updateStatusNote:
      'Illustrative snapshot: short-term 7-day emergency boarding bay pattern; call ward desk before travel.',
    contactChannel: 'Verify active municipal ward control desk via portal.mcgm.gov.in or dial 1077.',
    policySummary:
      'Demonstrates published temporary boarding rules for evacuees whose primary shelter restricts pets.',
    petPolicy: {
      acceptedSpecies: ['dogs', 'cats', 'small_pets'],
      accommodationMode: 'Temporary boarding (max 7-day emergency hold, renewable)',
      rulesNote:
        'Dry food for 72 hours and medication instructions recommended. Aggressive or injured animals need vet clearance.',
      requiresCarrierOrLeash: true,
      vaccinationNotice: 'Health check on intake; separate quarantine room for unknown vaccination status.',
      serviceAnimalNote: 'Directs service-animal handlers to barrier-free co-location shelters first.',
    },
    reunificationNote:
      'Written handover receipt issued with non-public verification questions for safe return.',
    privacyNote: 'Illustrative demo — exact kennel bays and owner contact logs are never public.',
  },
  {
    id: 'prov_demo_bengaluru_reunification',
    name: 'Sample Municipal Lost-Pet Reunification Desk (DEMO)',
    stateId: 'karnataka',
    coarseZone: 'Bengaluru Urban — Illustrative Zonal Hub',
    managingBody: 'Illustrative Municipal Animal Welfare Cell',
    verificationTier: 'illustrative_demo',
    providerType: 'municipal_reunification_desk',
    sourceUrl: 'https://ahvs.karnataka.gov.in/',
    sourceId: 'src_karnataka_ahvs',
    lastVerifiedAt: '2026-12-15',
    lastUpdatedAt: '2026-12-15',
    freshnessState: 'conflicting',
    capacityState: 'conflicting',
    updateStatusNote:
      'CONFLICT: Two sample notices disagree on whether overnight holding is active during weekends.',
    contactChannel: 'State AHVS portal (ahvs.karnataka.gov.in) or District Control Room 1077.',
    policySummary:
      'Sample reunification desk recording found-animal intakes with coarse ward tagging only.',
    petPolicy: {
      acceptedSpecies: ['dogs', 'cats', 'birds'],
      accommodationMode: 'Short-hold intake & reunification matching',
      rulesNote:
        'Verify claim privately in person with veterinary records or dated photos; do not post documents publicly.',
      requiresCarrierOrLeash: true,
      vaccinationNotice: 'Standard quarantine and deworming/observation notes reviewed at discharge.',
      serviceAnimalNote: 'Urgent flagging for missing service/assistance animals.',
    },
    reunificationNote:
      'Match by species, coarse ward, and date first; reserve unique markings for private verification.',
    privacyNote: 'Illustrative conflict record — verify directly before travelling.',
  },
  {
    id: 'prov_demo_chennai_outdated',
    name: 'Sample Cyclone Pet-Friendly School Shelter (DEMO — Stale)',
    stateId: 'tamil_nadu',
    coarseZone: 'Coastal Zone — Illustrative Division',
    managingBody: 'Illustrative Municipal Relief Cell',
    verificationTier: 'illustrative_demo',
    providerType: 'pet_friendly_shelter',
    sourceUrl: 'https://tnahschemes.tn.gov.in/',
    sourceId: 'src_tn_ah',
    lastVerifiedAt: '2025-11-10',
    lastUpdatedAt: '2025-11-12',
    freshnessState: 'verified',
    capacityState: 'outdated',
    updateStatusNote:
      'Snapshot is over 180 days old; automatically flagged [OUTDATED] until re-verified for the current season.',
    contactChannel: 'Confirm seasonal activation with District Disaster Control Room 1077.',
    policySummary:
      'Retained to demonstrate stale-policy detection: never assume last season’s shelter rule is still active.',
    petPolicy: {
      acceptedSpecies: ['dogs', 'cats', 'service_animals'],
      accommodationMode: 'Seasonal designated classroom / verandah annex',
      rulesNote: 'Must re-verify pet acceptance, drinking water, and fencing prior to evacuation.',
      requiresCarrierOrLeash: true,
      vaccinationNotice: 'Unknown current season policy — verify with municipal desk.',
      serviceAnimalNote: 'Confirm accessible ramp status before travelling.',
    },
    reunificationNote: 'Confirm whether the seasonal desk maintains a reunification register.',
    privacyNote: 'Illustrative outdated record — do not travel based on this entry alone.',
  },
  {
    id: 'prov_demo_guwahati_incomplete',
    name: 'Sample Flood Evacuation Livestock & Pet Staging Point (DEMO)',
    stateId: 'assam',
    coarseZone: 'Kamrup Metro — Illustrative Embankment Sector',
    managingBody: 'Illustrative District Relief Template',
    verificationTier: 'illustrative_demo',
    providerType: 'temporary_boarding',
    sourceUrl: 'https://asdma.assam.gov.in/',
    sourceId: 'src_assam_sdma',
    lastVerifiedAt: '2026-12-10',
    lastUpdatedAt: '2026-12-10',
    freshnessState: 'incomplete',
    capacityState: 'incomplete',
    updateStatusNote:
      'Notice confirms animal staging support exists, but crate capacity, hours, and small-pet rules are missing.',
    contactChannel: 'State Disaster Helpline 1070 or District Control Room 1077.',
    policySummary:
      'Illustrates incomplete official detail where residents must call to verify companion-animal rules.',
    petPolicy: {
      acceptedSpecies: ['livestock_referral', 'dogs'],
      accommodationMode: 'High-ground staging & referral (incomplete details)',
      rulesNote: 'Cat, bird, and small-pet acceptance is NOT confirmed in this notice.',
      requiresCarrierOrLeash: true,
      vaccinationNotice: 'Confirm fodder/water availability and veterinary check point.',
      serviceAnimalNote: 'Verify barrier-free access with ASDMA / 1077 before travelling.',
    },
    reunificationNote: 'Request an intake reference slip from the sector officer on arrival.',
    privacyNote: 'Illustrative incomplete record — exact embankment point intentionally omitted.',
  },
  {
    id: 'prov_community_kolkata_lead',
    name: 'Community Report: Park-Side Covered Pet Corner (UNCONFIRMED)',
    stateId: 'west_bengal',
    coarseZone: 'South Kolkata — Coarse Ward Area Only',
    managingBody: 'Unconfirmed Local Resident Report (Not Authority-Verified)',
    verificationTier: 'unconfirmed_community',
    providerType: 'community_report',
    sourceUrl: 'https://wbdmd.gov.in/',
    sourceId: 'src_wb_dmd',
    lastVerifiedAt: '2026-12-26',
    lastUpdatedAt: '2026-12-26',
    freshnessState: 'incomplete',
    capacityState: 'call_to_confirm',
    updateStatusNote:
      'Unconfirmed tip submitted during heavy rain advisory. Capacity, safety, and permission are NOT verified.',
    contactChannel: 'Do NOT use unverified private numbers. Cross-check via 1077 / wbdmd.gov.in.',
    policySummary:
      'Reports that a neighbourhood hall verandah may allow leashed dogs briefly; no official policy published.',
    petPolicy: {
      acceptedSpecies: ['dogs'],
      accommodationMode: 'Unconfirmed short-term shelter tip',
      rulesNote: 'Verify directly with municipal ward office before relying on this location.',
      requiresCarrierOrLeash: true,
      vaccinationNotice: 'Unknown — treat as unverified.',
      serviceAnimalNote: 'Accessibility and service-animal entry not confirmed.',
    },
    reunificationNote: 'No official reunification register verified at this location.',
    privacyNote:
      'Exact street location, volunteer names, and owner phone numbers are intentionally redacted.',
    unconfirmedWarning:
      'UNCONFIRMED COMMUNITY REPORT: Not verified by municipal or animal welfare authorities. Confirm safety, consent, and open status via 1077 or official portals before travelling.',
  },
  {
    id: 'prov_community_odisha_foster',
    name: 'Community Report: Cyclone Temporary Crate-Share Group (UNCONFIRMED)',
    stateId: 'odisha',
    coarseZone: 'Coastal Odisha — Coarse District Zone Only',
    managingBody: 'Unconfirmed Community Volunteer Note',
    verificationTier: 'unconfirmed_community',
    providerType: 'community_report',
    sourceUrl: 'https://janasunani.odisha.gov.in/',
    sourceId: 'src_odisha_grievance',
    lastVerifiedAt: '2026-12-27',
    lastUpdatedAt: '2026-12-27',
    freshnessState: 'incomplete',
    capacityState: 'full_reported',
    updateStatusNote:
      'Unconfirmed note states crates may already be full. Do not transfer animals without written verification.',
    contactChannel: 'Confirm authorized relief boarding through District Control Room 1077 or AWBI.',
    policySummary:
      'Unverified peer report regarding temporary foster crates during cyclone alerts.',
    petPolicy: {
      acceptedSpecies: ['cats', 'small_pets'],
      accommodationMode: 'Unconfirmed peer temporary care',
      rulesNote:
        'Only transfer animals to recognized providers with signed handover terms and safe supervision.',
      requiresCarrierOrLeash: true,
      vaccinationNotice: 'Unknown — confirm veterinary clearance independently.',
      serviceAnimalNote: 'Not suitable for separating handlers from assistance animals.',
    },
    reunificationNote:
      'Keep private dated ownership evidence off public chat groups to prevent unauthorized claims.',
    privacyNote:
      'Exact foster home addresses and vulnerable-animal locations are strictly withheld.',
    unconfirmedWarning:
      'UNCONFIRMED COMMUNITY REPORT: Never share home addresses, private contacts, or hand over an animal without verifying the recipient via official authorities.',
  },
]);

export const EVACUATION_CHECKLIST = Object.freeze([
  {
    id: 'chk_carrier',
    label: 'Secure leash, harness, or ventilated hard/soft carrier',
    detail: 'Label the carrier externally with species/name only — avoid printing home addresses publicly.',
  },
  {
    id: 'chk_food_water',
    label: '72-hour supply of familiar food, water bowls, and litter/waste bags',
    detail: 'Helps keep animals calm if boarding or shelter annex supplies run low.',
  },
  {
    id: 'chk_records',
    label: 'Offline copy of vaccination/health records & medication list',
    detail: 'Keep documents in a sealed pouch for private desk check — do not post publicly online.',
  },
  {
    id: 'chk_photo',
    label: 'Recent side-profile photo stored privately on your phone',
    detail: 'Useful for private reunification verification if separated; withhold unique marks from public posts.',
  },
  {
    id: 'chk_policy_confirm',
    label: 'Verify shelter pet policy & annex entry via 1077 / official portal',
    detail: 'Confirm species rules, quarantine requirements, and whether owners must stay on-site.',
  },
  {
    id: 'chk_boarding_backup',
    label: 'Identify a verified temporary boarding or recognized AWO backup',
    detail: 'Useful if your nearest human relief shelter does not publish pet co-location.',
  },
]);

export const REUNIFICATION_STEPS = Object.freeze([
  {
    id: 'step_1',
    title: 'Prioritize human & animal safety first',
    detail:
      'If there is immediate danger (floodwater, downed wires, fire), call 112 and follow evacuation orders. Never re-enter an unsafe building alone.',
  },
  {
    id: 'step_2',
    title: 'Contact official municipal & veterinary desks',
    detail:
      'Check with your District Disaster Control Room (1077), State Helpline (1070), municipal veterinary cell, and 1962 MVU (where active) using coarse ward/zone and date.',
  },
  {
    id: 'step_3',
    title: 'Share only coarse, privacy-safe descriptions publicly',
    detail:
      'Post species, approximate size, coat colour, coarse ward/landmark, and date only. Withhold exact home address, GPS coordinates, owner phone/ID, and unique secret markings.',
  },
  {
    id: 'step_4',
    title: 'Verify guardianship privately before handover',
    detail:
      'Confirm matches directly with the shelter desk using private photos, vaccination records, or unique markings — never share ID documents or microchip numbers in public chats.',
  },
  {
    id: 'step_5',
    title: 'Complete a post-reunification health check',
    detail:
      'Check for stress, dehydration, cuts, or infection and consult a government veterinary hospital or 1962 unit if the animal appears injured or unwell.',
  },
]);

export const BOARDING_QUESTIONS = Object.freeze([
  'Which species, sizes, and temperament limits does your published policy accept?',
  'Is this an official municipal/recognized AWO site, or a temporary partner facility?',
  'What quarantine, vaccination, or carrier rules apply at intake?',
  'How are feeding, medication, and daily water checked, and who stays on-site?',
  'Will I receive a written intake receipt and private claim-verification process?',
  'What is the maximum temporary hold duration and the official update contact?',
]);

export const GLOSSARY_TERMS = Object.freeze([
  {
    term: 'Co-location annex',
    definition:
      'A separate covered area on or beside a human relief shelter compound so evacuees remain close to their companion animals.',
  },
  {
    term: 'Temporary boarding / foster hold',
    definition:
      'Short-term care provided off-site when a human relief camp cannot house companion animals directly. Always confirm official recognition and written intake terms.',
  },
  {
    term: 'Unconfirmed community report',
    definition:
      'A resident- or volunteer-submitted note that has not yet been independently checked against a municipal or animal welfare authority notice.',
  },
  {
    term: 'Coarse location',
    definition:
      'Broad ward, zone, district, or public landmark name used to help coordination without exposing exact home addresses or hiding spots of vulnerable animals.',
  },
  {
    term: 'Assistance / service animal',
    definition:
      'A trained animal assisting a person with a disability; confirm barrier-free accommodation rules directly with the camp officer and 1077.',
  },
  {
    term: 'Freshness threshold (180 days)',
    definition:
      'Directory records older than 180 days since their last verification date are automatically flagged [OUTDATED] so users re-verify before travelling.',
  },
]);
