/**
 * @file catalog.js
 * @description Official CRZ Notification 2019 / CZMP reference catalog, coastal State/UT
 * source directory, stage distinctions (draft proposal vs approved plan vs final permission),
 * public-notice response checklist, and authority responsibility matrix for Issue #3312.
 *
 * Provenance policy:
 * - Official portal/notification records (`isIllustrativeDemo: false`) link ONLY to verified
 *   HTTPS `.gov.in`, `.nic.in`, and MoEF&CC autonomous `.res.in` (NCSCM) domains, with
 *   unverified docket/deadline fields left explicitly `null`.
 * - Illustrative workflow examples (`isIllustrativeDemo: true`) use `.example` domains and
 *   synthetic docket IDs solely to demonstrate how to read draft proposals vs approved plans
 *   vs final permissions.
 */

export const CATALOG_REFERENCE_DATE = '2026-12-27';

export const MISSING_FIELD_LABEL = 'Not published in summary — verify on official portal';

export const FRESHNESS_THRESHOLDS = Object.freeze({
  agingDays: 90,
  staleDays: 180,
});

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'moef.gov.in',
  'parivesh.nic.in',
  'parivesh.gov.in',
  'environmentclearance.nic.in',
  'egazette.gov.in',
  'ncscm.res.in',
  'czmp.ncscm.res.in',
  'mczma.gov.in',
  'mpcb.gov.in',
  'keralaczma.gov.in',
  'www.keralaczma.gov.in',
  'envt.kerala.gov.in',
  'tnsczma.tn.gov.in',
  'forests.gujarat.gov.in',
  'forest.odisha.gov.in',
  'environmentwb.gov.in',
  'kspcb.karnataka.gov.in',
  'pcb.ap.gov.in',
  'dste.py.gov.in',
  'greentribunal.gov.in',
  'cpcb.nic.in',
  'rtionline.gov.in',
  'ndma.gov.in',
  'sachet.ndma.gov.in',
]);

export const COASTAL_EMERGENCY_CALLOUT = Object.freeze({
  title: 'Active Cyclone, Storm Surge, or Coastal Flooding Alert',
  numbers: [
    '112 (National Emergency)',
    '1077 (District Disaster Control Room)',
    '1070 (State Disaster Helpline)',
    'NDMA SACHET Alerts',
  ],
  instruction:
    'This explainer helps coastal residents read CRZ classifications, maps, and development notices. It does NOT issue cyclone warnings, storm-surge forecasts, or parcel clearances. During active coastal weather or flooding alerts, follow official District Magistrate / DDMA / IMD / NDMA SACHET directions immediately.',
});

export const NON_DETERMINATION_GUARDRAIL =
  'Important Boundary & Non-Determination Notice: This tool explains Coastal Regulation Zone (CRZ) categories and points to official notifications, CZMP viewers, and authorities. It does NOT make parcel-level legal determinations, confirm whether any specific survey/plot number falls inside CRZ-I/II/III/IV or a No Development Zone, or certify whether a project is permitted. Parcel boundaries require official 1:4,000 cadastral superimposition and written verification by the competent SCZMA / planning authority.';

export const PROVENANCE_TYPES = Object.freeze({
  OFFICIAL_PORTAL: 'official_portal',
  ILLUSTRATIVE_DEMO: 'illustrative_demo',
});

export const OFFICIAL_NOTIFICATIONS = Object.freeze([
  {
    id: 'crz-2019-gsr-37e',
    title: 'Coastal Regulation Zone (CRZ) Notification, 2019 — G.S.R. 37(E)',
    issuedBy: 'Ministry of Environment, Forest and Climate Change (MoEF&CC)',
    effectiveDate: '2019-01-18',
    lastVerifiedDate: '2026-12-23',
    statusLabel: 'Operative National Notification (applies in full once State/UT 2019 CZMP is approved)',
    sourceUrl: 'https://tnsczma.tn.gov.in/assets/images/2019crz-english.pdf',
    fallbackPortalUrl: 'https://moef.gov.in/',
    summary:
      'Establishes CRZ-IA, CRZ-IB, CRZ-II, CRZ-IIIA, CRZ-IIIB, CRZ-IVA, and CRZ-IVB classifications, 50m/200m NDZ rules in CRZ-III based on 2011 Census density, tidal-waterbody buffer rules, and clearance procedures. Earlier 2011 CZMPs continue in a State/UT until its 2019 CZMP receives MoEF&CC approval.',
  },
  {
    id: 'crz-2022-so-5495e',
    title: 'MoEF&CC Gazette Amendment — S.O. 5495(E)',
    issuedBy: 'Ministry of Environment, Forest and Climate Change (MoEF&CC)',
    effectiveDate: '2022-11-24',
    lastVerifiedDate: '2026-12-23',
    statusLabel: 'Official Gazette Amendment (read alongside G.S.R. 37(E))',
    sourceUrl: 'https://egazette.gov.in/WriteReadData/2022/240560.pdf',
    fallbackPortalUrl: 'https://egazette.gov.in/',
    summary:
      'Modifies specified provisions (including paragraph 7 procedure/clearance rules) of the CRZ Notification, 2019. Always verify subsequent amendments on e-Gazette and MoEF&CC portals.',
  },
  {
    id: 'ncscm-czmp-repository',
    title: 'NCSCM National CZMP & HTL/LTL Mapping Portal',
    issuedBy: 'National Centre for Sustainable Coastal Management (NCSCM), MoEF&CC',
    effectiveDate: null,
    lastVerifiedDate: '2026-12-23',
    statusLabel: 'Technical Mapping Reference (CZMPs & Hazard Line)',
    sourceUrl: 'https://czmp.ncscm.res.in/',
    fallbackPortalUrl: 'https://ncscm.res.in/',
    summary:
      'Provides access to technical guidelines and State/UT Coastal Zone Management Plan (CZMP) map layers (HTL, LTL, CRZ zones, Hazard Line). Technical maps still require checking MoEF&CC approval status and local cadastral overlay.',
  },
  {
    id: 'parivesh-clearance-portal',
    title: 'PARIVESH Environmental & CRZ Clearance / Public Hearing Portal',
    issuedBy: 'Ministry of Environment, Forest and Climate Change (MoEF&CC)',
    effectiveDate: null,
    lastVerifiedDate: '2026-12-23',
    statusLabel: 'Official Clearance & Consultation Docket Portal',
    sourceUrl: 'https://parivesh.nic.in/',
    fallbackPortalUrl: 'https://environmentclearance.nic.in/',
    summary:
      'Single-window portal for tracking CRZ / EIA clearance applications, Terms of Reference, SCZMA recommendations, public hearing schedules, and granted clearance letters.',
  },
]);

