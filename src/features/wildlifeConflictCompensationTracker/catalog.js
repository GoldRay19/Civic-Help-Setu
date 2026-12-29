/**
 * Bundled jurisdiction-aware reference catalog for:
 * Wildlife Conflict Compensation Claim and Forest Department Response Tracker (#6957)
 *
 * Source policy:
 * - Only official government/statutory URLs already present in this repository are included.
 * - No fabricated phone numbers, emails, compensation amounts, or statutory deadlines.
 * - Illustrative demo records are explicitly tagged `recordType: 'illustrative_demo'`.
 */

export const ISSUE_NUMBER = 6957;
export const ROUTE_PATH = '/learn/wildlife-conflict-compensation-claim-tracker';
export const CATALOG_RULE_VERSION = '2026.12.28-v1';
export const REFERENCE_DATE = '2026-12-28';
export const STALE_AFTER_DAYS = 90;

export const QUALITY_STATUSES = Object.freeze([
  'verified',
  'stale',
  'incomplete',
  'conflicting',
  'unavailable',
  'superseded',
]);

export const JURISDICTION_TIERS = Object.freeze([
  {
    id: 'central',
    label: 'Central (Union)',
    role: 'Sets overarching statutory protection, advisory frameworks, and national grievance/legal-aid portals.',
    authorityNote:
      'MoEFCC, Wild Life (Protection) Act, 1972 (India Code), PMFBY policy framework, CPGRAMS, RTI Online, NALSA, and ERSS 112 (life safety only).',
    doesNotDo:
      'Central portals generally do not issue routine state ex-gratia sanction orders directly; state forest departments administer field claims.',
  },
  {
    id: 'state',
    label: 'State / UT',
    role: 'Notifies ex-gratia compensation scales, species/damage eligibility, Government Resolutions (GRs), and appeal hierarchy.',
    authorityNote:
      'State Forest & Wildlife Department headed by the Chief Wildlife Warden (CWLW), plus state RTI/legal-services portals.',
    doesNotDo:
      'Rules, eligible species, and disbursement methods differ by state/UT. Never apply another state circular to your case.',
  },
  {
    id: 'district',
    label: 'District / Forest Division',
    role: 'Conducts field verification, panchnama, joint assessment, scrutiny, and sanction order processing.',
    authorityNote:
      'Divisional Forest Officer (DFO) / Deputy Conservator of Forests (DCF), Range Forest Officer (RFO), District Collector / DDMA, Veterinary & Agriculture Officers.',
    doesNotDo:
      'A site visit or panchnama alone is not a final payment approval; written acknowledgement and sanction order status must be confirmed separately.',
  },
  {
    id: 'local_body',
    label: 'Local Body (Gram Panchayat / ULB)',
    role: 'Supports early intimation, community witness records, village/ward coordination, and safe bystander management.',
    authorityNote:
      'Gram Panchayat, Village Forest / Eco-Development Committee (EDC/JFMC), Nagar Panchayat, or Municipal Corporation ward office.',
    doesNotDo:
      'Local bodies do not typically sanction state forest department wildlife compensation claims; route formal claims to the Forest Range / DFO office.',
  },
]);

export const DAMAGE_TYPES = Object.freeze([
  {
    id: 'crop_damage',
    label: 'Crop or orchard damage',
    summary: 'Wild animal foraging, trampling, or destruction of standing crops or horticultural trees.',
    primaryOfficeType: 'Range Forest Officer (RFO) with Agriculture / Revenue Officer joint inspection',
    hasOverlapWarning: true,
    overlapNote:
      'Crop loss may intersect with Pradhan Mantri Fasal Bima Yojana (PMFBY) depending on state notification. Verify whether wildlife damage is covered separately or excluded under your district policy.',
  },
  {
    id: 'livestock_loss',
    label: 'Livestock depredation / loss',
    summary: 'Predation or fatal/serious injury to cattle, goats, sheep, or poultry.',
    primaryOfficeType: 'Range Forest Officer (RFO) with Government Veterinary Officer',
    hasOverlapWarning: false,
    overlapNote:
      'Check state rules on whether carcasses must remain undisturbed until official inspection and veterinary post-mortem documentation.',
  },
  {
    id: 'human_injury',
    label: 'Human injury',
    summary: 'Injury caused by a wild animal encounter requiring medical treatment.',
    primaryOfficeType: 'Nearest Emergency Medical Facility first, then Range Forest Officer (RFO) / DFO',
    hasOverlapWarning: true,
    overlapNote:
      'Prioritize immediate medical care and life safety over paperwork. Retain official hospital admission/discharge summaries without posting medical diagnoses in public notes.',
  },
  {
    id: 'human_fatality',
    label: 'Human fatality (next of kin)',
    summary: 'Ex-gratia support process for bereaved family members after a fatal wildlife encounter.',
    primaryOfficeType: 'Divisional Forest Officer (DFO) / DCF, District Administration & Police',
    hasOverlapWarning: true,
    overlapNote:
      'Multiple authorities (Forest, Police, Government Hospital, Revenue/SDM) document the incident. Free legal aid via DLSA/NALSA may help eligible families navigate missing documentation.',
  },
  {
    id: 'property_damage',
    label: 'House, granary, or fence damage',
    summary: 'Structural damage to dwellings, storage sheds, boundary walls, or fences.',
    primaryOfficeType: 'Range Forest Officer (RFO) with local Revenue / Panchayat witness record',
    hasOverlapWarning: false,
    overlapNote:
      'Verify whether your state GR covers boundary walls/fences or only residential/storage structures, as coverage varies widely across states.',
  },
  {
    id: 'recurring_presence',
    label: 'Recurring conflict / delayed forest response',
    summary: 'Repeated wildlife movement or delayed response/inspection with no compensation claim filed yet.',
    primaryOfficeType: 'Range Forest Officer (RFO) / DFO Wildlife Wing (non-emergency escalation)',
    hasOverlapWarning: false,
    overlapNote:
      'Do not share exact coordinates of dens, nests, or animal movement paths publicly. For immediate threat to life, use the official emergency channel (112) and stay indoors.',
  },
]);

