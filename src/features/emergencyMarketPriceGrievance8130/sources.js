/**
 * @file sources.js
 * @description Official source-attributed directory catalog for Issue #8130:
 * Emergency public market closure, essential goods access and price grievance navigator.
 *
 * PROVENANCE & HONESTY POLICY:
 * - Every non-null `sourceUrl` is verified HTTPS on ALLOWED_OFFICIAL_HOSTS (privacy.js).
 * - `lastCheckedAt` reflects the session review timestamp (`2026-12-30T16:55:00+05:30`).
 * - `publishedAt` is `null` whenever an individual circular/PDF publication date is not pinned.
 * - Live local market closure orders and live shop-level stock counts are NOT centrally
 *   indexed; this catalog NEVER fabricates closure alerts, stock availability, or accusations.
 */

import {
  AUTHORITY_LEVELS,
  RECORD_CATEGORIES,
  SOURCE_CLASSES,
  VERIFICATION_STATUSES,
} from './schema.js';

const CHECKED_AT = '2026-12-30T16:55:00+05:30';

function makeOfficialRecord(entry) {
  return Object.freeze({
    sourceClass: SOURCE_CLASSES.OFFICIAL_VERIFIED,
    isPublicView: true,
    isUserSubmitted: false,
    publishedToDirectory: true,
    publishedAt: null,
    effectiveWindow: null,
    lastCheckedAt: CHECKED_AT,
    helplines: Object.freeze([]),
    stockDisclaimer: '',
    conflictOrGapNote: '',
    ...entry,
  });
}

