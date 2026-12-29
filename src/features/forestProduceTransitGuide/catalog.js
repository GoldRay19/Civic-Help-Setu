/**
 * @file catalog.js
 * @description Dated official government sources (including explicit verified,
 * stale, conflicting, unavailable, incomplete, and superseded records), multi-state
 * transit & community collection rules, produce/origin/movement variations,
 * dynamic document checklists, authorized office routing, escalation tiers, and
 * non-PII sample scenarios (#6452).
 */

import {
  DEFAULT_REFERENCE_DATE,
  NON_OFFICIAL_DISCLAIMER,
  NON_UNIFORMITY_SAFEGUARD,
  PRIVACY_NOTICE,
} from './schema.js';

export const GUIDE_META = Object.freeze({
  issueNumber: 6452,
  title: 'Public Forest Produce Transit Pass and Community Collection Rights Guide',
  ruleVersion: 'FOREST-TRANSIT-2026.12',
  lastVerifiedDate: DEFAULT_REFERENCE_DATE,
  disclaimer: NON_OFFICIAL_DISCLAIMER,
  nonUniformitySafeguard: NON_UNIFORMITY_SAFEGUARD,
  privacyNotice: PRIVACY_NOTICE,
});

export const AUTHORITATIVE_SOURCES = Object.freeze([
  // Central Statutes & National Portals
  {
    id: 'src-central-ntps',
    title: 'National Transit Pass System (NTPS) — One Nation-One Pass Portal',
    authority: 'Ministry of Environment, Forest and Climate Change (MoEF&CC)',
    sourceTier: 'national_portal',
    jurisdiction: 'National (Participating States & Inter-State Transit)',
    ruleVersion: 'NTPS Online TP & Self-NOC Framework',
    sourceUrl: 'https://ntps.nic.in/',
    lastVerifiedDate: '2026-12-20',
    dataStatus: 'verified',
    supersededBy: null,
    offlineFallback: 'Apply through the jurisdictional Range Forest Officer (RFO) or DFO counter if portal access is unavailable.',
    statusNote: 'Issues QR-coded Transit Permits (regulated species) and Self-Generated NOCs (state-exempted agroforestry species). Does not override Gram Sabha CFR MFP authority.',
  },
  {
    id: 'src-central-ifa-1927-s41',
    title: 'Indian Forest Act, 1927 — Section 41 (Control of Transit of Forest-Produce)',
    authority: 'Ministry of Law & Justice / MoEF&CC, Government of India',
    sourceTier: 'central_statute',
    jurisdiction: 'National Statutory Baseline (State Rules Framed Under Sec. 41)',
    ruleVersion: 'Act No. 16 of 1927 — Sections 2(4), 41, 42',
    sourceUrl: 'https://indiacode.gov.in/',
    lastVerifiedDate: '2026-12-18',
    dataStatus: 'verified',
    supersededBy: null,
    offlineFallback: 'Verify applicable State Forest Act / Transit Rules via District Forest Office or State Gazette.',
    statusNote: 'Empowers State Governments to frame species-specific transit pass rules, check-post stops, and exemptions.',
  },
  {
    id: 'src-central-ifa-bamboo-pre2017',
    title: 'Indian Forest Act, 1927 — Legacy Section 2(7) Bamboo-as-Tree Classification',
    authority: 'Ministry of Law & Justice, Government of India',
    sourceTier: 'central_statute',
    jurisdiction: 'Historical Pre-Amendment Provision',
    ruleVersion: 'Pre-2017 Amendment Text',
    sourceUrl: 'https://indiacode.gov.in/',
    lastVerifiedDate: '2026-12-18',
    dataStatus: 'superseded',
    supersededBy: 'src-central-ifa-bamboo-2017',
    offlineFallback: 'Refer to the 2017 Amendment omitting non-forest bamboo from Section 2(7) and current state transit notifications.',
    statusNote: 'Superseded for non-forest/private land bamboo by the Indian Forest (Amendment) Act, 2017; bamboo inside notified forest areas remains regulated unless exempted under FRA/PESA.',
  },
  {
    id: 'src-central-ifa-bamboo-2017',
    title: 'Indian Forest (Amendment) Act, 2017 — Non-Forest Bamboo Exemption',
    authority: 'MoEF&CC / Ministry of Law & Justice, Government of India',
    sourceTier: 'central_statute',
    jurisdiction: 'National (Non-Forest / Private Land Bamboo)',
    ruleVersion: 'Amendment to Section 2(7), IFA 1927',
    sourceUrl: 'https://moef.gov.in/',
    lastVerifiedDate: '2026-12-18',
    dataStatus: 'verified',
    supersededBy: null,
    offlineFallback: 'Carry land ownership RoR/patta proof and check state agroforestry check-post advisories when transporting non-forest bamboo.',
    statusNote: 'Omits bamboo grown on non-forest land from the definition of "tree" under IFA 1927, freeing private-land bamboo from central felling/transit permit rules (verify state-specific check-post origin proofs).',
  },
  {
    id: 'src-central-fra-2006-s3c',
    title: 'Forest Rights Act, 2006 — Section 3(1)(c) & Amendment Rules 2012 Rule 2(1)(d)',
    authority: 'Ministry of Tribal Affairs (MoTA), Government of India',
    sourceTier: 'central_statute',
    jurisdiction: 'All India FRA Areas (FDST & OTFD Communities)',
    ruleVersion: 'Act No. 2 of 2007 & G.S.R. 669(E) Rules 2012',
    sourceUrl: 'https://forestrights.tribal.gov.in/',
    lastVerifiedDate: '2026-12-22',
    dataStatus: 'verified',
    supersededBy: null,
    offlineFallback: 'Inspect Gazette G.S.R. 669(E) at the Sub-Divisional Level Committee (SDLC) or District Tribal Welfare Office.',
    statusNote: 'Recognizes community ownership, collection, local processing, and transport of Minor Forest Produce (MFP) by head-load/bicycle/handcart and empowers Gram Sabha transit pass committees.',
  },
  {
    id: 'src-central-pesa-1996',
    title: 'PESA Act, 1996 — Section 4(m)(ii) Gram Sabha Ownership of Minor Forest Produce',
    authority: 'Ministry of Panchayati Raj, Government of India',
    sourceTier: 'central_statute',
    jurisdiction: 'Fifth Schedule Areas across 10 PESA States',
    ruleVersion: 'Act No. 40 of 1996 — Section 4(m)(ii)',
    sourceUrl: 'https://panchayat.gov.in/',
    lastVerifiedDate: '2026-12-15',
    dataStatus: 'verified',
    supersededBy: null,
    offlineFallback: 'Confirm state-specific PESA Rules (e.g., MH PESA Rules 2014, MP PESA Rules 2022) at the Block/Janpad Panchayat office.',
    statusNote: 'Endows Gram Sabhas in Fifth Schedule Areas with ownership of Minor Forest Produce; operative procedures depend on notified State PESA Rules.',
  },
  {
    id: 'src-central-trifed-mfp',
    title: 'TRIFED — MSP for Minor Forest Produce (MFP) & Van Dhan Vikas Kendra Guidelines',
    authority: 'Tribal Cooperative Marketing Development Federation of India (TRIFED), MoTA',
    sourceTier: 'state_coop_msp',
    jurisdiction: 'National (Tribal Collector Clusters & Procurement Centres)',
    ruleVersion: 'MSP for MFP / PM Van Dhan Yojana',
    sourceUrl: 'https://trifed.tribal.gov.in/',
    lastVerifiedDate: '2026-11-28',
    dataStatus: 'verified',
    supersededBy: null,
    offlineFallback: 'Contact District Tribal Welfare / ITDA or nearest Van Dhan Vikas Kendra for seasonal MSP price lists.',
    statusNote: 'Publishes indicative MSP list and Van Dhan cluster support; procurement rates and nationalized species exceptions vary by state federation.',
  },
  {
    id: 'src-central-parivesh',
    title: 'PARIVESH Portal — Forest & Wildlife Clearance Reference',
    authority: 'MoEF&CC, Government of India',
    sourceTier: 'national_portal',
    jurisdiction: 'National (Protected Areas / ESZ / Forest Diversion Context)',
    ruleVersion: 'PARIVESH 2.0 Portal',
    sourceUrl: 'https://parivesh.nic.in/',
    lastVerifiedDate: '2026-12-10',
    dataStatus: 'verified',
    supersededBy: null,
    offlineFallback: 'Confirm Eco-Sensitive Zone (ESZ) / Sanctuary boundaries directly with the local DFO / Wildlife Warden.',
    statusNote: 'Relevant when verifying whether a parcel lies near a National Park, Wildlife Sanctuary, or Eco-Sensitive Zone with stricter movement restrictions.',
  },
  {
    id: 'src-central-nalsa-cpgrams',
    title: 'CPGRAMS Public Grievance & NALSA Free Legal Aid Portals',
    authority: 'DARPG & National Legal Services Authority (NALSA)',
    sourceTier: 'district_grievance',
    jurisdiction: 'National Escalation & Legal Aid',
    ruleVersion: 'CPGRAMS / Legal Services Authorities Act, 1987',
    sourceUrl: 'https://pgportal.gov.in/',
    lastVerifiedDate: '2026-12-20',
    dataStatus: 'verified',
    supersededBy: null,
    offlineFallback: 'File physical petitions with the District Legal Services Authority (DLSA) or District Collectorate grievance desk.',
    statusNote: 'Use CPGRAMS, RTI Online (rtionline.gov.in), or DLSA (nalsa.gov.in) when wrongful seizure, unreasoned transit refusal, or Gram Sabha pass obstruction occurs.',
  },
  {
    id: 'src-central-nalsa',
    title: 'National Legal Services Authority (NALSA) — Legal Aid Directory',
    authority: 'National Legal Services Authority (NALSA)',
    sourceTier: 'district_grievance',
    jurisdiction: 'National (SLSA & DLSA Offices)',
    ruleVersion: 'Legal Services Authorities Act, 1987',
    sourceUrl: 'https://nalsa.gov.in/',
    lastVerifiedDate: '2026-12-20',
    dataStatus: 'verified',
    supersededBy: null,
    offlineFallback: 'Visit the District Court Legal Aid Clinic (DLSA) for Scheduled Tribe / forest dweller legal assistance.',
    statusNote: 'Provides free legal aid eligibility and DLSA contact links for FRA/MFP seizure or appeal disputes.',
  },
  {
    id: 'src-central-rti',
    title: 'RTI Online — Central & State Record Inspection Reference',
    authority: 'Department of Personnel & Training, Government of India',
    sourceTier: 'district_grievance',
    jurisdiction: 'National (Central Ministries; State RTI portals vary)',
    ruleVersion: 'Right to Information Act, 2005',
    sourceUrl: 'https://rtionline.gov.in/',
    lastVerifiedDate: '2026-12-12',
    dataStatus: 'verified',
    supersededBy: null,
    offlineFallback: 'Submit written RTI applications to the Divisional Forest Officer (PIO) or SDLC/Tribal Office.',
    statusNote: 'Useful for obtaining current notified exempted-species lists, check-post transit fee schedules, or written reasons for permit rejection.',
  },

  // State-Specific Sources (including explicit verified, stale, conflicting, unavailable, and incomplete states)
  {
    id: 'src-mh-forest-rules-2014',
    title: 'Maharashtra Forest Rules, 2014 (Chapter VII Transit) & 2017 Bamboo Notification',
    authority: 'Maharashtra Forest Department',
    sourceTier: 'state_forest_rules',
    jurisdiction: 'State of Maharashtra',
    ruleVersion: 'MFR 2014 Chapter VII + 2017 Private Bamboo Exemption',
    sourceUrl: 'https://mahaforest.gov.in/',
    lastVerifiedDate: '2026-12-16',
    dataStatus: 'verified',
    supersededBy: null,
    offlineFallback: 'Contact local Range Forest Office / DCF for current exempted agroforestry species list.',
    statusNote: 'Governs timber/produce transit permits across Maharashtra; private-land bamboo is exempted from Chapter VII TP, while Tendu/Apta have special trade & CFR rules.',
  },
  {
    id: 'src-mh-tribal-cfr',
    title: 'Maharashtra Tribal Development & PESA / CFR Gram Sabha MFP Transit Framework',
    authority: 'Tribal Development Department, Government of Maharashtra',
    sourceTier: 'state_tribal_pesa',
    jurisdiction: 'Maharashtra Scheduled Areas & Recognized CFR Gram Sabhas',
    ruleVersion: 'Maharashtra PESA Rules, 2014 / CFR Transit Pass Guidelines',
    sourceUrl: 'https://tribal.maharashtra.gov.in/',
    lastVerifiedDate: '2026-12-14',
    dataStatus: 'verified',
    supersededBy: null,
    offlineFallback: 'Coordinate with Project Officer ITDP / Gram Sabha CFR Management Committee for printed transit books.',
    statusNote: 'Recognized CFR and PESA Gram Sabhas may authorize transit pass books for community-harvested MFP including bamboo and tendu.',
  },
  {
    id: 'src-mp-forest-transit',
    title: 'Madhya Pradesh Transit (Forest Produce) Rules & MPOnline Forest Services',
    authority: 'Madhya Pradesh Forest Department',
    sourceTier: 'state_forest_rules',
    jurisdiction: 'State of Madhya Pradesh',
    ruleVersion: 'MP Transit (Forest Produce) Rules, 2000 & NTPS Integration',
    sourceUrl: 'https://forest.mponline.gov.in/',
    lastVerifiedDate: '2026-12-15',
    dataStatus: 'verified',
    supersededBy: null,
    offlineFallback: 'Use NTPS (ntps.nic.in) or visit the Range Forest Officer / Lok Seva Kendra.',
    statusNote: 'Integrates NTPS for agroforestry & timber permits; nationalized MFPs (such as Tendu patta, Sal seed) follow MP State MFP Federation rules unless modified under PESA.',
  },
  {
    id: 'src-mp-tribal-pesa',
    title: 'Madhya Pradesh Tribal Affairs & PESA Rules 2022 MFP Provisions',
    authority: 'Tribal Affairs Department, Government of Madhya Pradesh',
    sourceTier: 'state_tribal_pesa',
    jurisdiction: 'Madhya Pradesh Fifth Schedule PESA Gram Sabhas',
    ruleVersion: 'MP PESA Rules, 2022 (MFP Collection & Sale)',
    sourceUrl: 'https://tribal.mp.gov.in/',
    lastVerifiedDate: '2026-12-10',
    dataStatus: 'verified',
    supersededBy: null,
    offlineFallback: 'Verify Gram Sabha MFP resolution and local PESA coordinator instructions at Janpad Panchayat.',
    statusNote: 'Explains Gram Sabha resolutions for tendu/MFP management in notified PESA blocks.',
  },
  {
    id: 'src-od-tt-unavailable',
    title: 'Odisha Timber & Other Forest Produce Transit Rules, 1980 (Portal Notice)',
    authority: 'Forest, Environment & Climate Change Department, Government of Odisha',
    sourceTier: 'state_forest_rules',
    jurisdiction: 'State of Odisha',
    ruleVersion: 'Odisha TT Rules, 1980 / Form-I & Form-III',
    sourceUrl: '',
    lastVerifiedDate: '2026-12-01',
    dataStatus: 'unavailable',
    supersededBy: null,
    offlineFallback: 'State online TT portal link lacks verified official .gov.in HTTPS host status here. Apply via Range Forest Officer / DFO or NTPS (ntps.nic.in) and verify Form-III/Form-I locally.',
    statusNote: 'Marked unavailable so citizens are not routed to unverified third-party domains; confirm Kendu leaf state trade rules vs CFR MFP exemptions directly with DFO / SDLC.',
  },
  {
    id: 'src-od-stsc-fra',
    title: 'Odisha ST & SC Development — FRA CFR & Gram Panchayat MFP Rules',
    authority: 'ST & SC Development Department, Government of Odisha',
    sourceTier: 'state_tribal_pesa',
    jurisdiction: 'State of Odisha (Scheduled & FRA Gram Sabhas)',
    ruleVersion: 'Odisha GP (MFP Administration) Rules, 2002 & FRA CFR Guidelines',
    sourceUrl: 'https://stsc.odisha.gov.in/',
    lastVerifiedDate: '2026-12-10',
    dataStatus: 'verified',
    supersededBy: null,
    offlineFallback: 'Confirm current district list of exempted 68+ MFPs and Kendu leaf rules with ITDA / Gram Panchayat.',
    statusNote: 'Governs non-nationalized MFP registration/collection at Gram Panchayat level alongside FRA CFR Gram Sabha transit rights.',
  },
  {
    id: 'src-cg-forest-conflicting',
    title: 'Chhattisgarh Forest Produce Transit Rules & CFR / Tendu Coordination',
    authority: 'Forest & Climate Change Department, Government of Chhattisgarh',
    sourceTier: 'state_forest_rules',
    jurisdiction: 'State of Chhattisgarh',
    ruleVersion: 'CG Transit (Forest Produce) Rules, 2001 & NTPS',
    sourceUrl: 'https://forest.cg.gov.in/',
    lastVerifiedDate: '2026-11-18',
    dataStatus: 'conflicting',
    supersededBy: null,
    offlineFallback: 'Confirm with both DFO and District Tribal/FRA Cell whether produce falls under Gram Sabha CFR pass or CGMFPFED nationalized procurement.',
    statusNote: 'Conflicting field practice reported between Forest Dept check-posts, CGMFPFED seasonal procurement rules for nationalized MFP (tendu/sal), and Gram Sabha CFR transit permits.',
  },
  {
    id: 'src-jh-forest-portal',
    title: 'Jharkhand Forest Department — Transit & Single Window Rules',
    authority: 'Department of Forest, Environment & Climate Change, Jharkhand',
    sourceTier: 'state_forest_rules',
    jurisdiction: 'State of Jharkhand',
    ruleVersion: 'Jharkhand Forest Produce Transit Rules / NTPS Linkage',
    sourceUrl: 'https://forest.jharkhand.gov.in/',
    lastVerifiedDate: '2026-11-25',
    dataStatus: 'conflicting',
    supersededBy: null,
    offlineFallback: 'Verify Kendu leaf / lac / mahua transit instructions at local Range Office and Gram Sabha CFR register.',
    statusNote: 'Operational rules differ across PESA/CFR Gram Sabha transit passes, Kendu leaf state trade, and Forest Dept NTPS check-post procedures.',
  },
  {
    id: 'src-ka-aranya',
    title: 'Karnataka Forest Department — Karnataka Forest Rules, 1969 (Transit Rules)',
    authority: 'Karnataka Forest Department (Aranya)',
    sourceTier: 'state_forest_rules',
    jurisdiction: 'State of Karnataka',
    ruleVersion: 'Karnataka Forest Rules, 1969 (Rules 144–165)',
    sourceUrl: 'https://aranya.gov.in/',
    lastVerifiedDate: '2026-12-08',
    dataStatus: 'verified',
    supersededBy: null,
    offlineFallback: 'Visit Range Forest Officer / Deputy Conservator of Forests for patta land tree-felling and transit permit verification.',
    statusNote: 'Maintains strict species-level distinctions (sandalwood, rosewood, teak vs exempted farm species) and district-level check-post permits.',
  },
  {
    id: 'src-kl-forest-stale',
    title: 'Kerala Forest Produce Transit Rules, 1975 — Homestead Exemption Schedule',
    authority: 'Kerala Forest & Wildlife Department',
    sourceTier: 'state_forest_rules',
    jurisdiction: 'State of Kerala',
    ruleVersion: 'Kerala Forest Produce Transit Rules, 1975 (Schedule Exemptions)',
    sourceUrl: 'https://keralaforest.gov.in/',
    lastVerifiedDate: '2026-03-10',
    dataStatus: 'stale',
    supersededBy: null,
    offlineFallback: 'Re-verify current homestead tree/bamboo exemption list and rosewood/sandalwood restrictions on keralaforest.gov.in or Range Office.',
    statusNote: 'Last verified >180 days ago. Schedule of exempted private-land species and e-pass procedures is amended periodically by state notifications.',
  },
  {
    id: 'src-gj-forests',
    title: 'Gujarat Forest Department — NTPS & State Transit Permit Guidelines',
    authority: 'Forests & Environment Department, Government of Gujarat',
    sourceTier: 'state_forest_rules',
    jurisdiction: 'State of Gujarat',
    ruleVersion: 'Gujarat Forest Transit Rules & NTPS Adoption',
    sourceUrl: 'https://forests.gujarat.gov.in/',
    lastVerifiedDate: '2026-12-05',
    dataStatus: 'verified',
    supersededBy: null,
    offlineFallback: 'Apply via NTPS or local RFO/DCF office with 7/12 land extract and species schedule.',
    statusNote: 'Adopts NTPS for intra/inter-state timber and agroforestry movement; PESA Gram Sabhas hold MFP rights in Fifth Schedule talukas.',
  },
  {
    id: 'src-uk-forest-van-panchayat',
    title: 'Uttarakhand Transit of Timber & Other Forest Produce Rules, 2012',
    authority: 'Uttarakhand Forest Department',
    sourceTier: 'state_forest_rules',
    jurisdiction: 'State of Uttarakhand (incl. Van Panchayat Areas)',
    ruleVersion: 'Uttarakhand Transit Rules, 2012 — Schedule B/C & Van Panchayat Rules',
    sourceUrl: 'https://forest.uk.gov.in/',
    lastVerifiedDate: '2026-11-30',
    dataStatus: 'verified',
    supersededBy: null,
    offlineFallback: 'Coordinate with Van Panchayat Sarpanch and Range Officer / SDO / DFO for Rawanna / Schedule B-C transit pass.',
    statusNote: 'Distinguishes Van Panchayat community-managed forests, medicinal plant (jadi-booti) permits, and private farm timber transit.',
  },
  {
    id: 'src-hp-forest',
    title: 'Himachal Pradesh Forest Produce Transit (Land Routes) Rules',
    authority: 'Himachal Pradesh Forest Department',
    sourceTier: 'state_forest_rules',
    jurisdiction: 'State of Himachal Pradesh',
    ruleVersion: 'HP Transit (Land Routes) Rules & NTFP/Medicinal Plant Permits',
    sourceUrl: 'https://hpforest.gov.in/',
    lastVerifiedDate: null,
    dataStatus: 'incomplete',
    supersededBy: null,
    offlineFallback: 'Verify latest 2025/2026 Annexure-A land-route pass format and medicinal-herb export fees at the local DFO office.',
    statusNote: 'Amendment verification date is missing; confirm current hammer-mark, medicinal-herb royalty, and NTPS mapping directly with the local DFO.',
  },
  {
    id: 'src-tn-forests',
    title: 'Tamil Nadu Timber Transit Rules, 1968 & Hill Area Preservation Rules',
    authority: 'Tamil Nadu Forest Department',
    sourceTier: 'state_forest_rules',
    jurisdiction: 'State of Tamil Nadu',
    ruleVersion: 'TN Timber Transit Rules (Form I / Form II) & Private Forests Act',
    sourceUrl: 'https://forests.tn.gov.in/',
    lastVerifiedDate: '2026-12-02',
    dataStatus: 'verified',
    supersededBy: null,
    offlineFallback: 'Obtain District Collector / Hill Area Tree Committee NOC where applicable before requesting Form-I/Form-II permit.',
    statusNote: 'Hill districts and notified private-forest areas require prior felling/removal NOCs in addition to transit permits.',
  },
  {
    id: 'src-ts-forests',
    title: 'Telangana Forest Department — NTPS & GCC MFP Framework',
    authority: 'Telangana Forest Department',
    sourceTier: 'state_forest_rules',
    jurisdiction: 'State of Telangana',
    ruleVersion: 'Telangana Forest Produce Transit Rules & NTPS',
    sourceUrl: 'https://forests.telangana.gov.in/',
    lastVerifiedDate: '2026-12-04',
    dataStatus: 'verified',
    supersededBy: null,
    offlineFallback: 'Check NTPS (ntps.nic.in) or nearest Range Office / ITDA Girijan Cooperative Society.',
    statusNote: 'Uses NTPS for inter-state/intra-state transit passes; Girijan Cooperative Corporation operates MFP procurement in scheduled zones.',
  },
]);