export const CRZ_CATEGORIES = Object.freeze([
  {
    id: 'CRZ-IA',
    code: 'CRZ-IA',
    title: 'Ecologically Sensitive Areas (ESAs)',
    notificationBasis: 'Para 2.1.1(a), CRZ Notification 2019 — G.S.R. 37(E)',
    zoneType: 'Strict Conservation & Buffer Zone',
    ndzOrSetbackRule:
      'Includes mangroves (with a 50 m buffer zone where mangrove area exceeds 1,000 sq m), corals/coral reefs, sand dunes, biologically active mudflats, national parks/sanctuaries/reserved forests, salt marshes, turtle nesting grounds, horseshoe crab habitats, seagrass beds, nesting grounds of birds, and heritage/archaeological sites.',
    mapLegendHints:
      'Look for ESA hatching/green mangrove polygons, 50 m mangrove buffer bands, turtle/sand-dune symbols, and protected-area boundary overlays on approved CZMP sheets.',
    highLevelActivityNote:
      'Only strictly specified activities (such as eco-tourism walks on non-permanent stilts, essential public utilities/pipelines/bridges/defence/atomic energy subject to safeguards & MoEF&CC clearance) are regulated; commercial buildings and land reclamation are generally prohibited.',
    commonMisconceptions:
      'A plot near mangroves outside a city limit can still trigger the 50 m CRZ-IA mangrove buffer even if the adjacent road looks developed.',
    sourceUrl: 'https://tnsczma.tn.gov.in/assets/images/2019crz-english.pdf',
  },
  {
    id: 'CRZ-IB',
    code: 'CRZ-IB',
    title: 'Intertidal Zone (Between LTL and HTL)',
    notificationBasis: 'Para 2.1.1(b), CRZ Notification 2019 — G.S.R. 37(E)',
    zoneType: 'Tidal Foreshore / Intertidal Strip',
    ndzOrSetbackRule:
      'The strip lying between the Low Tide Line (LTL) and the High Tide Line (HTL), regularly submerged and exposed by tides.',
    mapLegendHints:
      'Identified between the mapped LTL and HTL lines along open sea coasts, creeks, and estuaries on the approved CZMP sheet.',
    highLevelActivityNote:
      'Only foreshore-dependent or explicitly permitted activities (such as landing jetties for traditional fishing, erosion control measures, intake/outfall pipelines, or coastal roads on stilts where permitted with prior clearance) are considered; general private construction is prohibited.',
    commonMisconceptions:
      'Dry appearance at low tide does not remove land from CRZ-IB; the official High Tide Line governs.',
    sourceUrl: 'https://tnsczma.tn.gov.in/assets/images/2019crz-english.pdf',
  },
  {
    id: 'CRZ-II',
    code: 'CRZ-II',
    title: 'Developed Urban / Municipal Coastal Areas',
    notificationBasis: 'Para 2.2, CRZ Notification 2019 — G.S.R. 37(E)',
    zoneType: 'Existing Built-Up Urban Areas',
    ndzOrSetbackRule:
      'Developed land areas up to or close to the shoreline within existing municipal limits or other existing legally designated urban areas that are substantially built up with drainage, approach roads, and water supply/sewerage mains.',
    mapLegendHints:
      'Marked as CRZ-II within municipal boundaries on approved CZMP sheets; pay close attention to existing authorised road/building lines on the seaward side.',
    highLevelActivityNote:
      'Building/reconstruction is generally permitted only on the landward side of existing authorised roads or authorised structures (as on notification date), subject to applicable local Town & Country Planning / FSI norms and CRZ clearance where required.',
    commonMisconceptions:
      'Being inside a municipal ward does not automatically bypass CRZ-IA/IB pockets (such as urban mangroves or beaches) or allow construction seaward of an existing road.',
    sourceUrl: 'https://tnsczma.tn.gov.in/assets/images/2019crz-english.pdf',
  },
  {
    id: 'CRZ-IIIA',
    code: 'CRZ-IIIA',
    title: 'Rural Coastal Areas — Densely Populated (> 2,161 / sq km)',
    notificationBasis: 'Para 2.3(a) & Para 5.3, CRZ Notification 2019 — G.S.R. 37(E)',
    zoneType: 'Rural / Non-Urban with 50 m NDZ (under approved 2019 CZMP)',
    ndzOrSetbackRule:
      'Coastal rural areas with population density > 2,161 persons per sq km (2011 Census): No Development Zone (NDZ) of 50 metres from HTL on the landward side once the 2019 CZMP is approved (200 m applied under 2011 CZMP until 2019 CZMP approval).',
    mapLegendHints:
      'Check whether the approved CZMP sheet explicitly labels CRZ-IIIA and marks the 50 m NDZ line (plus any 200 m legacy line if still under 2011 CZMP).',
    highLevelActivityNote:
      'No new private construction inside the NDZ except specified repairs/reconstruction of authorised structures, traditional coastal community housing/facilities, and essential public services as allowed under the notification.',
    commonMisconceptions:
      'Residents often assume the 50 m NDZ applies immediately from 2019; legally, the 50 m NDZ takes effect only after MoEF&CC approves the updated 2019 CZMP for that State/district.',
    sourceUrl: 'https://tnsczma.tn.gov.in/assets/images/2019crz-english.pdf',
  },
  {
    id: 'CRZ-IIIB',
    code: 'CRZ-IIIB',
    title: 'Rural Coastal Areas — Less Populated (≤ 2,161 / sq km)',
    notificationBasis: 'Para 2.3(b) & Para 5.3, CRZ Notification 2019 — G.S.R. 37(E)',
    zoneType: 'Rural / Relatively Undisturbed with 200 m NDZ',
    ndzOrSetbackRule:
      'Rural areas with population density ≤ 2,161 persons per sq km (2011 Census): No Development Zone (NDZ) extends 200 metres from HTL on the landward side; CRZ regulation extends up to 500 m from HTL.',
    mapLegendHints:
      'Inspect both the 200 m NDZ boundary line and the 500 m CRZ outer limit on the approved CZMP map sheet.',
    highLevelActivityNote:
      'Inside the 200 m NDZ, new commercial construction is generally barred (with narrow exemptions for traditional fisherfolk dwellings, repairs to authorised pre-1991 structures, and essential community utilities). Between 200 m and 500 m, regulated activities require SCZMA/MoEF&CC scrutiny.',
    commonMisconceptions:
      'Areas between 200 m and 500 m are outside the NDZ, NOT outside CRZ — CRZ norms and clearance thresholds still apply up to 500 m from HTL.',
    sourceUrl: 'https://tnsczma.tn.gov.in/assets/images/2019crz-english.pdf',
  },
  {
    id: 'CRZ-IVA',
    code: 'CRZ-IVA',
    title: 'Marine Water & Seabed Area (Up to 12 Nautical Miles)',
    notificationBasis: 'Para 2.4(a), CRZ Notification 2019 — G.S.R. 37(E)',
    zoneType: 'Territorial Sea Water Column & Seabed',
    ndzOrSetbackRule:
      'Covers sea water and seabed from the Low Tide Line (LTL) seaward up to 12 nautical miles.',
    mapLegendHints:
      'Shown seaward of the LTL line on CZMP coastal sheets (note: 12 NM extends far beyond the shore frame of standard village sheets).',
    highLevelActivityNote:
      'Traditional fishing and allied activities by local communities remain protected; ports, dredging, breakwaters, offshore intake/outfall pipelines, and seabed works require prior CRZ clearance (typically MoEF&CC level).',
    commonMisconceptions:
      'Marine dredging or shoreline reclamation can affect traditional boat anchorage and sediment drift even if no land plot is touched.',
    sourceUrl: 'https://tnsczma.tn.gov.in/assets/images/2019crz-english.pdf',
  },
  {
    id: 'CRZ-IVB',
    code: 'CRZ-IVB',
    title: 'Tidal-Influenced Water Bodies (Creeks, Rivers, Backwaters)',
    notificationBasis: 'Para 2.4(b) & Para 2.1/2.3, CRZ Notification 2019 — G.S.R. 37(E)',
    zoneType: 'Estuarine / Creek / Backwater Bed & Adjoining Buffer',
    ndzOrSetbackRule:
      'Water area and bed of tidal-influenced water bodies from mouth up to the 5 ppt driest-season salinity boundary. Under CRZ 2019 (once CZMP is approved), CRZ/NDZ along tidal water bodies extends to 50 m or the width of the creek/river/backwater, whichever is less (vs 100 m under 2011 norms).',
    mapLegendHints:
      'Look for the 5 ppt salinity cutoff mark, creek width annotations, and adjoining bank buffer lines on estuary/creek CZMP sheets.',
    highLevelActivityNote:
      'Regulates bridges, jetties, bunds, sewage/effluent outfalls, aquaculture structures, and bank works; dumping solid waste or untreated sewage is prohibited.',
    commonMisconceptions:
      'Inland backwaters and tidal creeks far from the open ocean can still fall under CRZ if salinity reaches 5 ppt during the driest season.',
    sourceUrl: 'https://tnsczma.tn.gov.in/assets/images/2019crz-english.pdf',
  },
  {
    id: 'ICRZ-CVCA',
    code: 'ICRZ / CVCA & Hazard Line',
    title: 'Island Zones (ICRZ), Critically Vulnerable Coastal Areas & Hazard Line',
    notificationBasis: 'Para 3 & Para 4, CRZ Notification 2019 / IPZ Notification',
    zoneType: 'Special Governance & Disaster-Planning Overlays',
    ndzOrSetbackRule:
      'CVCAs (such as Sundarbans, Gulf of Khambhat, Gulf of Kutch, Karwar, Kundapur, Vembanad, Bhitarkanika, Coringa, Gulf of Mannar) are governed via Integrated Management Plans with local community participation. Islands follow ICRZ/IPZ rules.',
    mapLegendHints:
      'Look for a dashed/coloured "Hazard Line" (mapped by Survey of India / NCSCM) and CVCA boundaries on CZMP sheets. Note: under CRZ 2019, the Hazard Line is a disaster-management and climate-resilience planning tool rather than a standalone CRZ zoning prohibition.',
    highLevelActivityNote:
      'Projects in CVCAs or Island zones undergo heightened ecological and community-livelihood review; check specific approved Integrated Management Plans.',
    commonMisconceptions:
      'Seeing the Hazard Line on a CZMP sheet does not by itself define CRZ-I/II/III; check the zone colour/hatching and the operative CZMP legend.',
    sourceUrl: 'https://czmp.ncscm.res.in/',
  },
]);