export const ZONE_CONTEXTS = Object.freeze([
  {
    id: 'outside_pa_revenue',
    label: 'Private / revenue land outside Protected Area',
    routingNote: 'Joint verification often involves both the Forest Range Office and Revenue / Agriculture / Veterinary officials.',
    sensitiveLocationRisk: 'moderate',
  },
  {
    id: 'eco_sensitive_buffer',
    label: 'Buffer / Eco-Sensitive Zone / forest fringe',
    routingNote: 'Confirm whether territorial forest division or Protected Area (PA) wildlife division holds filing jurisdiction.',
    sensitiveLocationRisk: 'high',
  },
  {
    id: 'reserve_or_pa',
    label: 'Inside Reserve Forest / Sanctuary / National Park',
    routingNote: 'Wild Life (Protection) Act, 1972 rules apply strictly; route to the PA Wildlife Warden / DFO and verify access permissions.',
    sensitiveLocationRisk: 'high',
  },
  {
    id: 'urban_peri_urban',
    label: 'Urban / municipal / peri-urban fringe',
    routingNote: 'Local municipal control rooms may coordinate bystander safety, while wildlife capture and ex-gratia claims remain with the Forest Department.',
    sensitiveLocationRisk: 'moderate',
  },
  {
    id: 'uncertain_zone',
    label: 'Uncertain or overlapping boundary',
    routingNote: 'File initial intimation with the nearest Range Forest Office and ask for written confirmation of which division owns the beat/compartment.',
    sensitiveLocationRisk: 'high',
  },
]);

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'src-moef-central',
    title: 'Ministry of Environment, Forest and Climate Change (MoEFCC)',
    authority: 'MoEFCC, Government of India',
    tier: 'central',
    geography: 'All India',
    jurisdictionId: 'national',
    ruleVersion: 'CSS-DWH / Advisory Reference',
    url: 'https://moef.gov.in/',
    lastVerifiedAt: '2026-12-28',
    status: 'verified',
    notes:
      'National ministry portal for wildlife conservation divisions, advisories, and guidelines. Does not accept individual citizen compensation claims.',
  },
  {
    id: 'src-india-code-wpa',
    title: 'India Code — Statutory Repository (Wild Life (Protection) Act, 1972)',
    authority: 'Legislative Department, Government of India',
    tier: 'central',
    geography: 'All India',
    jurisdictionId: 'national',
    ruleVersion: 'Act No. 53 of 1972 (as amended)',
    url: 'https://www.indiacode.nic.in/',
    lastVerifiedAt: '2026-12-28',
    status: 'verified',
    notes:
      'Primary statutory repository. Check the latest consolidated Act text and state-specific amendments before citing any section.',
  },
  {
    id: 'src-pmfby-central',
    title: 'Pradhan Mantri Fasal Bima Yojana (PMFBY) Portal',
    authority: 'Ministry of Agriculture & Farmers Welfare',
    tier: 'central',
    geography: 'All India (notified districts/crops)',
    jurisdictionId: 'national',
    ruleVersion: 'Revamped Operational Guidelines (check current state tender)',
    url: 'https://pmfby.gov.in/',
    lastVerifiedAt: '2026-07-10',
    status: 'stale',
    notes:
      'Check current-season state crop insurance notification to confirm whether wild animal crop damage is covered or excluded under your policy.',
  },
  {
    id: 'src-cpgrams',
    title: 'CPGRAMS — Centralised Public Grievance Redress & Monitoring System',
    authority: 'DARPG, Government of India',
    tier: 'central',
    geography: 'All India',
    jurisdictionId: 'national',
    ruleVersion: 'CPGRAMS Public Grievance Portal',
    url: 'https://pgportal.gov.in/',
    lastVerifiedAt: '2026-12-28',
    status: 'verified',
    notes:
      'General grievance escalation portal for central/linked state departments. Do not submit sensitive identity numbers or endangered-species coordinates in grievance text.',
  },
  {
    id: 'src-rti-central',
    title: 'RTI Online Portal (Central Government)',
    authority: 'DoPT, Government of India',
    tier: 'central',
    geography: 'All India (central public authorities)',
    jurisdictionId: 'national',
    ruleVersion: 'RTI Act, 2005',
    url: 'https://rtionline.gov.in/',
    lastVerifiedAt: '2026-12-28',
    status: 'verified',
    notes:
      'For central public authorities only. State Forest Departments require the respective state RTI portal or offline PIO application.',
  },
  {
    id: 'src-erss-112',
    title: 'Emergency Response Support System (112)',
    authority: 'Ministry of Home Affairs, Government of India',
    tier: 'central',
    geography: 'All India (state dispatch coverage varies)',
    jurisdictionId: 'national',
    ruleVersion: 'ERSS-112 Life Safety Channel',
    url: 'https://112.gov.in/',
    lastVerifiedAt: '2026-12-28',
    status: 'verified',
    notes:
      'Use only for immediate threat to human life or active emergency. Civic Help Setu does not dispatch responders.',
  },
  {
    id: 'src-nalsa',
    title: 'NALSA — National Legal Services Authority',
    authority: 'NALSA, Government of India',
    tier: 'central',
    geography: 'All India (SLSA / DLSA network)',
    jurisdictionId: 'national',
    ruleVersion: 'Legal Services Authorities Act, 1987',
    url: 'https://nalsa.gov.in/',
    lastVerifiedAt: '2026-12-28',
    status: 'verified',
    notes:
      'Official directory and information for free legal aid eligibility in case of prolonged claim delays or rejections.',
  },
  {
    id: 'src-nhrc',
    title: 'National Human Rights Commission (NHRC)',
    authority: 'NHRC, India',
    tier: 'central',
    geography: 'All India',
    jurisdictionId: 'national',
    ruleVersion: 'Protection of Human Rights Act, 1993',
    url: 'https://nhrc.nic.in/',
    lastVerifiedAt: '2026-08-01',
    status: 'stale',
    notes:
      'Informational escalation reference only where serious life/safety neglect or rights concerns arise.',
  },
  {
    id: 'src-maharashtra-forest',
    title: 'Maharashtra Forest Department Portal',
    authority: 'Revenue & Forest Department, Govt. of Maharashtra',
    tier: 'state',
    geography: 'Maharashtra',
    jurisdictionId: 'maharashtra',
    ruleVersion: 'State GR Schedule — verify latest circular',
    url: 'https://www.mahaforest.gov.in/',
    lastVerifiedAt: '2026-12-28',
    status: 'verified',
    notes:
      'Primary state portal for divisional contacts and published Government Resolutions. Always verify the active GR revision date before citing rates.',
  },
  {
    id: 'src-maharashtra-rti',
    title: 'Maharashtra RTI Online',
    authority: 'Government of Maharashtra',
    tier: 'state',
    geography: 'Maharashtra',
    jurisdictionId: 'maharashtra',
    ruleVersion: 'Maharashtra RTI Portal',
    url: 'https://rtionline.maharashtra.gov.in/',
    lastVerifiedAt: '2026-12-28',
    status: 'verified',
    notes:
      'Use to request status records, panchnama copy, or circular references from the Public Information Officer (PIO) of the Forest Division.',
  },
  {
    id: 'src-maharashtra-nalsa',
    title: 'Maharashtra State Legal Services Authority (MSLSA)',
    authority: 'MSLSA / NALSA',
    tier: 'state',
    geography: 'Maharashtra',
    jurisdictionId: 'maharashtra',
    ruleVersion: 'Legal Aid Contact Directory',
    url: 'https://maharashtra.nalsa.gov.in/contact-us/',
    lastVerifiedAt: '2026-12-28',
    status: 'verified',
    notes: 'Contact directory for district legal services authorities across Maharashtra.',
  },
  {
    id: 'src-odisha-forest',
    title: 'Odisha Forest, Environment & Climate Change Portal',
    authority: 'FE&CC Department, Govt. of Odisha',
    tier: 'state',
    geography: 'Odisha',
    jurisdictionId: 'odisha',
    ruleVersion: 'State Compassionate Grant Rules — verify active notification',
    url: 'https://forest.odisha.gov.in/',
    lastVerifiedAt: '2026-12-28',
    status: 'verified',
    notes:
      'State department portal. Verify compassionate-grant notifications directly with the divisional office before relying on older circulars.',
  },
  {
    id: 'src-odisha-wildlife',
    title: 'Odisha Wildlife Organisation Portal',
    authority: 'Principal CCF (Wildlife) & CWLW, Odisha',
    tier: 'state',
    geography: 'Odisha',
    jurisdictionId: 'odisha',
    ruleVersion: 'Unverified / Reachability Notice',
    url: 'https://wildlife.odisha.gov.in/',
    lastVerifiedAt: '2026-05-02',
    status: 'unavailable',
    notes:
      'Marked unavailable in bundled checks. If unreachable, verify current wildlife-wing notices through the main Odisha Forest portal or local DFO office.',
  },
  {
    id: 'src-gujarat-forest',
    title: 'Gujarat Forest Department Portal',
    authority: 'Forests & Environment Department, Govt. of Gujarat',
    tier: 'state',
    geography: 'Gujarat',
    jurisdictionId: 'gujarat',
    ruleVersion: 'State GR Schedule — verify latest circular',
    url: 'https://forests.gujarat.gov.in/',
    lastVerifiedAt: '2026-12-28',
    status: 'verified',
    notes:
      'State portal for forest circles and wildlife divisions. Confirm current species and crop/livestock rules directly from published circulars.',
  },
  {
    id: 'src-telangana-forest',
    title: 'Telangana Forest Department Portal',
    authority: 'EFS&T Department, Govt. of Telangana',
    tier: 'state',
    geography: 'Telangana',
    jurisdictionId: 'telangana',
    ruleVersion: 'State Ex-Gratia GO — verify latest order',
    url: 'https://forests.telangana.gov.in',
    lastVerifiedAt: '2026-08-18',
    status: 'stale',
    notes:
      'Last checked over 90 days ago. Confirm active Government Orders (GOs) with the Range/DFO office.',
  },
  {
    id: 'src-delhi-forest',
    title: 'Department of Forests and Wildlife, GNCTD',
    authority: 'GNCTD, Delhi',
    tier: 'state',
    geography: 'NCT of Delhi',
    jurisdictionId: 'delhi',
    ruleVersion: 'GNCTD Wildlife & Urban Forest Portal',
    url: 'https://forest.delhigovt.nic.in',
    lastVerifiedAt: '2026-12-28',
    status: 'verified',
    notes:
      'Relevant for urban/peri-urban wildlife conflict routing in NCT of Delhi. Check published wildlife wing notices for local response protocols.',
  },
  {
    id: 'src-delhi-rti',
    title: 'Delhi RTI Online Portal',
    authority: 'GNCTD, Delhi',
    tier: 'state',
    geography: 'NCT of Delhi',
    jurisdictionId: 'delhi',
    ruleVersion: 'Delhi RTI Portal',
    url: 'https://rtionline.delhi.gov.in/',
    lastVerifiedAt: '2026-12-28',
    status: 'verified',
    notes: 'Use to seek public records or response-status updates from GNCTD Forest & Wildlife PIO.',
  },
  {
    id: 'src-mp-forest-incomplete',
    title: 'Madhya Pradesh Forest Portal (MPSBB Section)',
    authority: 'MP Forest Department',
    tier: 'state',
    geography: 'Madhya Pradesh',
    jurisdictionId: 'madhya-pradesh',
    ruleVersion: 'Incomplete HWC Circular Reference',
    url: 'https://www.mpforest.gov.in/mpsbb',
    lastVerifiedAt: '2026-11-10',
    status: 'incomplete',
    notes:
      'Bundled link points to the biodiversity board section only; dedicated human-wildlife conflict compensation circular PDF is missing from this catalog and must be verified locally.',
  },
  {
    id: 'src-chandigarh-forest',
    title: 'Department of Forests and Wildlife, Chandigarh UT',
    authority: 'Chandigarh Administration',
    tier: 'state',
    geography: 'Chandigarh (UT)',
    jurisdictionId: 'chandigarh',
    ruleVersion: 'UT Forest & Wildlife Portal',
    url: 'https://chandigarhforest.gov.in/',
    lastVerifiedAt: '2026-12-28',
    status: 'verified',
    notes: 'Official UT forest portal for urban/fringe wildlife coordination.',
  },
  {
    id: 'src-karnataka-rti',
    title: 'Karnataka RTI Online Portal',
    authority: 'Government of Karnataka',
    tier: 'state',
    geography: 'Karnataka',
    jurisdictionId: 'karnataka',
    ruleVersion: 'Karnataka RTI Portal',
    url: 'https://rtionline.karnataka.gov.in/',
    lastVerifiedAt: '2026-12-28',
    status: 'verified',
    notes:
      'Karnataka Forest Department compensation circular URL is not bundled in this catalog; use RTI Online or local DFO confirmation for active orders.',
  },
  {
    id: 'src-karnataka-dlsa',
    title: 'Karnataka SLSA — District Legal Services Authority Directory',
    authority: 'KSLSA / NALSA',
    tier: 'state',
    geography: 'Karnataka',
    jurisdictionId: 'karnataka',
    ruleVersion: 'DLSA Directory',
    url: 'https://karnataka.nalsa.gov.in/district-legal-services-authority/',
    lastVerifiedAt: '2026-12-28',
    status: 'verified',
    notes: 'Legal aid directory for district-level assistance on delayed or disputed claims.',
  },
]);