export const PRODUCE_CATALOG = Object.freeze({
  mfp_non_nationalized: {
    id: 'mfp_non_nationalized',
    label: 'Non-Nationalized Minor Forest Produce (Mahua, Lac, Honey, Wild Fruits, Gums)',
    shortTag: 'Non-Nationalized MFP',
    summary:
      'Non-timber forest produce traditionally gathered for subsistence or livelihood that is NOT reserved under a state monopoly trade law.',
    collectionRule:
      'Under FRA Section 3(1)(c) and PESA Section 4(m)(ii), recognized forest-dwelling communities and Gram Sabhas own and may collect, process, and dispose of non-nationalized MFP without paying forest royalty.',
    transitRule:
      'FRA Rules 2012 Rule 2(1)(d) permits local transport by head-load, bicycle, or handcart within/outside forest areas for livelihood; motorized bulk transport uses Gram Sabha CFR transit books or state/NTPS transit rules where applicable.',
    nonUniformityNote:
      'Whether a specific gum, bark, resin, or seed is exempt varies by state schedule and by whether harvesting occurs inside a Protected Area.',
    riskLevel: 'low_to_moderate',
    sourceIds: ['src-central-fra-2006-s3c', 'src-central-pesa-1996', 'src-central-trifed-mfp'],
  },
  mfp_nationalized_tendu: {
    id: 'mfp_nationalized_tendu',
    label: 'State-Regulated / Nationalized MFP (Tendu / Kendu Leaves, Sal Seed, Harra)',
    shortTag: 'Nationalized MFP',
    summary:
      'High-value commercial NTFPs historically regulated under state trade monopoly acts or state MFP federations (such as Tendu/Kendu patta).',
    collectionRule:
      'In non-CFR areas, seasonal collection, grading, and procurement occur through state-appointed cooperatives, Forest Development Corporations, or MFP Federations (e.g., CGMFPFED, MP MFP Fed, Odisha Kendu Leaf wing). In recognized CFR/PESA areas, Gram Sabhas assert management/sale rights subject to state procedures.',
    transitRule:
      'Do NOT assume automatic exemption from transit documentation: check whether a State Federation purchase/transit coupon, Gram Sabha CFR pass, or Range Officer permit is mandatory.',
    nonUniformityNote:
      'Maharashtra, MP, Chhattisgarh, Odisha, and Jharkhand treat Tendu/Kendu leaves differently—and rules even differ between Fifth Schedule CFR villages and adjacent non-CFR beats.',
    riskLevel: 'high',
    sourceIds: ['src-central-fra-2006-s3c', 'src-mh-tribal-cfr', 'src-cg-forest-conflicting', 'src-od-stsc-fra'],
  },
  bamboo_private: {
    id: 'bamboo_private',
    label: 'Bamboo Grown on Private / Non-Forest Agroforestry Land',
    shortTag: 'Private-Land Bamboo',
    summary:
      'Cultivated bamboo grown on private patta, agricultural, or homestead non-forest land.',
    collectionRule:
      'The Indian Forest (Amendment) Act, 2017 omitted bamboo on non-forest land from the central definition of "tree", removing central felling permit requirements on private land.',
    transitRule:
      'Inter-state or check-post transport commonly uses a Self-Generated NOC on NTPS (ntps.nic.in) plus land-ownership (RoR/7-12/Patta) proof showing non-forest origin.',
    nonUniformityNote:
      'Crossing state borders or moving through forest check-posts without origin proof (RoR/Patta or NTPS Self-NOC) can trigger detention if officers cannot distinguish private bamboo from forest bamboo.',
    riskLevel: 'moderate',
    sourceIds: ['src-central-ifa-bamboo-2017', 'src-central-ifa-bamboo-pre2017', 'src-central-ntps'],
  },
  bamboo_forest_cfr: {
    id: 'bamboo_forest_cfr',
    label: 'Bamboo Inside Notified Forest / Community Forest Resource (CFR) Area',
    shortTag: 'Forest / CFR Bamboo',
    summary:
      'Natural bamboo growing inside Community Forest Resource (CFR) areas or notified Reserved/Protected Forests.',
    collectionRule:
      'Bamboo remains classified as "forest produce" (and MFP under FRA Section 2(1)(i)). Inside recognized CFR areas, the Gram Sabha Conservation & Management Committee sets sustainable harvesting rules; outside CFR, Forest Department working plans govern.',
    transitRule:
      'Recognized CFR Gram Sabhas issue Gram Sabha-authorized transit passes (or coordinate with state tribal/forest portals where applicable); non-CFR forest bamboo strictly requires a Forest Department Transit Pass (NTPS / Range Office).',
    nonUniformityNote:
      'Central 2017 deregulation applies ONLY to non-forest land bamboo—never assume forest bamboo is permit-free.',
    riskLevel: 'high',
    sourceIds: ['src-central-fra-2006-s3c', 'src-mh-tribal-cfr', 'src-central-ifa-bamboo-2017'],
  },
  timber_agroforestry: {
    id: 'timber_agroforestry',
    label: 'Agroforestry / Private Patta-Land Timber (Exempted vs Regulated Species)',
    shortTag: 'Private Timber',
    summary:
      'Trees planted or standing on private revenue/patta holdings (such as eucalyptus, poplar, subabul, vs regulated teak, rosewood, sandalwood).',
    collectionRule:
      'Even on private land, many states require tree-felling permission or prior intimation for non-exempted species and strictly restrict felling in hill/eco-sensitive zones.',
    transitRule:
      'Use NTPS (ntps.nic.in): state-exempted farm species typically qualify for a digital Self-NOC, whereas regulated species require field inspection, property/hammer marking, and a DFO/RFO Transit Permit.',
    nonUniformityNote:
      'An exempted agroforestry species in one state (e.g., Gujarat or UP) may be regulated in another state (e.g., Kerala or Karnataka); sandalwood and rosewood face strict statutory controls almost everywhere.',
    riskLevel: 'high',
    sourceIds: ['src-central-ntps', 'src-central-ifa-1927-s41', 'src-ka-aranya', 'src-kl-forest-stale'],
  },
  timber_forest_salvage: {
    id: 'timber_forest_salvage',
    label: 'Forest Timber / Dead-Fallen Wood / Depot Timber',
    shortTag: 'Forest / Depot Timber',
    summary:
      'Timber originating from government forest coupes, salvage operations, or auctioned forest depots.',
    collectionRule:
      'Subject to strict Indian Forest Act / State Forest Act control; commercial removal without written Forest Department authorization or depot sale order is an offence.',
    transitRule:
      'Mandatory official Transit Permit (NTPS / State Form-I) with hammer mark, log measurement list, and check-post endorsement; community MFP exemptions do NOT apply to timber.',
    nonUniformityNote:
      'Traditional nistar / domestic firewood concessions inside village forests are distinct from commercial timber transit and cannot be used for outside sale.',
    riskLevel: 'critical',
    sourceIds: ['src-central-ifa-1927-s41', 'src-central-ntps', 'src-tn-forests'],
  },
  medicinal_biodiversity: {
    id: 'medicinal_biodiversity',
    label: 'Wild Medicinal Plants, Roots, Bark & Biodiversity-Regulated Produce',
    shortTag: 'Medicinal / Biodiversity',
    summary:
      'Wild medicinal herbs, roots, rhizomes, bark, and aromatic plants harvested from forests, alpine meadows, or village commons.',
    collectionRule:
      'Subject to seasonal sustainability windows, Wildlife Protection Act Schedule protections (prohibited species), State Medicinal Plant / Forest Royalty schedules, and Biological Diversity Act (BMC / People’s Biodiversity Register) norms for commercial bio-resource trade.',
    transitRule:
      'Check both Forest Range transit permit requirements (e.g., Uttarakhand Rawanna / HP Land Routes permit) and Biodiversity Management Committee (BMC) intimation/Access & Benefit Sharing rules for commercial buyers.',
    nonUniformityNote:
      'Rare/endangered or Schedule-protected flora cannot be collected or transported even under general MFP rules.',
    riskLevel: 'high',
    sourceIds: ['src-uk-forest-van-panchayat', 'src-hp-forest', 'src-central-parivesh'],
  },
});