export const MAP_SCALE_REFERENCE = Object.freeze([
  {
    id: 'scale_25k',
    scaleLabel: '1 : 25,000 (Approved District / Taluk CZMP Map Sheet)',
    scaleDenominator: 25000,
    groundPerMmMetres: 25,
    halfMmLineMetres: 12.5,
    whatItShows:
      'Published State/UT CZMP grid sheets showing CRZ-IA/IB/II/IIIA/IIIB/IV zones, HTL, LTL, NDZ lines, and Hazard Line.',
    limitation:
      'Cannot make parcel-level legal determinations. A 0.5 mm boundary stroke spans 12.5 m on the ground, and village survey sub-divisions may not align cleanly.',
  },
  {
    id: 'scale_10k',
    scaleLabel: '1 : 10,000 (Draft Coastal / Town Planning Sheet)',
    scaleDenominator: 10000,
    groundPerMmMetres: 10,
    halfMmLineMetres: 5,
    whatItShows:
      'Corridor-level consultation maps used in municipal/regional planning notices.',
    limitation:
      'Line thickness still covers 5–10 m on the ground; requires superimposition onto certified cadastral revenue sheets.',
  },
  {
    id: 'scale_4k',
    scaleLabel: '1 : 4,000 (Cadastral / Village Survey Superimposition Map)',
    scaleDenominator: 4000,
    groundPerMmMetres: 4,
    halfMmLineMetres: 2,
    whatItShows:
      'CZMP HTL/NDZ lines superimposed over village survey numbers / khasra / gut boundaries prepared by MoEF&CC-authorised agencies (e.g., NCSCM, IRS, NIO, CESS).',
    limitation:
      'Useful for site scrutiny, yet still does not replace formal SCZMA / local authority verification, datum checks, or post-survey shoreline erosion checks.',
  },
  {
    id: 'scale_1k',
    scaleLabel: '1 : 1,000 (Site-Specific HTL/LTL Demarcation Survey)',
    scaleDenominator: 1000,
    groundPerMmMetres: 1,
    halfMmLineMetres: 0.5,
    whatItShows:
      'Project-level field demarcation map submitted with Form-I CRZ clearance applications.',
    limitation:
      'Applicant-commissioned site maps remain unverified proposals until scrutinised and accepted by the competent SCZMA / MoEF&CC.',
  },
]);