export const JURISDICTIONS = Object.freeze([
  {
    id: 'maharashtra',
    name: 'Maharashtra',
    tierScope: 'State + Territorial/PA Forest Division + Revenue/Vet + Gram Panchayat',
    stateDepartment: 'Maharashtra Forest Department (Revenue & Forest Dept.)',
    districtAuthority: 'Divisional Forest Officer (DFO) / DCF & Range Forest Officer (RFO)',
    localBodyNote:
      'Gram Panchayat or Municipal ward office helps record initial intimation and local witnesses, but claims are sanctioned by the Forest Division.',
    ruleVersion: 'MH-HWC-2026.12 (verify latest GR)',
    hasConflictWarning: true,
    conflictNote:
      'Multiple district circulars sometimes reference different inspection checklists and older ex-gratia GR numbers. Always ask the RFO/DFO office to confirm the currently active GR date in writing.',
    sourceIds: ['src-maharashtra-forest', 'src-maharashtra-rti', 'src-maharashtra-nalsa', 'src-pmfby-central', 'src-cpgrams'],
  },
  {
    id: 'odisha',
    name: 'Odisha',
    tierScope: 'State + Wildlife/Territorial Division + Revenue/Vet + Gram Panchayat',
    stateDepartment: 'Forest, Environment & Climate Change Department, Odisha',
    districtAuthority: 'DFO / Wildlife Warden & Forest Range Officer',
    localBodyNote:
      'Gram Panchayat / Village Forest Committee assists early reporting; compassionate-grant sanction rests with the Forest Department.',
    ruleVersion: 'OD-HWC-2026.12 (wildlife portal unverified)',
    hasConflictWarning: false,
    conflictNote: '',
    sourceIds: ['src-odisha-forest', 'src-odisha-wildlife', 'src-pmfby-central', 'src-cpgrams', 'src-nalsa'],
  },
  {
    id: 'gujarat',
    name: 'Gujarat',
    tierScope: 'State + Forest Circle/Division + Revenue/Vet + Gram Panchayat',
    stateDepartment: 'Gujarat Forest Department',
    districtAuthority: 'DCF / DFO & Range Forest Officer (RFO)',
    localBodyNote:
      'Talati / Gram Panchayat supports local documentation; final assessment and sanction are issued by Forest Department authorities.',
    ruleVersion: 'GJ-HWC-2026.12 (verify latest GR)',
    hasConflictWarning: false,
    conflictNote: '',
    sourceIds: ['src-gujarat-forest', 'src-pmfby-central', 'src-cpgrams', 'src-nalsa'],
  },
  {
    id: 'telangana',
    name: 'Telangana',
    tierScope: 'State + Forest Circle/Division + Revenue/Agri + Gram Panchayat',
    stateDepartment: 'Telangana Forest Department (EFS&T)',
    districtAuthority: 'District Forest Officer (DFO) / Forest Divisional Officer (FDO) & FRO',
    localBodyNote:
      'Gram Panchayat / Vana Samrakshana Samithi assists sighting intimation; formal claim scrutiny stays with the Forest Division.',
    ruleVersion: 'TS-HWC-2026.08 (stale — re-verify GO)',
    hasConflictWarning: false,
    conflictNote: '',
    sourceIds: ['src-telangana-forest', 'src-pmfby-central', 'src-cpgrams', 'src-nalsa'],
  },
  {
    id: 'delhi',
    name: 'Delhi (NCT)',
    tierScope: 'UT/State + Forest Division + District Magistrate/DDMA + Municipal Ward',
    stateDepartment: 'Department of Forests and Wildlife, GNCTD',
    districtAuthority: 'Deputy Conservator of Forests (DCF) / Wildlife Wing',
    localBodyNote:
      'MCD / NDMC / Cantonment ward staff may coordinate public safety and waste management reducing conflict attractants; wildlife response lies with GNCTD Forest & Wildlife.',
    ruleVersion: 'DL-HWC-2026.12 (verify urban response order)',
    hasConflictWarning: false,
    conflictNote: '',
    sourceIds: ['src-delhi-forest', 'src-delhi-rti', 'src-cpgrams', 'src-erss-112'],
  },
  {
    id: 'madhya-pradesh',
    name: 'Madhya Pradesh',
    tierScope: 'State + Territorial/PA Division + Revenue/Vet + Gram Panchayat',
    stateDepartment: 'Madhya Pradesh Forest Department (Wildlife Wing)',
    districtAuthority: 'DFO / Field Director (if PA buffer) & RFO',
    localBodyNote:
      'Gram Panchayat / Eco-Development Committee supports initial reporting; verify active Revenue Book Circular / Forest Department order locally.',
    ruleVersion: 'MP-HWC-INCOMPLETE (verify locally)',
    hasConflictWarning: true,
    conflictNote:
      'Overlap between Forest Department wildlife-wing compensation orders and district Revenue Book Circular rules may occur. Confirm the applicable circular in writing before filing.',
    sourceIds: ['src-mp-forest-incomplete', 'src-pmfby-central', 'src-cpgrams', 'src-nalsa'],
  },
  {
    id: 'karnataka',
    name: 'Karnataka',
    tierScope: 'State + Forest Division + Revenue/Vet + Gram Panchayat / ULB',
    stateDepartment: 'Karnataka Forest Department (verify official portal URL locally)',
    districtAuthority: 'Deputy Conservator of Forests (DCF) & Range Forest Officer (RFO)',
    localBodyNote:
      'Gram Panchayat / ULB can witness incidents and coordinate safety; compensation sanction is handled by the Forest Department.',
    ruleVersion: 'KA-HWC-UNBUNDLED (verify locally)',
    hasConflictWarning: false,
    conflictNote: '',
    sourceIds: ['src-karnataka-rti', 'src-karnataka-dlsa', 'src-pmfby-central', 'src-cpgrams'],
  },
  {
    id: 'chandigarh',
    name: 'Chandigarh (UT)',
    tierScope: 'UT + Forest & Wildlife Dept. + Municipal Corporation',
    stateDepartment: 'Department of Forests and Wildlife, Chandigarh Administration',
    districtAuthority: 'Deputy Conservator of Forests / Wildlife Warden',
    localBodyNote:
      'Municipal Corporation handles civic waste/safety coordination; wildlife conflict response and claim enquiries route to UT Forest & Wildlife.',
    ruleVersion: 'CH-HWC-2026.12',
    hasConflictWarning: false,
    conflictNote: '',
    sourceIds: ['src-chandigarh-forest', 'src-rti-central', 'src-cpgrams', 'src-erss-112'],
  },
  {
    id: 'other',
    name: 'Other State / UT (General Central Guide)',
    tierScope: 'Central Framework + Verify State/District Forest Office',
    stateDepartment: 'State / UT Forest & Wildlife Department (Chief Wildlife Warden)',
    districtAuthority: 'Nearest Divisional Forest Officer (DFO) / Range Forest Officer (RFO)',
    localBodyNote:
      'Check your state Forest Department portal for the active ex-gratia notification, eligible species list, and filing channel. Do not rely on another state rate table.',
    ruleVersion: 'CENTRAL-GENERAL-2026.12',
    hasConflictWarning: false,
    conflictNote: '',
    sourceIds: ['src-moef-central', 'src-india-code-wpa', 'src-pmfby-central', 'src-cpgrams', 'src-rti-central', 'src-nalsa', 'src-erss-112'],
  },
]);