export const ORIGIN_TENURE_CATALOG = Object.freeze({
  cfr_gram_sabha: {
    id: 'cfr_gram_sabha',
    label: 'Recognized Community Forest Resource (CFR — FRA Form C / Rule 12A)',
    authorityRole: 'Gram Sabha & its Community Forest Resource Management Committee (CFRMC)',
    rightsSummary:
      'Under FRA Sections 3(1)(c) and 3(1)(i), the Gram Sabha holds ownership over MFP and management authority over its recognized CFR boundary, including issuing transit documentation for community-collected MFP.',
    caution:
      'Keep copies of the DLC-issued CFR title (Form C) and Gram Sabha management resolution available to prevent check-post disputes.',
  },
  ifr_patta_land: {
    id: 'ifr_patta_land',
    label: 'Individual Forest Right (IFR — FRA Form A) Holding',
    authorityRole: 'IFR Holder + Gram Sabha / Forest Range Verification',
    rightsSummary:
      'IFR recognizes cultivation and occupation rights; MFP gathered from traditional village forest continues under Section 3(1)(c), while standing timber on IFR land requires verifying state tree-transit rules before commercial removal.',
    caution:
      'IFR pattas are inalienable under FRA Section 4(4); clarify whether produce comes from planted homestead trees or forest compartment boundaries.',
  },
  pesa_scheduled_area: {
    id: 'pesa_scheduled_area',
    label: 'Fifth Schedule PESA Gram Sabha Area',
    authorityRole: 'PESA Gram Sabha / Gram Panchayat MFP Committee',
    rightsSummary:
      'PESA Section 4(m)(ii) vests ownership of Minor Forest Produce in the Gram Sabha. States with notified PESA Rules (such as Maharashtra and Madhya Pradesh) prescribe local resolution and sale protocols.',
    caution:
      'Confirm whether your block is notified under the Fifth Schedule and whether state rules carve out nationalized species.',
  },
  private_revenue_land: {
    id: 'private_revenue_land',
    label: 'Private / Patta / Revenue Agroforestry Land',
    authorityRole: 'Revenue Landholder + Forest Department (for NTPS / Regulated Species)',
    rightsSummary:
      'Non-forest bamboo (2017 Amendment) and state-exempted farm tree species can move via NTPS Self-NOC or exemption proof; regulated species require RFO/DFO inspection and Transit Permit.',
    caution:
      'Carry recent RoR / 7-12 / Patta / Khatiyan showing non-forest revenue classification so check-posts do not treat produce as forest origin.',
  },
  reserved_protected_forest: {
    id: 'reserved_protected_forest',
    label: 'Notified Reserved / Protected Forest (No CFR Title Yet)',
    authorityRole: 'Range Forest Officer (RFO) / Divisional Forest Officer (DFO)',
    rightsSummary:
      'Collection and transit are strictly governed by the Indian Forest Act / State Forest Act and local working-plan concessions unless and until FRA claims are recognized or formal Forest Dept permits are granted.',
    caution:
      'Inside National Parks, Wildlife Sanctuaries, or Tiger Reserves, Wildlife Protection Act 1972 prohibitions apply strictly.',
  },
  van_panchayat_jfm: {
    id: 'van_panchayat_jfm',
    label: 'Van Panchayat / Joint Forest Management / Van Dhan Cluster',
    authorityRole: 'Van Panchayat Sarpanch / JFM Committee / VDVK + Range Officer',
    rightsSummary:
      'Operates under state community-forest bylaws (e.g., Uttarakhand Van Panchayat Rules) or MoU-based JFM/Van Dhan benefit-sharing frameworks; transit passes generally require Range Officer or joint counter-signature.',
    caution:
      'Do not confuse JFM/Van Dhan MoUs with statutory FRA CFR titles; verify who holds transit-pass signing authority.',
  },
});