export const LOCATION_PROFILES = Object.freeze([
  {
    id: 'maharashtra',
    stateOrUt: 'Maharashtra',
    sczmaName: 'Maharashtra Coastal Zone Management Authority (MCZMA)',
    districts: [
      'Mumbai City',
      'Mumbai Suburban',
      'Thane',
      'Palghar',
      'Raigad',
      'Ratnagiri',
      'Sindhudurg',
    ],
    czmpStatusNote:
      'MoEF&CC issued CRZ 2019 CZMP approval letters for coastal districts (including the 25 August 2023 approval letter for five districts — Mumbai City, Mumbai Suburban, Raigad, Ratnagiri, Sindhudurg — alongside later district approvals; always confirm the current approved sheet on MCZMA before relying).',
    lastVerifiedDate: '2026-12-23',
    sources: [
      {
        label: 'MCZMA Official Portal & Interactive CZMP Map Sheets',
        url: 'https://mczma.gov.in/',
        role: 'SCZMA Portal & District CZMP Sheets',
      },
      {
        label: 'MoEF&CC 2023 Five-District CZMP Approval Letter (PDF)',
        url: 'https://mczma.gov.in/sites/default/files/MoEFCC%20CZMP%20Approval%20Letter%2025082023_3.pdf',
        role: 'Approved Plan Order',
      },
      {
        label: 'Maharashtra Pollution Control Board (MPCB) Public Hearings',
        url: 'https://mpcb.gov.in/',
        role: 'Public Hearing Notices & Minutes',
      },
      {
        label: 'NCSCM National CZMP Repository',
        url: 'https://czmp.ncscm.res.in/',
        role: 'National Technical Mapping',
      },
      {
        label: 'PARIVESH CRZ Clearance Tracker',
        url: 'https://parivesh.nic.in/',
        role: 'CRZ Clearance Applications & Orders',
      },
    ],
  },
  {
    id: 'kerala',
    stateOrUt: 'Kerala',
    sczmaName: 'Kerala Coastal Zone Management Authority (KCZMA)',
    districts: [
      'Thiruvananthapuram',
      'Kollam',
      'Alappuzha',
      'Kottayam',
      'Ernakulam',
      'Thrissur',
      'Malappuram',
      'Kozhikode',
      'Kannur',
      'Kasaragod',
    ],
    czmpStatusNote:
      'Kerala DoECC SoP records the CRZ 2019 CZMP approval date (16 October 2024); check the KCZMA coastal zone maps index to confirm the exact approved sheet for your panchayat/municipality.',
    lastVerifiedDate: '2026-12-23',
    sources: [
      {
        label: 'KCZMA Coastal Zone Maps 2019 Index',
        url: 'https://www.keralaczma.gov.in/index.php/zone-maps/coastal-zone-maps-2019',
        role: 'Approved CZMP Map Sheets',
      },
      {
        label: 'Kerala DoECC Standard Operating Procedure — CRZ 2019 (PDF)',
        url: 'https://envt.kerala.gov.in/wp-content/uploads/2025/02/SoP-CRZ-NOTIFICATION-2019-DOECC.pdf',
        role: 'State Procedure & Approval Record',
      },
      {
        label: 'NCSCM National CZMP Repository',
        url: 'https://czmp.ncscm.res.in/',
        role: 'National Technical Mapping',
      },
      {
        label: 'PARIVESH CRZ Clearance Tracker',
        url: 'https://parivesh.nic.in/',
        role: 'CRZ Clearance Applications & Orders',
      },
    ],
  },
  {
    id: 'tamil_nadu',
    stateOrUt: 'Tamil Nadu',
    sczmaName: 'Tamil Nadu State Coastal Zone Management Authority (TNSCZMA)',
    districts: [
      'Chennai',
      'Tiruvallur',
      'Chengalpattu',
      'Villupuram',
      'Cuddalore',
      'Mayiladuthurai',
      'Nagapattinam',
      'Thanjavur',
      'Thiruvarur',
      'Pudukkottai',
      'Ramanathapuram',
      'Thoothukudi',
      'Tirunelveli',
      'Kanniyakumari',
    ],
    czmpStatusNote:
      'Check TNSCZMA portal for approved 2019 vs 2011 district CZMP sheets, Gulf of Mannar CVCA notices, and DCZMC district committee contacts.',
    lastVerifiedDate: '2026-12-23',
    sources: [
      {
        label: 'TNSCZMA Official Portal & Approved CZMPs',
        url: 'https://tnsczma.tn.gov.in/',
        role: 'SCZMA Portal & District Maps',
      },
      {
        label: 'CRZ Notification 2019 English Text hosted on TNSCZMA (PDF)',
        url: 'https://tnsczma.tn.gov.in/assets/images/2019crz-english.pdf',
        role: 'Official Statutory Text',
      },
      {
        label: 'NCSCM National CZMP Repository',
        url: 'https://czmp.ncscm.res.in/',
        role: 'National Technical Mapping',
      },
      {
        label: 'PARIVESH CRZ Clearance Tracker',
        url: 'https://parivesh.nic.in/',
        role: 'CRZ Clearance Applications & Orders',
      },
    ],
  },
  {
    id: 'gujarat',
    stateOrUt: 'Gujarat',
    sczmaName: 'Gujarat Coastal Zone Management Authority (GCZMA)',
    districts: [
      'Kachchh',
      'Morbi',
      'Jamnagar',
      'Devbhumi Dwarka',
      'Porbandar',
      'Junagadh',
      'Gir Somnath',
      'Amreli',
      'Bhavnagar',
      'Ahmedabad',
      'Anand',
      'Bharuch',
      'Surat',
      'Navsari',
      'Valsad',
    ],
    czmpStatusNote:
      'Check Forests & Environment Department / GCZMA & NCSCM for district CZMP sheets and Integrated Management Plans for Gulf of Kutch / Gulf of Khambhat CVCAs.',
    lastVerifiedDate: '2026-12-23',
    sources: [
      {
        label: 'Gujarat Forests & Environment Department Portal',
        url: 'https://forests.gujarat.gov.in/',
        role: 'State Department Portal',
      },
      {
        label: 'NCSCM National CZMP Repository',
        url: 'https://czmp.ncscm.res.in/',
        role: 'National Technical Mapping',
      },
      {
        label: 'PARIVESH CRZ Clearance Tracker',
        url: 'https://parivesh.nic.in/',
        role: 'CRZ Clearance Applications & Orders',
      },
    ],
  },
  {
    id: 'odisha',
    stateOrUt: 'Odisha',
    sczmaName: 'Odisha Coastal Zone Management Authority (OCZMA)',
    districts: [
      'Balasore',
      'Bhadrak',
      'Kendrapara',
      'Jagatsinghpur',
      'Puri',
      'Khordha',
      'Ganjam',
    ],
    czmpStatusNote:
      'Verify district CZMP sheets, Bhitarkanika/Chilika ecological buffers, and turtle nesting protections through Odisha Forest, Environment & Climate Change Dept / OCZMA and NCSCM.',
    lastVerifiedDate: '2026-12-23',
    sources: [
      {
        label: 'Odisha Forest, Environment & Climate Change Dept',
        url: 'https://forest.odisha.gov.in/',
        role: 'State Department & OCZMA Notices',
      },
      {
        label: 'NCSCM National CZMP Repository',
        url: 'https://czmp.ncscm.res.in/',
        role: 'National Technical Mapping',
      },
      {
        label: 'PARIVESH CRZ Clearance Tracker',
        url: 'https://parivesh.nic.in/',
        role: 'CRZ Clearance Applications & Orders',
      },
    ],
  },
  {
    id: 'karnataka',
    stateOrUt: 'Karnataka',
    sczmaName: 'Karnataka State Coastal Zone Management Authority (KSCZMA)',
    districts: ['Dakshina Kannada', 'Udupi', 'Uttara Kannada'],
    czmpStatusNote:
      'Verify district-level CZMP sheets (Karwar/Kundapur CVCA areas included) via KSCZMA / Dept of Forest, Ecology & Environment, KSPCB public hearing notices, and NCSCM.',
    lastVerifiedDate: '2026-12-23',
    sources: [
      {
        label: 'Karnataka SPCB Public Hearings & Notices',
        url: 'https://kspcb.karnataka.gov.in/',
        role: 'Public Hearing & Consent Notices',
      },
      {
        label: 'NCSCM National CZMP Repository',
        url: 'https://czmp.ncscm.res.in/',
        role: 'National Technical Mapping',
      },
      {
        label: 'PARIVESH CRZ Clearance Tracker',
        url: 'https://parivesh.nic.in/',
        role: 'CRZ Clearance Applications & Orders',
      },
    ],
  },
  {
    id: 'andhra_pradesh',
    stateOrUt: 'Andhra Pradesh',
    sczmaName: 'Andhra Pradesh Coastal Zone Management Authority (APCZMA)',
    districts: [
      'Srikakulam',
      'Vizianagaram',
      'Visakhapatnam',
      'Anakapalli',
      'Kakinada',
      'Konaseema',
      'West Godavari',
      'Krishna',
      'Bapatla',
      'Prakasam',
      'SPSR Nellore',
      'Tirupati',
    ],
    czmpStatusNote:
      'Check APPCB public hearing schedules, Coringa CVCA rules, and NCSCM / PARIVESH for approved CZMP maps and coastal clearance dockets.',
    lastVerifiedDate: '2026-12-23',
    sources: [
      {
        label: 'Andhra Pradesh Pollution Control Board (APPCB)',
        url: 'https://pcb.ap.gov.in/',
        role: 'Public Hearings & State Environment Notices',
      },
      {
        label: 'NCSCM National CZMP Repository',
        url: 'https://czmp.ncscm.res.in/',
        role: 'National Technical Mapping',
      },
      {
        label: 'PARIVESH CRZ Clearance Tracker',
        url: 'https://parivesh.nic.in/',
        role: 'CRZ Clearance Applications & Orders',
      },
    ],
  },
  {
    id: 'west_bengal',
    stateOrUt: 'West Bengal',
    sczmaName: 'West Bengal State Coastal Zone Management Authority (WBSCZMA)',
    districts: ['Purba Medinipur', 'South 24 Parganas', 'North 24 Parganas (Sundarbans)'],
    czmpStatusNote:
      'Includes Sundarbans CVCA and Purba Medinipur coastline; confirm Integrated Management Plan boundaries and approved CZMP sheets on the Department of Environment portal.',
    lastVerifiedDate: '2026-12-23',
    sources: [
      {
        label: 'West Bengal Department of Environment & WBSCZMA Portal',
        url: 'https://environmentwb.gov.in/',
        role: 'State Department & WBSCZMA Portal',
      },
      {
        label: 'NCSCM National CZMP Repository',
        url: 'https://czmp.ncscm.res.in/',
        role: 'National Technical Mapping',
      },
      {
        label: 'PARIVESH CRZ Clearance Tracker',
        url: 'https://parivesh.nic.in/',
        role: 'CRZ Clearance Applications & Orders',
      },
    ],
  },
  {
    id: 'puducherry',
    stateOrUt: 'Puducherry (UT)',
    sczmaName: 'Puducherry Coastal Zone Management Authority (PCZMA)',
    districts: ['Puducherry', 'Karaikal', 'Mahe', 'Yanam'],
    czmpStatusNote:
      'Verify enclave-specific CZMP sheets (Puducherry, Karaikal, Mahe, Yanam) through PCZMA / DSTE Puducherry and NCSCM.',
    lastVerifiedDate: '2026-12-23',
    sources: [
      {
        label: 'Puducherry Coastal Zone Management Authority (PCZMA)',
        url: 'https://dste.py.gov.in/pczma/',
        role: 'UT CZMA Portal',
      },
      {
        label: 'NCSCM National CZMP Repository',
        url: 'https://czmp.ncscm.res.in/',
        role: 'National Technical Mapping',
      },
      {
        label: 'PARIVESH CRZ Clearance Tracker',
        url: 'https://parivesh.nic.in/',
        role: 'CRZ Clearance Applications & Orders',
      },
    ],
  },
  {
    id: 'other_coastal_or_islands',
    stateOrUt: 'Goa / Andaman & Nicobar / Lakshadweep / DNH & DD (National Portals)',
    sczmaName: 'Respective State/UT CZMA (GCZMA / ANCZMA / LDZCMA / DDCZMA) via MoEF&CC',
    districts: [
      'North Goa',
      'South Goa',
      'Andaman & Nicobar Islands (ICRZ)',
      'Lakshadweep Islands (ICRZ)',
      'Daman & Diu',
    ],
    czmpStatusNote:
      'Use national MoEF&CC, PARIVESH, NCSCM CZMP, and e-Gazette portals to verify approved CZMP/ICRZ plans and pending clearance notices for Goa and Island/Coastal Union Territories.',
    lastVerifiedDate: '2026-12-23',
    sources: [
      {
        label: 'Ministry of Environment, Forest and Climate Change (MoEF&CC)',
        url: 'https://moef.gov.in/',
        role: 'Central CRZ/ICRZ Policy & Approvals',
      },
      {
        label: 'PARIVESH CRZ / ICRZ Clearance Portal',
        url: 'https://parivesh.nic.in/',
        role: 'Clearance Dockets & Public Hearings',
      },
      {
        label: 'NCSCM National CZMP Repository',
        url: 'https://czmp.ncscm.res.in/',
        role: 'National CZMP & ICRZ Mapping',
      },
      {
        label: 'e-Gazette of India',
        url: 'https://egazette.gov.in/',
        role: 'Official Gazette Notifications',
      },
    ],
  },
]);