export const DOCUMENT_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'doc-safety-note',
    label: 'Confirm scene safety and keep bystanders away before documenting',
    required: true,
    damageTypes: ['crop_damage', 'livestock_loss', 'human_injury', 'human_fatality', 'property_damage', 'recurring_presence'],
    note: 'Never approach, chase, feed, trap, or disturb a wild animal for a photograph.',
  },
  {
    id: 'doc-dated-photos',
    label: 'Date-stamped damage photographs (non-graphic, no GPS EXIF shared publicly)',
    required: true,
    damageTypes: ['crop_damage', 'livestock_loss', 'property_damage'],
    note: 'Retain originals privately for the inspecting officer; strip location metadata before sharing anywhere online.',
  },
  {
    id: 'doc-intimation-receipt',
    label: 'Written intimation / acknowledgement slip from Range Forest Officer (RFO)',
    required: true,
    damageTypes: ['crop_damage', 'livestock_loss', 'human_injury', 'human_fatality', 'property_damage', 'recurring_presence'],
    note: 'Request date, officer designation, and diary/inward number — avoid storing personal IDs in public trackers.',
  },
  {
    id: 'doc-panchnama',
    label: 'Copy of joint site inspection / panchnama signed by officials and witnesses',
    required: true,
    damageTypes: ['crop_damage', 'livestock_loss', 'property_damage'],
    note: 'Verify that species type (or "suspected/unidentified") and affected area/items are accurately written before signing.',
  },
  {
    id: 'doc-land-record',
    label: 'Relevant land/tenancy or residence proof (only for official offline submission)',
    required: true,
    damageTypes: ['crop_damage', 'property_damage'],
    note: 'Do NOT enter survey/khasra numbers, Aadhaar, or full home addresses into Civic Help Setu.',
  },
  {
    id: 'doc-agri-assessment',
    label: 'Agriculture / Horticulture loss assessment note (if applicable under state GR)',
    required: false,
    damageTypes: ['crop_damage'],
    note: 'Ask whether joint Agriculture Officer certification is required alongside the Forest panchnama.',
  },
  {
    id: 'doc-vet-pm',
    label: 'Government Veterinary Officer inspection / post-mortem report copy',
    required: true,
    damageTypes: ['livestock_loss'],
    note: 'Check state instructions on leaving the carcass undisturbed until veterinary verification.',
  },
  {
    id: 'doc-medical-records',
    label: 'Hospital admission/treatment records and official bills (keep private)',
    required: true,
    damageTypes: ['human_injury'],
    note: 'Submit directly to the authorized Forest office. Never paste diagnoses, ABHA IDs, or hospital numbers into online notes.',
  },
  {
    id: 'doc-death-pm-fir',
    label: 'Official police report/inquest, post-mortem, and death certificate copies',
    required: true,
    damageTypes: ['human_fatality'],
    note: 'Verify exact document list with the DFO/SDM office; DLSA/NALSA legal aid can help if records are delayed.',
  },
  {
    id: 'doc-bank-offline',
    label: 'Claimant bank mandate / DBT details (submit ONLY to verified government office)',
    required: true,
    damageTypes: ['crop_damage', 'livestock_loss', 'human_injury', 'human_fatality', 'property_damage'],
    note: 'NEVER enter bank account numbers, IFSC codes, UPI IDs, OTPs, or Aadhaar/PAN numbers inside this tool.',
  },
  {
    id: 'doc-active-gr',
    label: 'Note of active state Government Resolution (GR) / circular date cited by office',
    required: false,
    damageTypes: ['crop_damage', 'livestock_loss', 'human_injury', 'human_fatality', 'property_damage', 'recurring_presence'],
    note: 'Protects against offices applying outdated schedules or inconsistent checklists.',
  },
  {
    id: 'doc-incident-log',
    label: 'Date-wise log of sightings/calls (general village/ward name only, no nest/den GPS)',
    required: true,
    damageTypes: ['recurring_presence'],
    note: 'Protecting exact animal movement and habitat coordinates prevents poaching and retaliatory harm.',
  },
]);