export const MOVEMENT_SCOPE_CATALOG = Object.freeze({
  collection_only: {
    id: 'collection_only',
    label: 'Seasonal Collection / Harvesting Permission Only (No Off-Site Transit Yet)',
    permitExpectation:
      'Verify harvesting season, sustainable-collection rules, and Gram Sabha or Range permission before gathering.',
  },
  headload_local_sale: {
    id: 'headload_local_sale',
    label: 'Head-Load / Bicycle / Handcart Local Disposal (Village / Weekly Haat)',
    permitExpectation:
      'Under FRA Rule 2(1)(d), non-motorized livelihood transport of MFP by head-load, bicycle, or handcart is protected from royalty/permit barriers in FRA areas; check state exemptions for nationalized produce.',
  },
  intra_district_vehicle: {
    id: 'intra_district_vehicle',
    label: 'Motorized Vehicle Transport Within Same District',
    permitExpectation:
      'Typically requires Gram Sabha CFR Transit Pass (for MFP from CFR) OR NTPS Transit Permit / Self-NOC / State Form-I (for timber/non-CFR produce) plus tally list.',
  },
  inter_district_state: {
    id: 'inter_district_state',
    label: 'Inter-District or Inter-State Transport Across Forest Check-Posts',
    permitExpectation:
      'Requires verifiable QR-coded NTPS Transit Permit / Self-NOC or state-recognized inter-state pass, route timeline, and invoice/waybill matching check-post verification.',
  },
});