export const DOCUMENT_STAGES = Object.freeze([
  {
    id: 'draft_proposal',
    label: 'Draft Proposal / Public Consultation Notice',
    legalEffectBadge: 'NOT FINAL · NO NEW LEGAL PERMISSION OR OPERATIVE ZONING',
    isApprovedPlan: false,
    isFinalPermission: false,
    summary:
      'Covers Draft CZMP sheets published for public objections, proponent Form-I CRZ applications, EIA/CRZ public hearing notices, and pending SCZMA meeting agendas.',
    whatItMeansForResidents:
      'Does NOT authorise construction or replace existing operative CRZ classifications. It is the formal window to submit objections, inspect draft HTL/NDZ lines, and record community livelihood/ecological impacts.',
    verifyBeforeActing: [
      'Confirm the closing date, time, and submission address/portal for written objections.',
      'Check if a corrigendum extended the deadline or replaced the draft map sheet.',
      'Remember that the earlier approved CZMP remains operative until the draft receives final approval.',
    ],
  },
  {
    id: 'approved_plan',
    label: 'Approved Plan (MoEF&CC-Approved CZMP)',
    legalEffectBadge: 'OPERATIVE MACRO ZONING FRAMEWORK · NOT A BUILDING PERMIT',
    isApprovedPlan: true,
    isFinalPermission: false,
    summary:
      'A State/UT Coastal Zone Management Plan (CZMP) formally approved by MoEF&CC (check whether approved under CRZ 2019 or still under CRZ 2011).',
    whatItMeansForResidents:
      'Sets the macro CRZ zone categories (CRZ-IA/IB/II/IIIA/IIIB/IV) and HTL/NDZ reference lines across coastal grids, but is NOT an approval for any individual house, jetty, resort, or industrial facility.',
    verifyBeforeActing: [
      'Confirm whether the sheet is approved under CRZ 2019 or is an interim 2011 CZMP.',
      'Note the map scale (often 1:25,000); parcel boundaries need 1:4,000 cadastral superimposition.',
      'Individual projects still require prior CRZ clearance and/or local municipal/panchayat building sanction.',
    ],
  },
  {
    id: 'final_permission',
    label: 'Final Permission / Prior CRZ Clearance Order',
    legalEffectBadge: 'FINAL STATUTORY DECISION · CHECK CONDITIONS, OTHER NOCS & APPEALS',
    isApprovedPlan: true,
    isFinalPermission: true,
    summary:
      'A formal Prior CRZ Clearance order issued by MoEF&CC or the competent SCZMA, paired with required local Municipal/Panchayat development permission and SPCB Consent where applicable.',
    whatItMeansForResidents:
      'Represents a completed clearance decision for a specific activity/site, subject to stated conditions, validity period, and statutory appeal timelines (e.g., NGT under NGT Act, 2010).',
    verifyBeforeActing: [
      'Read specific & general conditions (mangrove protection, beach access, public utility buffers).',
      'Check whether local Town Planning / Municipal / Panchayat sanction and SPCB Consent are also granted.',
      'Check whether the order is under stay, modification, or appeal before NGT or a High Court.',
    ],
  },
  {
    id: 'corrigendum_superseded',
    label: 'Corrigendum / Superseded / Withdrawn Notice',
    legalEffectBadge: 'AMENDED OR SUPERSEDED · DO NOT RELY IN ISOLATION',
    isApprovedPlan: false,
    isFinalPermission: false,
    summary:
      'A notice that modifies survey numbers, hearing dates, map sheets, or withdraws/replaces an earlier draft notice or agenda item.',
    whatItMeansForResidents:
      'Never cite an older notice or expired deadline without reading the latest corrigendum or confirming whether the proposal was deferred or withdrawn.',
    verifyBeforeActing: [
      'Cross-check notice reference number against later corrigenda on the SCZMA/SPCB/PARIVESH portal.',
      'Verify revised hearing venue, language access, and extended comment deadlines.',
    ],
  },
]);