export const PROCESS_STAGES = Object.freeze([
  {
    id: 'stage-1',
    order: 1,
    title: '1. Immediate Safety & Initial Intimation',
    whoActs: 'Resident / Local Body / Forest Range Control Room (or 112 for life threat)',
    citizenCheck: 'Prioritize human safety. Report the incident to the nearest Range Forest Office and note the date and acknowledgement reference privately.',
    trapToAvoid: 'Do not disturb wildlife or delay medical treatment while waiting for forms.',
  },
  {
    id: 'stage-2',
    order: 2,
    title: '2. Field Inspection & Panchnama',
    whoActs: 'Range Forest Officer (RFO) / Beat Guard (+ Revenue / Agriculture / Vet as applicable)',
    citizenCheck: 'Ensure the written panchnama notes the date, general area, type of loss, and witness observations accurately. Ask for a signed copy.',
    trapToAvoid: 'Do not sign a blank or incomplete panchnama sheet.',
  },
  {
    id: 'stage-3',
    order: 3,
    title: '3. Supporting Technical Certification',
    whoActs: 'Veterinary Officer / Agriculture Officer / Government Hospital / Police (per damage type)',
    citizenCheck: 'Confirm which supporting department reports are mandatory under your state circular so the file is not returned incomplete.',
    trapToAvoid: 'Private certificates may not satisfy rules that mandate government-officer verification.',
  },
  {
    id: 'stage-4',
    order: 4,
    title: '4. Formal Claim Registration at Range / Division',
    whoActs: 'Range Forest Officer (RFO) forwarding to DFO / DCF',
    citizenCheck: 'Collect an inward/diary number and list of all attached documents submitted.',
    trapToAvoid: 'Verbal assurances from staff do not prove a claim file is registered.',
  },
  {
    id: 'stage-5',
    order: 5,
    title: '5. Scrutiny, Approval & Sanction Order',
    whoActs: 'DFO / DCF / Conservator (per state delegation limits)',
    citizenCheck: 'Verify whether written deficiency notices were issued. Request the active GR/circular version if rules appear inconsistent.',
    trapToAvoid: 'Do not assume sanction guarantees immediate bank credit.',
  },
  {
    id: 'stage-6',
    order: 6,
    title: '6. Treasury / DBT Disbursement',
    whoActs: 'Division Accounts / State Treasury',
    citizenCheck: 'Confirm sanction order date and check disbursement status directly through official office notices or RTI if delayed.',
    trapToAvoid: 'Never share OTPs or pay unauthorized intermediaries claiming to speed up release.',
  },
  {
    id: 'stage-7',
    order: 7,
    title: '7. Delay, Deficiency, Rejection, or Escalation',
    whoActs: 'Senior Forest Officers (CF/CCF/CWLW) / Grievance Portal / RTI / Legal Aid',
    citizenCheck: 'Request reasons for return or rejection in writing before appealing or filing an RTI for file movement.',
    trapToAvoid: 'Never rely on retaliatory action or informal social-media shaming of wildlife locations.',
  },
]);