export const DISTRICT_TIER_META = Object.freeze({
  fifth_schedule_pesa: {
    id: 'fifth_schedule_pesa',
    label: 'Fifth Schedule / PESA Rural Forest Block',
    routingImpact:
      'Prioritize Gram Sabha resolutions (PESA Sec. 4(m)(ii) & FRA Sec. 3(1)(c)) alongside Tribal Welfare / ITDA coordination.',
  },
  non_scheduled_fringe: {
    id: 'non_scheduled_fringe',
    label: 'Non-Scheduled Forest-Fringe District',
    routingImpact:
      'FRA CFR/IFR rights apply if recognized; otherwise State Forest Dept Range/DFO transit rules and Gram Panchayat MFP bylaws govern.',
  },
  eco_sensitive_buffer: {
    id: 'eco_sensitive_buffer',
    label: 'Protected Area / Tiger Reserve / Eco-Sensitive Zone Buffer',
    routingImpact:
      'Strict Wildlife Protection Act and ESZ notification rules apply; confirm directly with Wildlife Warden / DFO before any harvest or movement.',
  },
  revenue_agroforestry_belt: {
    id: 'revenue_agroforestry_belt',
    label: 'Revenue / Agroforestry & Farm-Timber Belt',
    routingImpact:
      'Verify non-forest land classification via Revenue RoR/Patta and route eligible private timber/bamboo through NTPS Self-NOC or TP.',
  },
});

export const DEPARTMENT_TRACK_META = Object.freeze({
  forest_department: {
    id: 'forest_department',
    label: 'State Forest Department (Beat -> Range -> SDO -> DFO)',
    officeRole: 'Range Forest Officer (RFO) / Divisional Forest Officer (DFO)',
    summary:
      'Primary track for timber, depot produce, non-CFR forest produce, NTPS verification, property hammer marks, and check-post clearance.',
  },
  gram_sabha_tribal: {
    id: 'gram_sabha_tribal',
    label: 'Gram Sabha CFR Committee / Tribal Welfare (FRC -> SDLC -> DLC)',
    officeRole: 'Gram Sabha CFRMC / Sub-Divisional Level Committee (SDLC)',
    summary:
      'Primary track for community-owned MFP under FRA Section 3(1)(c), Gram Sabha transit pass books, and resolving check-post interference with CFR rights.',
  },
  panchayat_pesa: {
    id: 'panchayat_pesa',
    label: 'PESA Gram Sabha / Gram Panchayat MFP Track',
    officeRole: 'PESA Gram Sabha / Block / Janpad Panchayat Office',
    summary:
      'Governs MFP collection auctions, minimum price enforcement, and local market movement under notified State PESA or Gram Panchayat MFP rules.',
  },
  coop_federation_bmc: {
    id: 'coop_federation_bmc',
    label: 'Van Dhan Kendra / State MFP Federation / BMC Track',
    officeRole: 'Van Dhan Vikas Kendra / MFP Federation / Biodiversity Management Committee',
    summary:
      'Supports collective MSP procurement, primary value addition, state-monopoly tendu procurement slips, and Biodiversity Act PBR/ABS compliance.',
  },
});

export const SERVICE_VARIATION_META = Object.freeze({
  ntps_online: {
    id: 'ntps_online',
    label: 'NTPS Digital Portal (Online TP / Self-NOC)',
    channelNote: 'Use https://ntps.nic.in/ for participating states; keep printed QR pass and origin proof in the vehicle.',
  },
  state_forest_portal: {
    id: 'state_forest_portal',
    label: 'State Forest Online Portal / Single Window',
    channelNote: 'Some states host parallel felling/NOC/transit steps on state portals before or alongside NTPS.',
  },
  gram_sabha_frc: {
    id: 'gram_sabha_frc',
    label: 'Gram Sabha / CFRMC Transit Register & Resolution',
    channelNote: 'Issued locally by the authorized Gram Sabha committee with serial counterfoil, date, produce weight, and destination.',
  },
  range_dfo_counter: {
    id: 'range_dfo_counter',
    label: 'In-Person Range Forest / DFO / Check-Post Counter',
    channelNote: 'Mandatory where online portals are unavailable, species require field inspection/hammer marking, or records conflict.',
  },
});