export const NOTICE_EXAMPLES = Object.freeze([
  {
    id: 'official-moefcc-crz-2019',
    title: 'CRZ Notification, 2019 — G.S.R. 37(E) (National Rules)',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    stage: 'approved_plan',
    jurisdiction: 'National (All Coastal States & UTs)',
    issuingAuthority: 'Ministry of Environment, Forest and Climate Change (MoEF&CC)',
    publicationDate: '2019-01-18',
    deadlineDate: null,
    lastVerifiedDate: '2026-12-23',
    sourceUrl: 'https://tnsczma.tn.gov.in/assets/images/2019crz-english.pdf',
    summary:
      'Primary central statutory notification defining CRZ-IA, CRZ-IB, CRZ-II, CRZ-IIIA, CRZ-IIIB, CRZ-IVA, CRZ-IVB, and clearance rules. Applies in full to a State/UT once its 2019 CZMP is approved by MoEF&CC.',
    distinctionNote:
      'Statutory Rule Framework — does not grant permission to any individual plot or project.',
  },
  {
    id: 'official-mh-czmp-approval-2023',
    title: 'MoEF&CC Approval Letter for Five Maharashtra Districts CZMP (2019 Norms)',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    stage: 'approved_plan',
    jurisdiction: 'Maharashtra (Mumbai City, Mumbai Suburban, Raigad, Ratnagiri, Sindhudurg)',
    issuingAuthority: 'MoEF&CC / MCZMA',
    publicationDate: '2023-08-25',
    deadlineDate: null,
    lastVerifiedDate: '2026-12-23',
    sourceUrl: 'https://mczma.gov.in/sites/default/files/MoEFCC%20CZMP%20Approval%20Letter%2025082023_3.pdf',
    summary:
      'Official MoEF&CC approval letter for updated CZMPs under CRZ Notification 2019 for five coastal districts of Maharashtra.',
    distinctionNote:
      'Approved Coastal Zone Management Plan — establishes zoning maps, NOT site-level building or jetty permission.',
  },
  {
    id: 'official-kerala-sop-2024',
    title: 'Kerala DoECC Standard Operating Procedure & CZMP 2019 Approval Record',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    stage: 'approved_plan',
    jurisdiction: 'Kerala (Coastal Districts)',
    issuingAuthority: 'Department of Environment & Climate Change, Kerala / KCZMA',
    publicationDate: '2024-10-16',
    deadlineDate: null,
    lastVerifiedDate: '2026-12-23',
    sourceUrl: 'https://envt.kerala.gov.in/wp-content/uploads/2025/02/SoP-CRZ-NOTIFICATION-2019-DOECC.pdf',
    summary:
      'Official Kerala DoECC procedure explaining application scrutiny under CRZ 2019 and citing the 16 October 2024 CZMP approval.',
    distinctionNote:
      'Approved Plan & Procedure Reference — individual proposals still require scrutiny by KCZMA / local authority.',
  },
  {
    id: 'demo-draft-czmp-consultation',
    title: '[Illustrative Demo] Draft Coastal Taluk CZMP Sheet Revision & Objection Notice',
    provenanceType: PROVENANCE_TYPES.ILLUSTRATIVE_DEMO,
    isIllustrativeDemo: true,
    stage: 'draft_proposal',
    jurisdiction: 'Illustrative Coastal Taluk (Sample Demo)',
    issuingAuthority: 'Sample State Coastal Zone Management Authority & Collectorate',
    publicationDate: '2026-11-15',
    deadlineDate: '2027-01-15',
    lastVerifiedDate: '2026-12-27',
    sourceUrl: 'https://czma-demo.gov.example/notices/draft-czmp-sheet-14',
    summary:
      'Synthetic demo notice inviting coastal residents and fisherfolk collectives to inspect draft 1:25,000 CRZ-IIIA/IB lines and submit factual boundary/livelihood objections before finalisation.',
    distinctionNote:
      'Draft Proposal Only — draft boundary lines have NO operative legal force yet; use the response checklist to submit observations before the cutoff.',
  },
  {
    id: 'demo-final-crz-clearance',
    title: '[Illustrative Demo] Prior CRZ Clearance Order with Mangrove & Access Conditions',
    provenanceType: PROVENANCE_TYPES.ILLUSTRATIVE_DEMO,
    isIllustrativeDemo: true,
    stage: 'final_permission',
    jurisdiction: 'Illustrative Coastal Harbour Cell (Sample Demo)',
    issuingAuthority: 'Sample MoEF&CC / SCZMA Clearance Order',
    publicationDate: '2026-12-01',
    deadlineDate: null,
    lastVerifiedDate: '2026-12-27',
    sourceUrl: 'https://parivesh-demo.nic.example/orders/crz-clearance-884',
    summary:
      'Synthetic demo showing a granted Prior CRZ Clearance stipulating a 50 m CRZ-IA mangrove buffer, unobstructed traditional boat landing corridor, and requirement to also obtain Municipal/SPCB consents.',
    distinctionNote:
      'Final CRZ Clearance Order — verify compliance conditions, concurrent local building permissions, and statutory appeal rights.',
  },
]);