export const STATUS_EXPLANATIONS = Object.freeze([
  {
    id: 'intimated_locally',
    label: 'Intimated locally',
    meaning: 'Initial information reached the local beat/panchayat or control room, but formal claim registration may not exist yet.',
    nextStep: 'Ask for written acknowledgement and confirm when site inspection is scheduled.',
  },
  {
    id: 'inspection_pending',
    label: 'Inspection pending',
    meaning: 'Site verification and panchnama by Forest/supporting officers have not been recorded yet.',
    nextStep: 'Keep date-stamped evidence safe privately and follow up with the Range Office in writing.',
  },
  {
    id: 'panchnama_recorded',
    label: 'Panchnama recorded',
    meaning: 'Field inspection report is drafted. It does NOT mean compensation is approved or sanctioned.',
    nextStep: 'Request a copy and check which supporting certificates (vet/agri/medical) are still needed.',
  },
  {
    id: 'under_scrutiny',
    label: 'Under scrutiny',
    meaning: 'The Division office (DFO/DCF) is reviewing completeness and eligibility against the active state GR.',
    nextStep: 'Track inward date locally; escalate politely if no written update is received after prolonged delay.',
  },
  {
    id: 'additional_docs_requested',
    label: 'Additional documents requested',
    meaning: 'The office flagged missing or unclear paperwork (e.g. land record, vet report, or mandate form).',
    nextStep: 'Get the deficiency list in writing and obtain a dated receipt when submitting copies.',
  },
  {
    id: 'sanctioned_awaiting_disbursement',
    label: 'Sanctioned, awaiting disbursement',
    meaning: 'Written sanction order exists, pending budget release or treasury/DBT transfer.',
    nextStep: 'Keep a copy of the sanction order reference privately and confirm disbursement cycle with the division accounts desk.',
  },
  {
    id: 'returned_or_rejected',
    label: 'Returned or rejected',
    meaning: 'The claim was closed or returned due to eligibility, species/zone rules, or missing evidence.',
    nextStep: 'Request a written reasoned order citing the exact state GR/circular. Consult DLSA/NALSA or appellate authority if disputed.',
  },
  {
    id: 'no_response_delay',
    label: 'No response / prolonged delay',
    meaning: 'No written acknowledgement, inspection, or status update has been provided.',
    nextStep: 'Move up the safe escalation ladder (DFO -> CCF/CWLW -> CPGRAMS -> RTI for file status).',
  },
]);