export const STATE_PROFILES = Object.freeze([
  {
    id: 'maharashtra',
    name: 'Maharashtra',
    ntpsStatus: 'Integrated with NTPS + State Forest Portal',
    primaryRulesName: 'Maharashtra Forest Rules, 2014 (Chapter VII) & Maharashtra PESA Rules, 2014',
    exemptedHighlight:
      'All bamboo grown on non-forest/private land exempted from Chapter VII TP (2017); recognized CFR & PESA Gram Sabhas issue transit passes for CFR MFP (including bamboo and tendu).',
    nationalizedWarning:
      'Tendu & Apta leaves outside recognized CFR/PESA Gram Sabhas follow state trade regulation rules.',
    authorityNote:
      'CFR Gram Sabha / PESA Committee for community MFP; Range Forest Officer / DCF + NTPS for private-land timber and non-CFR transit.',
    sourceIds: ['src-mh-forest-rules-2014', 'src-mh-tribal-cfr', 'src-central-ntps', 'src-central-fra-2006-s3c'],
  },
  {
    id: 'madhya_pradesh',
    name: 'Madhya Pradesh',
    ntpsStatus: 'NTPS Pioneer + MPOnline Forest Services',
    primaryRulesName: 'MP Transit (Forest Produce) Rules, 2000 & MP PESA Rules, 2022',
    exemptedHighlight:
      'Selected agroforestry species and non-forest bamboo supported via NTPS Self-NOC; PESA 2022 Rules authorize Fifth Schedule Gram Sabhas to manage/sell notified MFPs.',
    nationalizedWarning:
      'Tendu leaves and specified nationalized MFPs follow MP State MFP Federation rules unless resolved by PESA Gram Sabhas per state schedule.',
    authorityNote:
      'Range Officer / DFO via MPOnline/NTPS for timber; PESA Gram Sabha / Janpad Panchayat for PESA MFP.',
    sourceIds: ['src-mp-forest-transit', 'src-mp-tribal-pesa', 'src-central-ntps', 'src-central-pesa-1996'],
  },
  {
    id: 'odisha',
    name: 'Odisha',
    ntpsStatus: 'State TT Rules 1980 + Separate Online Portal (Verify Locally)',
    primaryRulesName: 'Odisha Timber & Other Forest Produce Transit Rules, 1980 & Odisha GP (MFP) Rules, 2002',
    exemptedHighlight:
      '68+ non-nationalized MFPs under Gram Panchayat administration & FRA CFR Gram Sabha rights; private-land exempted species check Form-III NOC.',
    nationalizedWarning:
      'Kendu (Tendu) leaves remain tightly state-regulated via Odisha Forest Development / Kendu Leaf Wing outside recognized CFR exceptions.',
    authorityNote:
      'Check offline RFO/DFO counter and ITDA/SDLC because online TT links are flagged unavailable/unverified in this guide.',
    sourceIds: ['src-od-tt-unavailable', 'src-od-stsc-fra', 'src-central-fra-2006-s3c', 'src-central-ntps'],
  },
  {
    id: 'chhattisgarh',
    name: 'Chhattisgarh',
    ntpsStatus: 'NTPS Integrated + CGMFPFED / State Rules',
    primaryRulesName: 'CG Transit (Forest Produce) Rules, 2001 & FRA Section 3(1)(c)',
    exemptedHighlight:
      '65+ MFPs covered under state MSP/Van Dhan networks; CFR Gram Sabhas exercise statutory MFP ownership.',
    nationalizedWarning:
      'Conflicting field practices reported between CGMFPFED nationalized tendu/sal procurement and Gram Sabha CFR independent transit passes.',
    authorityNote:
      'Confirm in writing with District Collector / SDLC / DFO before moving commercial tendu or timber across check-posts.',
    sourceIds: ['src-cg-forest-conflicting', 'src-central-trifed-mfp', 'src-central-fra-2006-s3c', 'src-central-ntps'],
  },
  {
    id: 'jharkhand',
    name: 'Jharkhand',
    ntpsStatus: 'NTPS Integrated via Jharkhand Forest Portal',
    primaryRulesName: 'Jharkhand Forest Produce Transit Rules & FRA 2006',
    exemptedHighlight:
      'Non-forest agroforestry bamboo follows 2017 central amendment; lac, mahua, tamarind, and sal-leaf livelihood collection falls under MFP frameworks.',
    nationalizedWarning:
      'Conflicting enforcement reported on check-post transit passes for Kendu leaf and forest-fringe MFP between Range staff and Gram Sabhas.',
    authorityNote:
      'Verify with Range Office + District Tribal Welfare / SDLC for CFR transit books and JHAMCOFED rules.',
    sourceIds: ['src-jh-forest-portal', 'src-central-fra-2006-s3c', 'src-central-ntps', 'src-central-trifed-mfp'],
  },
  {
    id: 'karnataka',
    name: 'Karnataka',
    ntpsStatus: 'Aranya State Portal + NTPS Alignment',
    primaryRulesName: 'Karnataka Forest Rules, 1969 (Rules 144–165) & Tree Preservation Act',
    exemptedHighlight:
      'Specified farm-grown species receive simplified patta exemptions, while Malnad/Western Ghats and reserved species remain strictly controlled.',
    nationalizedWarning:
      'Sandalwood, rosewood, and notified valuable timbers carry severe statutory restrictions even on private lands.',
    authorityNote:
      'Apply through Deputy Conservator of Forests (DCF) / RFO on Aranya or NTPS with RTC/Pahani and tree-felling clearance.',
    sourceIds: ['src-ka-aranya', 'src-central-ntps', 'src-central-ifa-1927-s41'],
  },
  {
    id: 'kerala',
    name: 'Kerala',
    ntpsStatus: 'State Transit Rules + NTPS (Verify Homestead Exemptions)',
    primaryRulesName: 'Kerala Forest Produce Transit Rules, 1975 & Promotion of Tree Growth in Non-Forest Areas Act',
    exemptedHighlight:
      'Homestead non-forest trees on specified exempted schedules may move without TP, while Scheduled Tribes cooperatives (Vanasree) organize MFP.',
    nationalizedWarning:
      'State schedule data here is flagged STALE (>180 days); rosewood, sandalwood, teak, and notified hill areas are never exempt.',
    authorityNote:
      'Confirm updated homestead exemption notifications at local Forest Range Office before transport.',
    sourceIds: ['src-kl-forest-stale', 'src-central-ntps', 'src-central-fra-2006-s3c'],
  },
  {
    id: 'gujarat',
    name: 'Gujarat',
    ntpsStatus: 'NTPS Integrated + Gujarat Forest Portal',
    primaryRulesName: 'Gujarat Forest Produce Transit Rules & PESA Rules',
    exemptedHighlight:
      'Adopts NTPS for intra/inter-state passes and self-NOC for exempted farm species; PESA Gram Sabhas govern local MFP in Scheduled Areas.',
    nationalizedWarning:
      'Verify timber species schedule and check-post requirements before crossing district/state borders.',
    authorityNote:
      'Range Forest Officer / DCF via NTPS or forests.gujarat.gov.in; PESA Gram Sabha for Scheduled Area MFP.',
    sourceIds: ['src-gj-forests', 'src-central-ntps', 'src-central-pesa-1996'],
  },
  {
    id: 'uttarakhand',
    name: 'Uttarakhand',
    ntpsStatus: 'State Online Dashboard + NTPS Integration',
    primaryRulesName: 'Uttarakhand Transit of Timber and other Forest Produce Rules, 2012',
    exemptedHighlight:
      'Schedule B/C digital passes via Range Officer -> SDO -> DFO; Van Panchayat community forests and medicinal plants follow distinct permit schedules.',
    nationalizedWarning:
      'High-altitude medicinal plants (jadi-booti) and resin/timber face strict seasonal permits and royalty rules.',
    authorityNote:
      'Van Panchayat Sarpanch + Range Officer / DFO (forest.uk.gov.in).',
    sourceIds: ['src-uk-forest-van-panchayat', 'src-central-ntps', 'src-central-ifa-1927-s41'],
  },
  {
    id: 'himachal_pradesh',
    name: 'Himachal Pradesh',
    ntpsStatus: 'State Land-Route Rules + NTPS (Verify Latest Amendment)',
    primaryRulesName: 'HP Forest Produce Transit (Land Routes) Rules',
    exemptedHighlight:
      'Annexure-A land route pass required for notified produce; selected farm trees follow state exemption notifications.',
    nationalizedWarning:
      'Recent rule amendment verification date is incomplete/missing here; verify medicinal-plant export royalties and hammer marks directly with DFO.',
    authorityNote:
      'Divisional Forest Officer (DFO) / Range Office (hpforest.gov.in).',
    sourceIds: ['src-hp-forest', 'src-central-ntps', 'src-central-ifa-1927-s41'],
  },
  {
    id: 'tamil_nadu',
    name: 'Tamil Nadu',
    ntpsStatus: 'State Form I/II Transit Rules + NTPS',
    primaryRulesName: 'Tamil Nadu Timber Transit Rules, 1968 & Preservation of Private Forests Act',
    exemptedHighlight:
      'Selected farm-grown trees in non-hill revenue areas carry state exemptions; hill areas require District Committee NOCs.',
    nationalizedWarning:
      'Hill districts (Nilgiris, Kodaikanal, etc.) and notified private forests enforce strict felling & removal restrictions.',
    authorityNote:
      'District Forest Officer / Hill Area Committee + forests.tn.gov.in.',
    sourceIds: ['src-tn-forests', 'src-central-ntps', 'src-central-ifa-1927-s41'],
  },
  {
    id: 'telangana',
    name: 'Telangana',
    ntpsStatus: 'NTPS Integrated + GCC MFP Procurement',
    primaryRulesName: 'Telangana Forest Produce Transit Rules & FRA 2006',
    exemptedHighlight:
      'Uses NTPS for digital transit passes; Girijan Cooperative Corporation (GCC) procures notified MFPs in Tribal/ITDA areas.',
    nationalizedWarning:
      'Confirm beedi/tendu leaf and timber species classifications directly with local Range Office or ITDA.',
    authorityNote:
      'Range Forest Officer / DFO (forests.telangana.gov.in / NTPS) and GCC / Gram Sabha.',
    sourceIds: ['src-ts-forests', 'src-central-ntps', 'src-central-fra-2006-s3c'],
  },
  {
    id: 'other_state_ut',
    name: 'Other State / Union Territory (Generic Fallback)',
    ntpsStatus: 'Verify State Adoption on NTPS (ntps.nic.in)',
    primaryRulesName: 'Indian Forest Act, 1927 (Sec. 41) + State Forest Transit Rules + FRA 2006 / PESA 1996',
    exemptedHighlight:
      'Non-forest bamboo (2017 Amendment) and FRA Section 3(1)(c) MFP protections apply nationwide where FRA/IFA apply; state-specific species exemption lists vary.',
    nationalizedWarning:
      'Never assume exemption without checking your State Forest Department Gazette notification, DFO counter, or Gram Sabha CFR records.',
    authorityNote:
      'Verify between State Forest Range/DFO, NTPS portal, and Gram Sabha / SDLC (for FRA communities).',
    sourceIds: [
      'src-central-ntps',
      'src-central-ifa-1927-s41',
      'src-central-ifa-bamboo-2017',
      'src-central-fra-2006-s3c',
      'src-central-pesa-1996',
    ],
  },
]);