export const PUBLIC_NOTICE_RESPONSE_CHECKLIST = Object.freeze([
  {
    id: 'chk_notice_authenticity',
    stepGroup: '1. Verify Notice & Stage',
    label: 'Confirm issuing authority, docket/notification number, and publication date',
    detail:
      'Verify whether the notice comes from MoEF&CC, SCZMA, SPCB (for public hearings), District Collector, or local municipality, and match it on the official HTTPS portal.',
  },
  {
    id: 'chk_stage_distinction',
    stepGroup: '1. Verify Notice & Stage',
    label: 'Classify whether the document is a Draft Proposal, Approved Plan, or Final Permission',
    detail:
      'Do not treat a proponent Form-I application, draft CZMP, or public hearing notice as a final permission or operative legal restriction.',
  },
  {
    id: 'chk_corrigenda_deadline',
    stepGroup: '1. Verify Notice & Stage',
    label: 'Check corrigenda, extended deadlines, timezone, and accepted filing modes',
    detail:
      'Note whether objections must be filed via PARIVESH/SCZMA portal, email, registered post, or in person at a public hearing, and check for extensions.',
  },
  {
    id: 'chk_czmp_version',
    stepGroup: '2. Check CRZ Map & Classification',
    label: 'Confirm whether 2019 CZMP or 2011 CZMP is currently approved for the district',
    detail:
      'A 50 m NDZ in CRZ-IIIA applies only after MoEF&CC approves the 2019 CZMP for that area; check the State approval letter and map sheet number.',
  },
  {
    id: 'chk_scale_survey_limits',
    stepGroup: '2. Check CRZ Map & Classification',
    label: 'Check map scale (1:25,000 vs 1:4,000 cadastral), HTL/LTL date, and mangrove/creek buffers',
    detail:
      'Record if a 1:25,000 map lacks survey numbers, omits recent coastal erosion, or misplots the 50 m mangrove buffer / 5 ppt tidal creek zone.',
  },
  {
    id: 'chk_revenue_cadastral',
    stepGroup: '3. Gather Non-Identifying Evidence',
    label: 'Obtain current official village cadastral map / RoR survey reference (redact personal IDs)',
    detail:
      'Compare village survey/plot boundaries against the CZMP sheet while keeping personal Aadhaar, phone, or bank details out of public comment files.',
  },
  {
    id: 'chk_livelihood_access',
    stepGroup: '3. Gather Non-Identifying Evidence',
    label: 'Document traditional beach access, boat landing, fish-drying yards, or common pathways',
    detail:
      'Note specific public coastal access routes, cyclone shelter paths, or artisanal fishing dependencies shown as blocked or omitted.',
  },
  {
    id: 'chk_ecology_drainage',
    stepGroup: '3. Gather Non-Identifying Evidence',
    label: 'Record observed ecological features or stormwater/tidal drainage impacts factually',
    detail:
      'Document observed mangroves, mudflats, sand dunes, turtle nesting stretches, or coastal drainage obstructions with observation dates.',
  },
  {
    id: 'chk_other_permissions',
    stepGroup: '4. Submit & Track Authority Review',
    label: 'Check whether project also requires SPCB Consent, EIA hearing, or local building sanction',
    detail:
      'Request clarity on whether CRZ clearance, SPCB public hearing, and local development permissions were separately obtained.',
  },
  {
    id: 'chk_acknowledgement_receipt',
    stepGroup: '4. Submit & Track Authority Review',
    label: 'Save dated acknowledgement receipt, hearing minutes reference, or RTI tracking number',
    detail:
      'Retain a stamped counter receipt, speed-post tracking, or portal confirmation ID for follow-up or appeal within statutory timelines.',
  },
]);