export const RESPONSE_TRACKER_RECORDS = Object.freeze([
  {
    id: 'demo-hwc-mh-01',
    recordType: 'illustrative_demo',
    title: 'Demo: Fringe-area crop damage joint verification note',
    jurisdictionId: 'maharashtra',
    geographyLabel: 'Maharashtra (Illustrative District — Demo Only)',
    damageType: 'crop_damage',
    zoneContext: 'eco_sensitive_buffer',
    statusId: 'panchnama_recorded',
    authority: 'Divisional Forest Office (Illustrative Demo)',
    sourceId: 'src-maharashtra-forest',
    ruleVersion: 'MH-HWC-2026.12 (verify latest GR)',
    lastVerifiedAt: '2026-12-28',
    qualityStatus: 'verified',
    conflictFlag: false,
    summary:
      'Example of a complete panchnama stage record showing joint Forest and Agriculture note verification without publishing farm GPS or claimant identity.',
    dataNote: 'Synthetic demo record for workflow understanding only; not a real case or payment record.',
  },
  {
    id: 'demo-hwc-mh-02',
    recordType: 'illustrative_demo',
    title: 'Demo: Conflicting circular checklist note (older vs revised GR)',
    jurisdictionId: 'maharashtra',
    geographyLabel: 'Maharashtra (Illustrative Taluka — Demo Only)',
    damageType: 'livestock_loss',
    zoneContext: 'outside_pa_revenue',
    statusId: 'additional_docs_requested',
    authority: 'Range Forest Office (Illustrative Demo)',
    sourceId: 'src-maharashtra-forest',
    ruleVersion: 'MH-GR-CONFLICT-CHECK',
    lastVerifiedAt: '2026-12-20',
    qualityStatus: 'conflicting',
    conflictFlag: true,
    conflictDetails:
      'Older local handout lists different supporting documents than the revised state GR reference. Confirm the active GR date in writing before re-submitting.',
    summary:
      'Demonstrates how conflicting local instructions vs state circulars should be flagged transparently instead of guessing.',
    dataNote: 'Synthetic demo record illustrating conflict handling.',
  },
  {
    id: 'demo-hwc-od-01',
    recordType: 'illustrative_demo',
    title: 'Demo: Odisha wildlife portal reachability gap',
    jurisdictionId: 'odisha',
    geographyLabel: 'Odisha (Illustrative Range — Demo Only)',
    damageType: 'property_damage',
    zoneContext: 'reserve_or_pa',
    statusId: 'inspection_pending',
    authority: 'Principal CCF (Wildlife) / Local DFO (Illustrative Demo)',
    sourceId: 'src-odisha-wildlife',
    ruleVersion: 'OD-WILDLIFE-PORTAL-CHECK',
    lastVerifiedAt: '2026-05-02',
    qualityStatus: 'unavailable',
    conflictFlag: false,
    summary:
      'Demonstrates transparent handling when a state wildlife portal is unreachable: fall back to the main state Forest portal and written Range Office confirmation.',
    dataNote: 'Synthetic demo record referencing an unverified/unavailable portal state.',
  },
  {
    id: 'demo-hwc-ts-01',
    recordType: 'illustrative_demo',
    title: 'Demo: Stale Telangana ex-gratia circular check',
    jurisdictionId: 'telangana',
    geographyLabel: 'Telangana (Illustrative Mandal — Demo Only)',
    damageType: 'crop_damage',
    zoneContext: 'outside_pa_revenue',
    statusId: 'under_scrutiny',
    authority: 'Forest Divisional Officer (Illustrative Demo)',
    sourceId: 'src-telangana-forest',
    ruleVersion: 'TS-GO-2026.08 (stale)',
    lastVerifiedAt: '2026-08-18',
    qualityStatus: 'stale',
    conflictFlag: false,
    summary:
      'Last verification date is older than 90 days. Confirm whether the ex-gratia Government Order has been revised before relying on old checklist terms.',
    dataNote: 'Synthetic demo record demonstrating automatic >90-day freshness flag.',
  },
  {
    id: 'demo-hwc-mp-01',
    recordType: 'illustrative_demo',
    title: 'Demo: Incomplete state compensation circular metadata',
    jurisdictionId: 'madhya-pradesh',
    geographyLabel: 'Madhya Pradesh (Illustrative Block — Demo Only)',
    damageType: 'human_injury',
    zoneContext: 'eco_sensitive_buffer',
    statusId: 'intimated_locally',
    authority: 'MP Forest Dept. / Revenue Office (Illustrative Demo)',
    sourceId: 'src-mp-forest-incomplete',
    ruleVersion: '',
    lastVerifiedAt: '2026-11-10',
    qualityStatus: 'incomplete',
    conflictFlag: false,
    summary:
      'Missing rule version and direct compensation circular PDF link. Marked incomplete so users verify locally rather than assuming rules.',
    dataNote: 'Synthetic demo record illustrating incomplete metadata detection.',
  },
  {
    id: 'demo-hwc-dl-01',
    recordType: 'illustrative_demo',
    title: 'Demo: Superseded urban conflict advisory replaced by newer review',
    jurisdictionId: 'delhi',
    geographyLabel: 'NCT of Delhi (Illustrative Zone — Demo Only)',
    damageType: 'recurring_presence',
    zoneContext: 'urban_peri_urban',
    statusId: 'no_response_delay',
    authority: 'GNCTD Forest & Wildlife Dept. (Illustrative Demo)',
    sourceId: 'src-delhi-forest',
    ruleVersion: 'DL-2025-OLD (superseded)',
    lastVerifiedAt: '2026-03-10',
    qualityStatus: 'superseded',
    supersededBy: 'DL-HWC-2026.12 (verify urban response order)',
    conflictFlag: false,
    summary:
      'Historical record retained for auditability and marked superseded so residents check the latest urban wildlife response protocol instead.',
    dataNote: 'Synthetic demo record demonstrating superseded-rule transparency.',
  },
  {
    id: 'demo-hwc-ka-01',
    recordType: 'illustrative_demo',
    title: 'Demo: Delayed disbursement follow-up via RTI / Legal Aid',
    jurisdictionId: 'karnataka',
    geographyLabel: 'Karnataka (Illustrative Taluk — Demo Only)',
    damageType: 'human_fatality',
    zoneContext: 'uncertain_zone',
    statusId: 'sanctioned_awaiting_disbursement',
    authority: 'DCF Office / Treasury (Illustrative Demo)',
    sourceId: 'src-karnataka-rti',
    ruleVersion: 'KA-HWC-UNBUNDLED',
    lastVerifiedAt: '2026-12-28',
    qualityStatus: 'incomplete',
    conflictFlag: false,
    summary:
      'Shows safe escalation path when a sanctioned order awaits payment: request file-movement status via RTI Online and consult DLSA legal aid if needed.',
    dataNote: 'Synthetic demo record; direct state Forest circular URL is not bundled.',
  },
]);