export const DOCUMENT_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'doc_origin_cfr_title',
    title: 'Recognized CFR Title (Form C) / Gram Sabha Management Resolution',
    detail:
      'Copy of DLC-approved Community Forest Resource title or PESA Gram Sabha resolution authorizing sustainable MFP collection and transit.',
    sourceId: 'src-central-fra-2006-s3c',
    appliesToTenures: ['cfr_gram_sabha', 'pesa_scheduled_area'],
    appliesToProduces: ['mfp_non_nationalized', 'mfp_nationalized_tendu', 'bamboo_forest_cfr', 'medicinal_biodiversity'],
    appliesToMovements: ['collection_only', 'headload_local_sale', 'intra_district_vehicle', 'inter_district_state'],
  },
  {
    id: 'doc_gram_sabha_transit_book',
    title: 'Gram Sabha / CFRMC Transit Pass Counterfoil / Resolution Slip',
    detail:
      'Serially numbered transit slip issued by the Gram Sabha-constituted committee stating produce name, approximate quantity, origin village, date, and destination (Rule 2(1)(d)).',
    sourceId: 'src-central-fra-2006-s3c',
    appliesToTenures: ['cfr_gram_sabha', 'pesa_scheduled_area', 'ifr_patta_land'],
    appliesToProduces: ['mfp_non_nationalized', 'mfp_nationalized_tendu', 'bamboo_forest_cfr'],
    appliesToMovements: ['headload_local_sale', 'intra_district_vehicle', 'inter_district_state'],
  },
  {
    id: 'doc_private_ror_patta',
    title: 'Land Ownership Extract (RoR / 7-12 / RTC / Khatauni / Patta)',
    detail:
      'Recent revenue record establishing non-forest/private ownership of the parcel where farm timber or non-forest bamboo was harvested.',
    sourceId: 'src-central-ifa-bamboo-2017',
    appliesToTenures: ['private_revenue_land', 'ifr_patta_land'],
    appliesToProduces: ['bamboo_private', 'timber_agroforestry', 'medicinal_biodiversity'],
    appliesToMovements: ['collection_only', 'headload_local_sale', 'intra_district_vehicle', 'inter_district_state'],
  },
  {
    id: 'doc_ntps_tp_or_noc',
    title: 'NTPS Transit Permit (TP) or Self-Generated NOC / State Form-I',
    detail:
      'QR-coded NTPS Transit Permit (regulated species) or Self-Generated NOC (state-exempted farm produce/private bamboo), or state-issued Form-I/Rawanna.',
    sourceId: 'src-central-ntps',
    appliesToTenures: ['private_revenue_land', 'reserved_protected_forest', 'van_panchayat_jfm', 'ifr_patta_land'],
    appliesToProduces: ['bamboo_private', 'bamboo_forest_cfr', 'timber_agroforestry', 'timber_forest_salvage', 'medicinal_biodiversity'],
    appliesToMovements: ['intra_district_vehicle', 'inter_district_state'],
  },
  {
    id: 'doc_felling_harvest_noc',
    title: 'Tree Felling / Harvest Permission or State Species Exemption Proof',
    detail:
      'Written RFO/DFO/Hill-Committee felling permission (for regulated trees) or state notification citation confirming species exemption.',
    sourceId: 'src-central-ifa-1927-s41',
    appliesToTenures: ['private_revenue_land', 'reserved_protected_forest', 'van_panchayat_jfm', 'ifr_patta_land'],
    appliesToProduces: ['timber_agroforestry', 'timber_forest_salvage', 'medicinal_biodiversity'],
    appliesToMovements: ['collection_only', 'intra_district_vehicle', 'inter_district_state'],
  },
  {
    id: 'doc_species_tally_hammer',
    title: 'Species, Quantity / Log Measurement Tally & Hammer-Mark Verification',
    detail:
      'Itemized species name, bundle/culm/log count, approximate weight or cubic volume, and official property/pass hammer-mark certificate for timber.',
    sourceId: 'src-central-ifa-1927-s41',
    appliesToTenures: ['cfr_gram_sabha', 'private_revenue_land', 'reserved_protected_forest', 'van_panchayat_jfm', 'ifr_patta_land', 'pesa_scheduled_area'],
    appliesToProduces: ['bamboo_private', 'bamboo_forest_cfr', 'timber_agroforestry', 'timber_forest_salvage', 'medicinal_biodiversity', 'mfp_nationalized_tendu'],
    appliesToMovements: ['intra_district_vehicle', 'inter_district_state'],
  },
  {
    id: 'doc_vehicle_route_waybill',
    title: 'Vehicle / Transporter Particulars, Route & Destination Waybill',
    detail:
      'Carrier details, authorized route, transit validity dates, and check-post names for motorized movement (keep personal IDs masked in local notes).',
    sourceId: 'src-central-ntps',
    appliesToTenures: ['cfr_gram_sabha', 'private_revenue_land', 'reserved_protected_forest', 'van_panchayat_jfm', 'ifr_patta_land', 'pesa_scheduled_area'],
    appliesToProduces: ['mfp_non_nationalized', 'mfp_nationalized_tendu', 'bamboo_private', 'bamboo_forest_cfr', 'timber_agroforestry', 'timber_forest_salvage', 'medicinal_biodiversity'],
    appliesToMovements: ['intra_district_vehicle', 'inter_district_state'],
  },
  {
    id: 'doc_buyer_vdvk_procurement',
    title: 'Van Dhan / State MFP Federation / Licensed Buyer Procurement Receipt',
    detail:
      'Procurement slip, MSP receipt, or State Federation purchase coupon (essential for nationalized MFPs like Tendu/Kendu leaves or Van Dhan collective lots).',
    sourceId: 'src-central-trifed-mfp',
    appliesToTenures: ['cfr_gram_sabha', 'pesa_scheduled_area', 'van_panchayat_jfm', 'reserved_protected_forest'],
    appliesToProduces: ['mfp_non_nationalized', 'mfp_nationalized_tendu', 'medicinal_biodiversity'],
    appliesToMovements: ['headload_local_sale', 'intra_district_vehicle', 'inter_district_state'],
  },
  {
    id: 'doc_protected_area_esz_check',
    title: 'Protected Area / Eco-Sensitive Zone & BMC Biodiversity Check',
    detail:
      'Confirmation that harvest site is outside Wildlife Sanctuary/National Park prohibitions and whether Biodiversity Management Committee (BMC) intimation applies.',
    sourceId: 'src-central-parivesh',
    appliesToTenures: ['cfr_gram_sabha', 'pesa_scheduled_area', 'reserved_protected_forest', 'van_panchayat_jfm', 'private_revenue_land'],
    appliesToProduces: ['medicinal_biodiversity', 'timber_forest_salvage', 'mfp_nationalized_tendu'],
    appliesToMovements: ['collection_only', 'headload_local_sale', 'intra_district_vehicle', 'inter_district_state'],
  },
]);