export const AUTHORITY_DIRECTORY = Object.freeze([
  {
    id: 'auth_moefcc',
    name: 'Ministry of Environment, Forest and Climate Change (MoEF&CC)',
    tier: 'Central',
    jurisdictionScope: 'All Coastal States & Union Territories',
    responsibilityCategory: 'Permitted Activity Clearance & Plan Approval',
    handlesActivities:
      'Issues CRZ notifications & amendments; grants final approval to State/UT CZMPs; decides Prior CRZ Clearances for Category A / CRZ-I / CRZ-IV projects and foreshore infrastructure above statutory thresholds.',
    handlesObjections:
      'Receives representations during central CRZ/CZMP rule consultations and reviews PARIVESH clearance objections forwarded with SCZMA/SPCB records.',
    portalUrl: 'https://moef.gov.in/',
    secondaryUrl: 'https://parivesh.nic.in/',
  },
  {
    id: 'auth_sczma',
    name: 'State / UT Coastal Zone Management Authorities (SCZMAs / UTCZMAs)',
    tier: 'State / UT',
    jurisdictionScope: 'Respective Coastal State / UT (MCZMA, KCZMA, TNSCZMA, GCZMA, OCZMA, KSCZMA, APCZMA, WBSCZMA, PCZMA, ANCZMA, LDZCMA)',
    responsibilityCategory: 'Permitted Activity Scrutiny, Objections & Violations',
    handlesActivities:
      'Scrutinises CRZ proposals in CRZ-II and CRZ-III; grants CRZ clearances where delegated under CRZ Notification 2019; recommends CRZ-I / CRZ-IV proposals to MoEF&CC.',
    handlesObjections:
      'Primary authority for reviewing CZMP classification objections, coastal violation complaints under Environment (Protection) Act 1986, and CRZ demarcation queries.',
    portalUrl: 'https://parivesh.nic.in/',
    secondaryUrl: 'https://mczma.gov.in/',
  },
  {
    id: 'auth_spcb',
    name: 'State Pollution Control Boards / Pollution Control Committees (SPCBs / PCCs)',
    tier: 'State / UT',
    jurisdictionScope: 'Coastal Districts in each State / UT (MPCB, KSPCB, TNPCB, GPCB, OSPCB, APPCB, WBPCB, PPCC)',
    responsibilityCategory: 'Public Hearing & Pollution Consent',
    handlesActivities:
      'Issues Consent to Establish (CTE) and Consent to Operate (CTO) under Water & Air Acts where applicable; does NOT replace SCZMA CRZ clearance.',
    handlesObjections:
      'Conducts statutory EIA/CRZ Public Hearings, records oral and written citizen objections verbatim, and transmits public-hearing minutes to MoEF&CC/SEIAA.',
    portalUrl: 'https://cpcb.nic.in/',
    secondaryUrl: 'https://mpcb.gov.in/',
  },
  {
    id: 'auth_dcmc',
    name: 'District Collector / District-Level CRZ Monitoring Committee (DLMC)',
    tier: 'District',
    jurisdictionScope: 'Each Coastal District',
    responsibilityCategory: 'Ground Inspection, Revenue Records & Local Enforcement',
    handlesActivities:
      'Provides revenue cadastral records (RoR / village survey maps), chairs public hearings, and verifies local traditional coastal community rights.',
    handlesObjections:
      'Inspects alleged illegal coastal reclamation, mangrove destruction, or NDZ encroachments on the ground and submits factual inspection reports to SCZMA.',
    portalUrl: 'https://moef.gov.in/',
    secondaryUrl: 'https://parivesh.nic.in/',
  },
  {
    id: 'auth_ulb_panchayat',
    name: 'Municipal Corporations / Urban Planning Authorities / Gram Panchayats',
    tier: 'Local',
    jurisdictionScope: 'Coastal Municipal Wards & Coastal Gram Panchayats',
    responsibilityCategory: 'Local Building Plan Sanction (Subject to CRZ)',
    handlesActivities:
      'Processes local building permissions and FSI/FAR checks in CRZ-II and permissible CRZ-III areas strictly subject to approved CZMP and prior CRZ clearance/NOC.',
    handlesObjections:
      'Displays local building/layout public notices and receives municipal/panchayat civic objections (cannot override CRZ Notification prohibitions).',
    portalUrl: 'https://moef.gov.in/',
    secondaryUrl: 'https://rtionline.gov.in/',
  },
  {
    id: 'auth_ncscm',
    name: 'National Centre for Sustainable Coastal Management (NCSCM)',
    tier: 'Technical Agency',
    jurisdictionScope: 'National Technical & CZMP Mapping Support',
    responsibilityCategory: 'Technical HTL/LTL & CZMP Mapping (Non-Permitting)',
    handlesActivities:
      'Prepares and verifies HTL, LTL, Hazard Line, and CZMP digital layers alongside other MoEF&CC-authorised agencies. Does NOT grant project clearances or building permits.',
    handlesObjections:
      'Provides technical mapping clarifications when requested by MoEF&CC or SCZMAs during CZMP review or demarcation disputes.',
    portalUrl: 'https://czmp.ncscm.res.in/',
    secondaryUrl: 'https://ncscm.res.in/',
  },
  {
    id: 'auth_ngt_rti',
    name: 'National Green Tribunal (NGT) & RTI Public Information Officers',
    tier: 'Appellate / Transparency',
    jurisdictionScope: 'National & Zonal Benches (Principal, Western, Southern, Eastern)',
    responsibilityCategory: 'Statutory Appeals & Record Disclosure',
    handlesActivities:
      'NGT adjudicates statutory appeals against granted CRZ clearances or directions and coastal environmental disputes (subject to statutory limitation periods under NGT Act, 2010).',
    handlesObjections:
      'Citizens can obtain certified copies of CRZ clearance minutes, cadastral overlays, and inspection reports via RTI Online / State PIOs prior to or alongside legal remedies.',
    portalUrl: 'https://greentribunal.gov.in/',
    secondaryUrl: 'https://rtionline.gov.in/',
  },
]);