export const ESCALATION_LADDER = Object.freeze([
  {
    step: 1,
    level: 'Range Forest Officer (RFO)',
    tier: 'district',
    whenToUse: 'First intimation, site inspection, panchnama copy, or initial diary/inward acknowledgement.',
    safeAction: 'Submit a concise dated written note keeping personal IDs out of shared notes and request an inward number.',
    sourceId: null,
  },
  {
    step: 2,
    level: 'Divisional Forest Officer (DFO) / DCF',
    tier: 'district',
    whenToUse: 'No inspection scheduled, missing panchnama copy, boundary confusion, or unresolved deficiency query.',
    safeAction: 'Attach your Range intimation date and ask which active state GR/circular applies to your incident type.',
    sourceId: null,
  },
  {
    step: 3,
    level: 'Conservator of Forests (CF/CCF) / Chief Wildlife Warden (CWLW)',
    tier: 'state',
    whenToUse: 'Prolonged delay after formal registration, disputed rejection, or recurring conflict safety gap.',
    safeAction: 'Send a factual representation referencing your DFO filing date and requesting a written reasoned response.',
    sourceId: 'src-moef-central',
  },
  {
    step: 4,
    level: 'Public Grievance Portal (CPGRAMS)',
    tier: 'central',
    whenToUse: 'Administrative delay or non-response where official grievance tracking is needed.',
    safeAction: 'Do NOT include Aadhaar, PAN, bank details, medical diagnoses, or exact wildlife nest/den coordinates in the grievance box.',
    sourceId: 'src-cpgrams',
  },
  {
    step: 5,
    level: 'Right to Information (RTI) Application',
    tier: 'state',
    whenToUse: 'To obtain official file movement, panchnama record, sanction status, or the exact circular/GR cited by the office.',
    safeAction: 'Ask for specific record dates and copies rather than opinions. Use your state RTI portal for state Forest offices.',
    sourceId: 'src-rti-central',
  },
  {
    step: 6,
    level: 'Free Legal Aid (DLSA / SLSA / NALSA)',
    tier: 'central',
    whenToUse: 'Eligible claimants facing hardship, fatality claim delays, or formal appeal after written rejection.',
    safeAction: 'Check eligibility and district office contacts through official NALSA/SLSA directories.',
    sourceId: 'src-nalsa',
  },
  {
    step: 7,
    level: 'NHRC (Serious Human-Rights Concerns)',
    tier: 'central',
    whenToUse: 'Severe life-safety neglect or systemic failure resulting in grave harm — informational reference only.',
    safeAction: 'Keep documentation factual and verify admissibility requirements directly on the official NHRC portal.',
    sourceId: 'src-nhrc',
  },
]);

export const GLOSSARY_ITEMS = Object.freeze([
  {
    term: 'Ex-gratia vs Compensation',
    definition:
      'Many Indian state Forest Departments treat wildlife conflict payments as ex-gratia relief governed by state Government Resolutions rather than a guaranteed legal settlement. Check your state wording carefully.',
  },
  {
    term: 'Panchnama',
    definition:
      'A written field-inspection record prepared in the presence of officials and independent witnesses documenting the date, site observations, and visible damage.',
  },
  {
    term: 'Chief Wildlife Warden (CWLW)',
    definition:
      'Statutory head of wildlife administration at the state/UT level under the Wild Life (Protection) Act, 1972.',
  },
  {
    term: 'DFO / DCF & RFO',
    definition:
      'Divisional Forest Officer / Deputy Conservator of Forests leads a forest division; Range Forest Officer (RFO) leads a field range and typically coordinates initial site inspections.',
  },
  {
    term: 'Eco-Sensitive Zone (ESZ)',
    definition:
      'A notified buffer area around Protected Areas where territorial and wildlife divisions may share overlapping reporting duties.',
  },
  {
    term: 'PMFBY',
    definition:
      'Pradhan Mantri Fasal Bima Yojana — a crop insurance scheme whose coverage for wild animal damage varies by state notification and season.',
  },
  {
    term: 'Sensitive Wildlife Location Data',
    definition:
      'Exact GPS coordinates of nests, dens, waterholes, or endangered-species movement corridors. Never publish these publicly because they enable poaching or retaliation.',
  },
  {
    term: 'Rule Version & Freshness',
    definition:
      'The circular/GR label and last-verified date for a reference entry. Entries older than 90 days are automatically flagged stale to prompt re-verification.',
  },
]);

export function getSourceById(sourceId) {
  return OFFICIAL_SOURCES.find((src) => src.id === sourceId) || null;
}

export function getJurisdictionById(jurisdictionId) {
  return (
    JURISDICTIONS.find((j) => j.id === jurisdictionId) ||
    JURISDICTIONS.find((j) => j.id === 'other')
  );
}

export function getDamageTypeById(damageTypeId) {
  return DAMAGE_TYPES.find((d) => d.id === damageTypeId) || DAMAGE_TYPES[0];
}

export function getZoneContextById(zoneContextId) {
  return ZONE_CONTEXTS.find((z) => z.id === zoneContextId) || ZONE_CONTEXTS[0];
}

export function getStatusById(statusId) {
  return STATUS_EXPLANATIONS.find((s) => s.id === statusId) || null;
}