export const OFFICIAL_DIRECTORY_RECORDS = Object.freeze([
  // ===========================================================================
  // 1. Official Market Closure Notices & Emergency Alert Channels
  // ===========================================================================
  makeOfficialRecord({
    id: 'nat-sachet-disaster-alerts',
    category: RECORD_CATEGORIES.MARKET_CLOSURE_NOTICE,
    title: 'SACHET — National Disaster Alert Portal (Official CAP Alerts)',
    issuingAuthority: 'National Disaster Management Authority (NDMA), Government of India',
    authorityLevel: AUTHORITY_LEVELS.CENTRAL,
    jurisdiction: 'ALL',
    sourceLabel: 'NDMA SACHET Portal',
    sourceUrl: 'https://sachet.ndma.gov.in/',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'Geo-targeted official early warnings for floods, cyclones, heavy rain, heatwaves, and severe disruptions that may trigger district market closures or supply interruptions.',
    stockDisclaimer:
      'Alert portal only. It does not publish live shop-level open status or essential-goods stock counts.',
  }),
  makeOfficialRecord({
    id: 'nat-doca-main-notices',
    category: RECORD_CATEGORIES.MARKET_CLOSURE_NOTICE,
    title: 'Department of Consumer Affairs — Policy Orders & Essential Commodity Advisories',
    issuingAuthority: 'Department of Consumer Affairs, Ministry of Consumer Affairs, Food & Public Distribution',
    authorityLevel: AUTHORITY_LEVELS.CENTRAL,
    jurisdiction: 'ALL',
    sourceLabel: 'consumeraffairs.gov.in',
    sourceUrl: 'https://consumeraffairs.gov.in/',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'Central advisories, stock-limit orders, market-intervention updates, and statutory notifications issued by the Department of Consumer Affairs.',
    stockDisclaimer:
      'Central advisory portal; confirm ward-level closure orders and outlet timings with your District Collector or Municipal Corporation.',
  }),
  makeOfficialRecord({
    id: 'dist-local-closure-orders-gap',
    category: RECORD_CATEGORIES.MARKET_CLOSURE_NOTICE,
    title: 'District Collector / Municipal Corporation — Local Market Closure Orders (Not Centrally Indexed)',
    issuingAuthority: 'Concerned District Collector / District Magistrate / Municipal Market Officer',
    authorityLevel: AUTHORITY_LEVELS.DISTRICT,
    jurisdiction: 'ALL',
    sourceLabel: 'No unified national HTTPS feed verified',
    sourceUrl: null,
    verificationStatus: VERIFICATION_STATUSES.UNAVAILABLE,
    summary:
      'Temporary emergency market closures, curfew timings, weekly haat suspensions, and relocation notices are issued locally by District Collectors, Police, APMC committees, or Municipal Corporations.',
    conflictOrGapNote:
      'Civic Help Setu does not mirror live hyperlocal closure orders. Verify signed notices directly from your district administration or municipal portal before travelling.',
    stockDisclaimer:
      'Never rely on unverified forwarded messages to assume a market is open, closed, or stocked.',
  }),

  // ===========================================================================
  // 2. Authorized Essential-Goods Distribution Networks
  // ===========================================================================
  makeOfficialRecord({
    id: 'nat-nfsa-pds-network',
    category: RECORD_CATEGORIES.AUTHORIZED_DISTRIBUTION,
    title: 'NFSA / Targeted Public Distribution System (Fair Price Shops)',
    issuingAuthority: 'Department of Food & Public Distribution, Government of India',
    authorityLevel: AUTHORITY_LEVELS.CENTRAL,
    jurisdiction: 'ALL',
    sourceLabel: 'NFSA National Portal',
    sourceUrl: 'https://nfsa.gov.in/',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'Official national portal for Fair Price Shops (FPS), ration card transparency, foodgrain allocations, and State/UT PDS portal links under the National Food Security Act, 2013.',
    stockDisclaimer:
      'Directory framework only — does not promise or verify live ration stock, e-PoS uptime, or shop opening hours.',
  }),
  makeOfficialRecord({
    id: 'nat-impds-onorc',
    category: RECORD_CATEGORIES.AUTHORIZED_DISTRIBUTION,
    title: 'One Nation One Ration Card (IM-PDS) Inter-State Portability Portal',
    issuingAuthority: 'Department of Food & Public Distribution (NIC)',
    authorityLevel: AUTHORITY_LEVELS.CENTRAL,
    jurisdiction: 'ALL',
    sourceLabel: 'impds.nic.in',
    sourceUrl: 'https://impds.nic.in/',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'Official reference for migrant and displaced NFSA households seeking entitled foodgrains from any e-PoS-enabled Fair Price Shop across participating States/UTs.',
    stockDisclaimer:
      'Portability eligibility does not guarantee stock at a specific shop. Confirm allocation and biometric status with the local PDS desk.',
  }),
  makeOfficialRecord({
    id: 'nat-dfpd-policy',
    category: RECORD_CATEGORIES.AUTHORIZED_DISTRIBUTION,
    title: 'Department of Food & Public Distribution — Foodgrain Buffer & Distribution Policy',
    issuingAuthority: 'Department of Food & Public Distribution, Government of India',
    authorityLevel: AUTHORITY_LEVELS.CENTRAL,
    jurisdiction: 'ALL',
    sourceLabel: 'dfpd.gov.in',
    sourceUrl: 'https://dfpd.gov.in/',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'National policy portal covering rice, wheat, sugar distribution, FCI buffer frameworks, and official public distribution FAQs.',
    stockDisclaimer:
      'Policy portal only — not a live retail inventory or delivery guarantee.',
  }),
  makeOfficialRecord({
    id: 'coop-nccf-network',
    category: RECORD_CATEGORIES.AUTHORIZED_DISTRIBUTION,
    title: 'NCCF — National Cooperative Consumers’ Federation of India',
    issuingAuthority: 'NCCF (Apex Consumer Cooperative under MoCA,F&PD ecosystem)',
    authorityLevel: AUTHORITY_LEVELS.COOPERATIVE_NODAL,
    jurisdiction: 'ALL',
    sourceLabel: 'nccfindia.com',
    sourceUrl: 'https://www.nccfindia.com/',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'Authorized central cooperative involved in market-intervention retail distribution of subsidized pulses, onions, tomatoes, and other essential commodities during disruptions.',
    stockDisclaimer:
      'Mobile van routes and retail stock vary by day and district. Live availability is not promised here.',
  }),
  makeOfficialRecord({
    id: 'coop-nafed-network',
    category: RECORD_CATEGORIES.AUTHORIZED_DISTRIBUTION,
    title: 'NAFED — National Agricultural Cooperative Marketing Federation of India',
    issuingAuthority: 'NAFED (Central Nodal Procurement & Buffer Agency)',
    authorityLevel: AUTHORITY_LEVELS.COOPERATIVE_NODAL,
    jurisdiction: 'ALL',
    sourceLabel: 'nafed-india.com',
    sourceUrl: 'https://www.nafed-india.com/',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'Central nodal agency maintaining buffer stocks for essential pulses and oilseeds and coordinating stabilized supply during price spikes.',
    stockDisclaimer:
      'Buffer-stock information does not guarantee walk-in availability at a local outlet.',
  }),
  makeOfficialRecord({
    id: 'coop-kendriya-bhandar',
    category: RECORD_CATEGORIES.AUTHORIZED_DISTRIBUTION,
    title: 'Kendriya Bhandar — Consumer Cooperative Retail Network',
    issuingAuthority: 'Kendriya Bhandar (Central Government Employees Consumer Cooperative Society)',
    authorityLevel: AUTHORITY_LEVELS.COOPERATIVE_NODAL,
    jurisdiction: 'ALL',
    sourceLabel: 'kendriyabhandar.org',
    sourceUrl: 'https://kendriyabhandar.org/',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'Consumer cooperative network authorized alongside NAFED and NCCF for retail distribution of staple groceries and controlled-rate essential packs.',
    stockDisclaimer:
      'Outlet hours, purchase limits, and stock depend on the individual store; confirm directly before travelling.',
  }),
  makeOfficialRecord({
    id: 'nat-enam-apmc-yards',
    category: RECORD_CATEGORIES.AUTHORIZED_DISTRIBUTION,
    title: 'e-NAM — National Agriculture Market (Networked APMC Mandis)',
    issuingAuthority: 'Ministry of Agriculture & Farmers Welfare, Government of India',
    authorityLevel: AUTHORITY_LEVELS.CENTRAL,
    jurisdiction: 'ALL',
    sourceLabel: 'enam.gov.in',
    sourceUrl: 'https://www.enam.gov.in/',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'Pan-India electronic trading portal connecting participating APMC wholesale mandis; useful for verifying official mandi listings rather than retail shop stock.',
    stockDisclaimer:
      'Wholesale mandi platform only; does not confirm retail household stock availability.',
  }),

  // ===========================================================================
  // 3. Official Price Monitoring Benchmarks & Statutory Frameworks
  // ===========================================================================
  makeOfficialRecord({
    id: 'nat-doca-price-monitoring',
    category: RECORD_CATEGORIES.OFFICIAL_PRICE_BENCHMARK,
    title: 'Price Monitoring Division (PMD) — Daily Retail & Wholesale Essential Prices',
    issuingAuthority: 'Price Monitoring Division, Department of Consumer Affairs',
    authorityLevel: AUTHORITY_LEVELS.CENTRAL,
    jurisdiction: 'ALL',
    sourceLabel: 'fcainfoweb.nic.in',
    sourceUrl: 'https://fcainfoweb.nic.in/',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'Official daily retail and wholesale average prices reported across designated centres for staple cereals, pulses, edible oils, vegetables, milk, sugar, and tea/salt.',
    stockDisclaimer:
      'Indicative centre averages only — not a statutory fixed retail price cap (except where notified) and not a guarantee of local shop pricing or stock.',
  }),
  makeOfficialRecord({
    id: 'nat-agmarknet-mandi-prices',
    category: RECORD_CATEGORIES.OFFICIAL_PRICE_BENCHMARK,
    title: 'AGMARKNET — Official Wholesale Mandi Arrivals & Prices',
    issuingAuthority: 'Directorate of Marketing & Inspection (DMI), Ministry of Agriculture & Farmers Welfare',
    authorityLevel: AUTHORITY_LEVELS.CENTRAL,
    jurisdiction: 'ALL',
    sourceLabel: 'agmarknet.gov.in',
    sourceUrl: 'https://agmarknet.gov.in/',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'Official agricultural wholesale market arrivals and modal prices across reporting APMC mandis; helps distinguish wholesale mandi trends from retail claims.',
    stockDisclaimer:
      'Wholesale reference data lags real-time retail transactions and does not promise local availability.',
  }),
  makeOfficialRecord({
    id: 'nat-nppa-medicine-ceilings',
    category: RECORD_CATEGORIES.OFFICIAL_PRICE_BENCHMARK,
    title: 'NPPA Pharma Jan Samadhan — Medicine Price Ceiling (DPCO) Portal',
    issuingAuthority: 'National Pharmaceutical Pricing Authority (NPPA), Department of Pharmaceuticals',
    authorityLevel: AUTHORITY_LEVELS.CENTRAL,
    jurisdiction: 'ALL',
    sourceLabel: 'nppaipdms.gov.in',
    sourceUrl: 'https://nppaipdms.gov.in/',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'Dedicated regulator for scheduled medicine price ceilings under DPCO 2013 and medicine overcharge/shortage grievances — distinct from general grocery or Legal Metrology channels.',
    helplines: Object.freeze([{ label: 'NPPA Helpline', number: '1800-111-255' }]),
    stockDisclaimer:
      'Does not display live pharmacy stock availability.',
  }),
  makeOfficialRecord({
    id: 'nat-essential-commodities-act',
    category: RECORD_CATEGORIES.STATUTORY_FRAMEWORK,
    title: 'Essential Commodities Act, 1955 & Legal Metrology Act, 2009 (India Code)',
    issuingAuthority: 'Legislative Department / India Code, Government of India',
    authorityLevel: AUTHORITY_LEVELS.CENTRAL,
    jurisdiction: 'ALL',
    sourceLabel: 'indiacode.nic.in',
    sourceUrl: 'https://www.indiacode.nic.in/',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'Primary statutory repository for the Essential Commodities Act, 1955 (supply, stock limits, fair price controls) and the Legal Metrology Act, 2009 (weights, measures, MRP & packaged-goods rules).',
    conflictOrGapNote:
      'Check state-specific enforcement amendments and active stock-limit orders before asserting that a specific commodity is under control.',
  }),

  // ===========================================================================
  // 4. Consumer Helplines & Grievance Redressal Channels
  // ===========================================================================
  makeOfficialRecord({
    id: 'nat-nch-consumer-helpline',
    category: RECORD_CATEGORIES.CONSUMER_HELPLINE,
    title: 'National Consumer Helpline (NCH / INGRAM) — Pre-Litigation Grievance Desk',
    issuingAuthority: 'Department of Consumer Affairs, Government of India',
    authorityLevel: AUTHORITY_LEVELS.CENTRAL,
    jurisdiction: 'ALL',
    sourceLabel: 'consumerhelpline.gov.in',
    sourceUrl: 'https://consumerhelpline.gov.in/',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'Primary official helpline for price overcharging above MRP, unfair trade practices, defective essential goods, and pre-litigation dispute registration. Operating hours: 8:00 AM – 8:00 PM IST (all days except national holidays).',
    helplines: Object.freeze([
      { label: 'Short Code (Toll-Free)', number: '1915' },
      { label: 'Toll-Free Helpline', number: '1800-11-4000' },
      { label: 'WhatsApp / SMS Support', number: '+918800001915' },
    ]),
  }),
  makeOfficialRecord({
    id: 'nat-ejagriti-consumer-commission',
    category: RECORD_CATEGORIES.GRIEVANCE_CHANNEL,
    title: 'e-Jagriti — Consumer Disputes Redressal Commissions (District / State / National)',
    issuingAuthority: 'Department of Consumer Affairs / NCDRC, Government of India',
    authorityLevel: AUTHORITY_LEVELS.CENTRAL,
    jurisdiction: 'ALL',
    sourceLabel: 'e-jagriti.gov.in',
    sourceUrl: 'https://e-jagriti.gov.in/',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'Official digital filing and case-management portal for formal legal complaints before District, State, and National Consumer Commissions when pre-litigation resolution via NCH fails.',
    conflictOrGapNote:
      'Keep receipts, NCH acknowledgement, and neutral factual chronology ready; Civic Help Setu does not file cases or predict legal outcomes.',
  }),
  makeOfficialRecord({
    id: 'nat-cpgrams-grievance',
    category: RECORD_CATEGORIES.GRIEVANCE_CHANNEL,
    title: 'CPGRAMS — Centralised Public Grievance Redress & Monitoring System',
    issuingAuthority: 'Department of Administrative Reforms & Public Grievances (DARPG)',
    authorityLevel: AUTHORITY_LEVELS.CENTRAL,
    jurisdiction: 'ALL',
    sourceLabel: 'pgportal.gov.in',
    sourceUrl: 'https://pgportal.gov.in/',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'Official portal to raise administrative grievances about central departments or linked state authorities when service-delivery or distribution issues remain unresolved.',
  }),

  // ===========================================================================
  // 5. Legal Metrology Authorities (Central + Verified State Portals + Honest Gaps)
  // ===========================================================================
  makeOfficialRecord({
    id: 'nat-lm-doca',
    category: RECORD_CATEGORIES.LEGAL_METROLOGY,
    title: 'Directorate of Legal Metrology (Central Division)',
    issuingAuthority: 'Department of Consumer Affairs, Government of India',
    authorityLevel: AUTHORITY_LEVELS.CENTRAL,
    jurisdiction: 'ALL',
    sourceLabel: 'lm.doca.gov.in',
    sourceUrl: 'https://lm.doca.gov.in/',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'National Legal Metrology portal for packaged commodity rules (MRP, net weight, manufacturer/care declarations), importer records, and weights-and-measures oversight.',
  }),
  makeOfficialRecord({
    id: 'nat-emaap-portal',
    category: RECORD_CATEGORIES.LEGAL_METROLOGY,
    title: 'e-Maap — Unified National Legal Metrology Portal',
    issuingAuthority: 'Department of Consumer Affairs, Government of India',
    authorityLevel: AUTHORITY_LEVELS.CENTRAL,
    jurisdiction: 'ALL',
    sourceLabel: 'emaap.gov.in',
    sourceUrl: 'https://emaap.gov.in/',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'Unified national portal integrating participating state Legal Metrology workflows, verification rules, licensing checks, and model-approval records.',
  }),
  makeOfficialRecord({
    id: 'mh-legal-metrology',
    category: RECORD_CATEGORIES.LEGAL_METROLOGY,
    title: 'Maharashtra Legal Metrology Organization (Vaidh Mapan)',
    issuingAuthority: 'Food, Civil Supplies & Consumer Protection Dept., Govt. of Maharashtra',
    authorityLevel: AUTHORITY_LEVELS.STATE,
    jurisdiction: 'MH',
    sourceLabel: 'vaidhmapan.maharashtra.gov.in',
    sourceUrl: 'https://www.vaidhmapan.maharashtra.gov.in/',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'State enforcement authority for weighing-scale verification, short-weight inspections, and packaged-goods MRP compliance in Maharashtra.',
  }),
  makeOfficialRecord({
    id: 'dl-legal-metrology',
    category: RECORD_CATEGORIES.LEGAL_METROLOGY,
    title: 'Delhi Weights & Measures (Legal Metrology) Department',
    issuingAuthority: 'Dept. of Food, Supplies & Consumer Affairs, Govt. of NCT of Delhi',
    authorityLevel: AUTHORITY_LEVELS.STATE,
    jurisdiction: 'DL',
    sourceLabel: 'weightnmeasures.delhi.gov.in',
    sourceUrl: 'https://weightnmeasures.delhi.gov.in/',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'Official NCT of Delhi Legal Metrology portal for scale stamping, packaged-commodity enforcement, and consumer measurement grievances.',
  }),
  makeOfficialRecord({
    id: 'kl-legal-metrology',
    category: RECORD_CATEGORIES.LEGAL_METROLOGY,
    title: 'Kerala Legal Metrology Department',
    issuingAuthority: 'Department of Legal Metrology, Government of Kerala',
    authorityLevel: AUTHORITY_LEVELS.STATE,
    jurisdiction: 'KL',
    sourceLabel: 'lmd.kerala.gov.in',
    sourceUrl: 'https://lmd.kerala.gov.in/',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'State Legal Metrology office covering measurement verification, packaged commodity compliance, and measurement-discrepancy complaint links.',
  }),
  makeOfficialRecord({
    id: 'ga-legal-metrology',
    category: RECORD_CATEGORIES.LEGAL_METROLOGY,
    title: 'Goa Department of Legal Metrology',
    issuingAuthority: 'Department of Legal Metrology, Government of Goa',
    authorityLevel: AUTHORITY_LEVELS.STATE,
    jurisdiction: 'GA',
    sourceLabel: 'clm.goa.gov.in',
    sourceUrl: 'https://clm.goa.gov.in/',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'Goa state weights-and-measures verification, inspector contact directory, and written grievance routing.',
  }),
  makeOfficialRecord({
    id: 'state-lm-gap-unverified',
    category: RECORD_CATEGORIES.LEGAL_METROLOGY,
    title: 'Other State / UT Legal Metrology Controller (Standalone HTTPS URL Not Confirmed)',
    issuingAuthority: 'Respective State / UT Controller of Legal Metrology',
    authorityLevel: AUTHORITY_LEVELS.STATE,
    jurisdiction: 'OTHER',
    sourceLabel: 'Use e-Maap or NCH 1915',
    sourceUrl: null,
    verificationStatus: VERIFICATION_STATUSES.UNAVAILABLE,
    summary:
      'A standalone state Legal Metrology HTTPS portal for this selection was not directly verified in this catalog review.',
    conflictOrGapNote:
      'Use e-Maap (emaap.gov.in), the Central Legal Metrology portal (lm.doca.gov.in), your State Food & Civil Supplies portal, or National Consumer Helpline (1915) to confirm the local Inspector.',
  }),

  // ===========================================================================
  // 6. State Food, Civil Supplies & Authorized PDS Distribution Portals
  // ===========================================================================
  makeOfficialRecord({
    id: 'mh-food-civil-supplies',
    category: RECORD_CATEGORIES.AUTHORIZED_DISTRIBUTION,
    title: 'Maharashtra Food, Civil Supplies & Consumer Protection (Mahafood)',
    issuingAuthority: 'Food, Civil Supplies & Consumer Protection Dept., Govt. of Maharashtra',
    authorityLevel: AUTHORITY_LEVELS.STATE,
    jurisdiction: 'MH',
    sourceLabel: 'mahafood.gov.in',
    sourceUrl: 'https://mahafood.gov.in/',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'State PDS portal for Fair Price Shop transparency, ration allocations, and consumer protection circulars in Maharashtra.',
    stockDisclaimer: 'Live outlet stock is not guaranteed here; verify at the official portal or district supply office.',
  }),
  makeOfficialRecord({
    id: 'kl-civil-supplies',
    category: RECORD_CATEGORIES.AUTHORIZED_DISTRIBUTION,
    title: 'Kerala Civil Supplies Department Portal',
    issuingAuthority: 'Civil Supplies Department, Government of Kerala',
    authorityLevel: AUTHORITY_LEVELS.STATE,
    jurisdiction: 'KL',
    sourceLabel: 'civilsupplieskerala.gov.in',
    sourceUrl: 'https://civilsupplieskerala.gov.in/',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'State civil supplies portal for ration distribution, authorized retail supply updates, and department notices in Kerala.',
    stockDisclaimer: 'Live retail stock is not promised or displayed here.',
  }),
  makeOfficialRecord({
    id: 'ga-civil-supplies',
    category: RECORD_CATEGORIES.AUTHORIZED_DISTRIBUTION,
    title: 'Goa Civil Supplies & Consumer Affairs Portal',
    issuingAuthority: 'Dept. of Civil Supplies & Consumer Affairs, Government of Goa',
    authorityLevel: AUTHORITY_LEVELS.STATE,
    jurisdiction: 'GA',
    sourceLabel: 'goacivilsupplies.gov.in',
    sourceUrl: 'https://goacivilsupplies.gov.in/',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'State portal for Fair Price Shop listings, TPDS notices, and consumer-affairs updates in Goa.',
    stockDisclaimer: 'Check directly with the Fair Price Shop or taluka office for current stock.',
  }),
  makeOfficialRecord({
    id: 'up-food-civil-supplies',
    category: RECORD_CATEGORIES.AUTHORIZED_DISTRIBUTION,
    title: 'Uttar Pradesh Food & Civil Supplies Department (FCS)',
    issuingAuthority: 'Food & Civil Supplies Department, Government of Uttar Pradesh',
    authorityLevel: AUTHORITY_LEVELS.STATE,
    jurisdiction: 'UP',
    sourceLabel: 'fcs.up.gov.in',
    sourceUrl: 'https://fcs.up.gov.in/',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'Official UP portal for ration cards, Fair Price Shop oversight, grain supply updates, and PDS grievance routing.',
    stockDisclaimer: 'Does not guarantee live shop-level stock availability.',
  }),
  makeOfficialRecord({
    id: 'tn-pds-portal',
    category: RECORD_CATEGORIES.AUTHORIZED_DISTRIBUTION,
    title: 'Tamil Nadu Public Distribution System (TNPDS)',
    issuingAuthority: 'Civil Supplies & Consumer Protection Dept., Govt. of Tamil Nadu',
    authorityLevel: AUTHORITY_LEVELS.STATE,
    jurisdiction: 'TN',
    sourceLabel: 'tnpds.gov.in',
    sourceUrl: 'https://www.tnpds.gov.in/',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'Official Tamil Nadu PDS portal for smart ration cards, Fair Price Shop information, and service-request tracking.',
    stockDisclaimer: 'Verify live stock directly at the shop or official portal.',
  }),
  makeOfficialRecord({
    id: 'ka-ahara-portal',
    category: RECORD_CATEGORIES.AUTHORIZED_DISTRIBUTION,
    title: 'Karnataka Food, Civil Supplies & Consumer Affairs (Ahara)',
    issuingAuthority: 'Dept. of Food, Civil Supplies & Consumer Affairs, Govt. of Karnataka',
    authorityLevel: AUTHORITY_LEVELS.STATE,
    jurisdiction: 'KA',
    sourceLabel: 'ahara.kar.nic.in',
    sourceUrl: 'https://ahara.kar.nic.in/',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'Official Karnataka Ahara portal for PDS services, Fair Price Shop details, and food-allocation notices.',
    stockDisclaimer: 'Live stock availability is not promised here.',
  }),
  makeOfficialRecord({
    id: 'wb-food-supplies',
    category: RECORD_CATEGORIES.AUTHORIZED_DISTRIBUTION,
    title: 'West Bengal Department of Food & Supplies',
    issuingAuthority: 'Department of Food & Supplies, Government of West Bengal',
    authorityLevel: AUTHORITY_LEVELS.STATE,
    jurisdiction: 'WB',
    sourceLabel: 'food.wb.gov.in',
    sourceUrl: 'https://food.wb.gov.in/',
    verificationStatus: VERIFICATION_STATUSES.CONFLICTING,
    summary:
      'Official West Bengal Food & Supplies portal for ration services and public distribution circulars.',
    conflictOrGapNote:
      'Some digital services transition between legacy state URLs and SmartPDS portals; verify the active link from nfsa.gov.in if redirected.',
    stockDisclaimer: 'Does not guarantee live shop-level stock availability.',
  }),
  makeOfficialRecord({
    id: 'ts-civil-supplies',
    category: RECORD_CATEGORIES.AUTHORIZED_DISTRIBUTION,
    title: 'Telangana Civil Supplies / PDS Portal',
    issuingAuthority: 'Consumer Affairs, Food & Civil Supplies Dept., Govt. of Telangana',
    authorityLevel: AUTHORITY_LEVELS.STATE,
    jurisdiction: 'TS',
    sourceLabel: 'pds.telangana.gov.in',
    sourceUrl: 'https://pds.telangana.gov.in/',
    verificationStatus: VERIFICATION_STATUSES.CONFLICTING,
    summary:
      'State PDS portal reference for ration card and Fair Price Shop distribution services in Telangana.',
    conflictOrGapNote:
      'Portal routing has transitioned across Telangana SmartPDS / civil-supplies domains; verify current active service links via nfsa.gov.in.',
    stockDisclaimer: 'Live shop-level stock is not promised here.',
  }),
  makeOfficialRecord({
    id: 'gj-civil-supplies',
    category: RECORD_CATEGORIES.AUTHORIZED_DISTRIBUTION,
    title: 'Gujarat Food, Civil Supplies & Consumer Affairs Portal',
    issuingAuthority: 'Food, Civil Supplies & Consumer Affairs Dept., Govt. of Gujarat',
    authorityLevel: AUTHORITY_LEVELS.STATE,
    jurisdiction: 'GJ',
    sourceLabel: 'fcsca.gujarat.gov.in',
    sourceUrl: 'https://fcsca.gujarat.gov.in/',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'Official Gujarat portal for Public Distribution System guidelines, Fair Price Shops, and consumer-affairs information.',
    stockDisclaimer: 'Does not promise or verify real-time outlet stock.',
  }),
  makeOfficialRecord({
    id: 'rj-food-supplies',
    category: RECORD_CATEGORIES.AUTHORIZED_DISTRIBUTION,
    title: 'Rajasthan Food & Civil Supplies Department',
    issuingAuthority: 'Department of Food & Civil Supplies, Government of Rajasthan',
    authorityLevel: AUTHORITY_LEVELS.STATE,
    jurisdiction: 'RJ',
    sourceLabel: 'food.rajasthan.gov.in',
    sourceUrl: 'https://food.rajasthan.gov.in/',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'Official Rajasthan portal for NFSA food-security services, Fair Price Shop oversight, and public circulars.',
    stockDisclaimer: 'Confirm live ration stock directly with the Fair Price Shop or official portal.',
  }),
  makeOfficialRecord({
    id: 'od-pds-portal',
    category: RECORD_CATEGORIES.AUTHORIZED_DISTRIBUTION,
    title: 'Odisha Food Supplies & Consumer Welfare (PDS Odisha)',
    issuingAuthority: 'Food Supplies & Consumer Welfare Dept., Government of Odisha',
    authorityLevel: AUTHORITY_LEVELS.STATE,
    jurisdiction: 'OD',
    sourceLabel: 'pdsodisha.gov.in',
    sourceUrl: 'https://pdsodisha.gov.in/',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary:
      'Official Odisha PDS transparency portal covering Fair Price Shops, allocations, and food-supply grievance redressal.',
    stockDisclaimer: 'Live stock counts are not promised here.',
  }),
  makeOfficialRecord({
    id: 'br-epds-portal',
    category: RECORD_CATEGORIES.AUTHORIZED_DISTRIBUTION,
    title: 'Bihar Electronic Public Distribution System (EPDS)',
    issuingAuthority: 'Food & Consumer Protection Dept., Government of Bihar',
    authorityLevel: AUTHORITY_LEVELS.STATE,
    jurisdiction: 'BR',
    sourceLabel: 'epds.bihar.gov.in',
    sourceUrl: 'https://epds.bihar.gov.in/',
    verificationStatus: VERIFICATION_STATUSES.CONFLICTING,
    summary:
      'Official Bihar EPDS portal for ration card management reports and PDS distribution oversight.',
    conflictOrGapNote:
      'Newer beneficiary updates may route through updated SmartPDS / AePDS services; verify active links on nfsa.gov.in.',
    stockDisclaimer: 'Does not guarantee live shop-level stock availability.',
  }),
]);

export const EVIDENCE_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'ev-date-time',
    label: 'Record exact date, time, and general locality (market area / ward / town).',
  },
  {
    id: 'ev-receipt-bill',
    label: 'Keep the printed bill, cash memo, or UPI payment record privately (do not post personal IDs publicly).',
  },
  {
    id: 'ev-label-mrp',
    label: 'For packaged goods, note printed MRP (inclusive of taxes), net quantity, manufacturing/expiry date, and brand name.',
  },
  {
    id: 'ev-scale-stamp',
    label: 'For short-weight concerns, note whether a Legal Metrology verification certificate/seal was visible (avoid confrontation).',
  },
  {
    id: 'ev-official-benchmark',
    label: 'Check official PMD retail averages (fcainfoweb.nic.in) or active state notices before concluding a price spike is abnormal.',
  },
  {
    id: 'ev-neutral-facts',
    label: 'Write neutral factual notes only — avoid unverified accusations or naming private individuals publicly.',
  },
  {
    id: 'ev-acknowledgement',
    label: 'Save the NCH (1915), Legal Metrology, PDS, or e-Jagriti acknowledgement number safely for escalation.',
  },
]);