export const PROCESS_STEPS = Object.freeze([
  {
    step: 1,
    title: 'Verify Land Origin, Protected-Area Status & Produce Classification',
    plainLanguage:
      'Confirm whether the produce grows inside a recognized CFR/PESA village forest, a private revenue holding, or a notified Reserved/Protected Forest, and check if the species is exempted, regulated, or state-nationalized.',
    sourceId: 'src-central-ifa-1927-s41',
  },
  {
    step: 2,
    title: 'Obtain Collection / Harvesting Permission or Gram Sabha Resolution',
    plainLanguage:
      'For CFR/PESA MFP, record the Gram Sabha / CFRMC sustainable collection resolution. For private regulated timber or forest-coupe produce, obtain the prior tree-felling or seasonal harvest clearance before cutting.',
    sourceId: 'src-central-fra-2006-s3c',
  },
  {
    step: 3,
    title: 'Prepare Origin Proof, Species Tally & Inspection (If Applicable)',
    plainLanguage:
      'Assemble land RoR/Patta or CFR Form-C copy, species-wise quantity tally, and (for regulated timber) Range Officer site verification and hammer marking.',
    sourceId: 'src-central-ntps',
  },
  {
    step: 4,
    title: 'Obtain the Correct Transit Authorization (Do Not Mix Authorities)',
    plainLanguage:
      'Head-load livelihood transport of FRA MFP needs no forest permit under Rule 2(1)(d); motorized CFR MFP uses Gram Sabha transit books (or state coordinated pass); agroforestry/regulated timber uses NTPS Self-NOC or official TP.',
    sourceId: 'src-central-ntps',
  },
  {
    step: 5,
    title: 'Carry Dated Documentation Across Check-Posts & Keep Delivery Receipt',
    plainLanguage:
      'Keep valid pass/NOC/Gram Sabha counterfoil, tally list, and procurement slip with the load during validity hours; if stopped wrongfully, request a written seizure/inspection memo and escalate.',
    sourceId: 'src-central-nalsa-cpgrams',
  },
]);

export const ESCALATION_LADDER = Object.freeze([
  {
    tier: 1,
    office: 'Gram Sabha CFR Management Committee / Beat Guard & Range Forest Officer (RFO)',
    whenToUse:
      'First verification point for counterfoil transit slips, species exemption doubts, or check-post document clarification.',
    sourceId: 'src-central-fra-2006-s3c',
  },
  {
    tier: 2,
    office: 'Divisional Forest Officer (DFO) / Sub-Divisional Level Committee (SDLC) / ITDA',
    whenToUse:
      'If a Range check-post refuses to honor a valid Gram Sabha CFR transit pass, delays NTPS/State TP inspection without written reasons, or raises a species classification dispute.',
    sourceId: 'src-central-ntps',
  },
  {
    tier: 3,
    office: 'District Level Committee (DLC) / District Collector / Conservator of Forests',
    whenToUse:
      'Inter-departmental conflict between Revenue, Forest, and Panchayat/Tribal authorities over CFR boundary, PESA MFP ownership, or wrongful produce seizure.',
    sourceId: 'src-central-pesa-1996',
  },
  {
    tier: 4,
    office: 'State Nodal Tribal/Forest Dept, CPGRAMS, RTI & District Legal Services Authority (DLSA)',
    whenToUse:
      'Unresolved detention/seizure, systemic obstruction of community MFP transit rights, or need for official record inspection and free tribal legal aid.',
    sourceId: 'src-central-nalsa-cpgrams',
  },
]);

export const SAMPLE_SCENARIOS = Object.freeze([
  {
    id: 'sample-cfr-bamboo-mh',
    isSample: true,
    shortLabel: 'Sample Scenario A: CFR Bamboo Collective Lot (Fictional Village Cluster)',
    stateId: 'maharashtra',
    districtTier: 'fifth_schedule_pesa',
    districtHint: 'Sample Scheduled Block North',
    produceCategory: 'bamboo_forest_cfr',
    originTenure: 'cfr_gram_sabha',
    movementScope: 'intra_district_vehicle',
    departmentTrack: 'gram_sabha_tribal',
    serviceVariation: 'gram_sabha_frc',
    maskedReference: '[MASKED_REF:***4A]',
    plannedDate: '2026-12-28',
    quantityLabel: '1200 culms_poles',
    notes:
      'Illustrative fictional demo only: Gram Sabha CFRMC resolution verified against Form-C boundary; counterfoil transit slip prepared for collective depot movement.',
    createdAt: '2026-12-28',
  },
  {
    id: 'sample-private-bamboo-mp',
    isSample: true,
    shortLabel: 'Sample Scenario B: Farm-Grown Non-Forest Bamboo via NTPS Self-NOC',
    stateId: 'madhya_pradesh',
    districtTier: 'revenue_agroforestry_belt',
    districtHint: 'Sample Revenue Tehsil East',
    produceCategory: 'bamboo_private',
    originTenure: 'private_revenue_land',
    movementScope: 'inter_district_state',
    departmentTrack: 'forest_department',
    serviceVariation: 'ntps_online',
    maskedReference: '[MASKED_REF:***8N]',
    plannedDate: '2026-12-29',
    quantityLabel: '45 quintal',
    notes:
      'Illustrative fictional demo only: Non-forest patta bamboo exempted under 2017 IFA amendment; farmer prepares RoR extract and NTPS Self-NOC before inter-district transport.',
    createdAt: '2026-12-29',
  },
  {
    id: 'sample-kendu-odisha-fallback',
    isSample: true,
    shortLabel: 'Sample Scenario C: Kendu/Tendu Leaf Rule Check (Offline Counter Fallback)',
    stateId: 'odisha',
    districtTier: 'fifth_schedule_pesa',
    districtHint: 'Sample Forest Division West',
    produceCategory: 'mfp_nationalized_tendu',
    originTenure: 'cfr_gram_sabha',
    movementScope: 'headload_local_sale',
    departmentTrack: 'coop_federation_bmc',
    serviceVariation: 'range_dfo_counter',
    maskedReference: '[MASKED_REF:***1K]',
    plannedDate: '2026-12-27',
    quantityLabel: '8 headload_bundles',
    notes:
      'Illustrative fictional demo only: Because state portal is marked unavailable and nationalized Kendu leaf rules differ from non-nationalized MFP, confirm locally with SDLC & Range Office.',
    createdAt: '2026-12-27',
  },
  {
    id: 'sample-medicinal-uk',
    isSample: true,
    shortLabel: 'Sample Scenario D: Van Panchayat Medicinal Herb Seasonal Permit Check',
    stateId: 'uttarakhand',
    districtTier: 'eco_sensitive_buffer',
    districtHint: 'Sample Hill Range South',
    produceCategory: 'medicinal_biodiversity',
    originTenure: 'van_panchayat_jfm',
    movementScope: 'intra_district_vehicle',
    departmentTrack: 'forest_department',
    serviceVariation: 'state_forest_portal',
    maskedReference: '[MASKED_REF:***5U]',
    plannedDate: '2026-12-26',
    quantityLabel: '120 kg',
    notes:
      'Illustrative fictional demo only: Verify Van Panchayat resolution, non-prohibited species status, Range inspection, and BMC register entry prior to transit.',
    createdAt: '2026-12-26',
  },
]);
