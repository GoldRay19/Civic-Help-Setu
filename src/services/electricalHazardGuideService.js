import {
  safeHttpUrl,
  safeTelHref,
  sanitizePlainText,
} from '../utils/safeContent';

export const GUIDE_VERSION = '2.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const STANDARD_REVIEW_DAYS = 180;
export const EMERGENCY_REVIEW_DAYS = 90;
export const STORAGE_KEY = 'chs_electrical_hazard_local_refs_v1';
export const MAX_LOCAL_REFERENCES = 25;

export const ELECTRICAL_HAZARDS = Object.freeze([
  {
    id: 'fallen-wire',
    label: 'Fallen or low-hanging electrical wire',
    plainLabel: 'Wire on the ground or hanging low',
    urgent: true,
    family: 'wire_line',
    instruction:
      'Stay well back and keep people, vehicles, and animals away. Treat every fallen or sagging wire as live. Do not touch, move, step over, or drive over it. Contact emergency and utility authorities immediately.',
    plainInstruction:
      'Stay far away. Even a quiet wire can kill. Do not touch or step over it. Call 112 and your power utility right away.',
  },
  {
    id: 'damaged-transformer',
    label: 'Damaged, leaking, open, or burning transformer',
    plainLabel: 'Broken, leaking, or burning transformer box',
    urgent: true,
    family: 'transformer',
    instruction:
      'Move well away and stay upwind of smoke or oil fumes. Do not approach, touch the enclosure, open doors, or attempt to extinguish electrical fires with water. Alert emergency and utility authorities immediately.',
    plainInstruction:
      'Move far back and away from smoke. Never open the box or throw water on it. Call 112 and your power utility right away.',
  },
  {
    id: 'exposed-wire',
    label: 'Exposed conductor or open junction box',
    plainLabel: 'Bare wire or open power box',
    urgent: true,
    family: 'exposed_equipment',
    instruction:
      'Do not touch it or allow others near it. Keep people and animals away from metal poles, gates, or fences nearby. Do not close doors or cover exposed cables yourself.',
    plainInstruction:
      'Keep away from bare wires and metal poles nearby. Do not try to shut the box or cover the wire. Contact emergency or power officials.',
  },
  {
    id: 'sparking',
    label: 'Sparking, smoking, or arcing equipment',
    plainLabel: 'Sparks, smoke, or buzzing flashes',
    urgent: true,
    family: 'arcing',
    instruction:
      'Move away immediately, warn others not to pass underneath, and contact emergency/utility channels. Do not investigate closely or stand under lines.',
    plainInstruction:
      'Step far back and warn passers-by. Do not walk closer to look. Call 112 and your power utility.',
  },
  {
    id: 'leaning-pole',
    label: 'Leaning, cracked, or fallen pole',
    plainLabel: 'Tilted, cracked, or fallen electric pole',
    urgent: true,
    family: 'pole_structure',
    instruction:
      'Keep outside the entire fall zone and clear of attached cables. Do not lean on, stabilize, tie, or climb the pole.',
    plainInstruction:
      'Stay farther back than the height of the pole. Do not hold, prop up, or climb it. Alert emergency and power officials.',
  },
  {
    id: 'waterlogged-equipment',
    label: 'Waterlogged electrical box or energised puddle',
    plainLabel: 'Power box or wires near standing water',
    urgent: true,
    family: 'water_shock',
    instruction:
      'Do not walk, wade, or drive into standing water near cables, feeder pillars, poles, or transformers. Keep others out of the area and contact emergency and utility channels.',
    plainInstruction:
      'Never step or drive into water near wires, poles, or boxes. Keep everyone out and call 112 or the power utility.',
  },
  {
    id: 'unsafe-installation',
    label: 'Other unsafe public electrical installation',
    plainLabel: 'Other broken or risky public power equipment',
    urgent: false,
    family: 'other',
    instruction:
      'Keep a safe distance and do not touch, open, test, or alter the asset. Use the relevant utility or local authority channel to report from afar.',
    plainInstruction:
      'Stay back and do not touch or test it. Report it to the power utility or local office from a safe spot.',
  },
]);

export const ASSET_OWNERSHIP_OPTIONS = Object.freeze([
  {
    id: 'unclear',
    label: 'Not sure who owns this asset (unclear ownership)',
    plainLabel: 'I am not sure which office owns it',
    summary:
      'Ownership is often split between the electricity distribution company (DISCOM), municipal body, highway agency, or railways. Do not approach the pole or box to read labels.',
    primaryChannelType: 'fallback_dual',
  },
  {
    id: 'discom_line_transformer',
    label: 'Overhead power line, feeder pillar, or distribution transformer',
    plainLabel: 'Street power line, feeder box, or transformer',
    summary:
      'Usually maintained by the local electricity distribution licensee (DISCOM). Confirm the active local operator on your state portal.',
    primaryChannelType: 'discom',
  },
  {
    id: 'municipal_streetlight',
    label: 'Municipal streetlight pole or ward park lamp',
    plainLabel: 'Streetlight pole or park lamp',
    summary:
      'Often maintained by the Urban Local Body (ULB) electrical wing, though its live power feed may belong to the DISCOM.',
    primaryChannelType: 'municipal',
  },
  {
    id: 'highway_corridor',
    label: 'State or National Highway lighting / corridor',
    plainLabel: 'Highway or flyover pole',
    summary:
      'May fall under PWD, NHAI, or a highway concessionaire rather than a municipal ward office.',
    primaryChannelType: 'highway',
  },
  {
    id: 'railway_traction',
    label: 'Railway line, crossing, or station electrical equipment',
    plainLabel: 'Train track, crossing, or station power gear',
    summary:
      'Traction and railway-premise lines carry high voltage and are managed by railway authorities. Stay well outside railway boundaries and call 112 for immediate danger.',
    primaryChannelType: 'railway',
  },
  {
    id: 'private_premises',
    label: 'Inside private building or meter room',
    plainLabel: 'Inside a private home, shop, or society',
    summary:
      'Internal wiring belongs to the building owner/licensed electrician; upstream supply/meter seal belongs to the DISCOM. Do not touch damaged equipment.',
    primaryChannelType: 'private',
  },
]);

export const LOCATION_PRECISION_MODES = Object.freeze([
  {
    id: 'broad_area',
    label: 'Broad area or locality only (recommended)',
    plainLabel: 'Neighbourhood or road name only',
    hint: 'Share a locality, ward, sector, or broad road stretch without a house number.',
  },
  {
    id: 'landmark',
    label: 'Approximate public landmark',
    plainLabel: 'Near a public landmark',
    hint: 'Example: "West side near main bus stand junction". Avoid flat or door numbers.',
  },
  {
    id: 'masked_grid',
    label: 'Coarse grid / masked coordinates',
    plainLabel: 'Hide exact GPS numbers',
    hint: 'If you paste decimal coordinates, they are rounded to ~1.1 km (2 decimal places).',
  },
]);

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'src-erss-112',
    title: 'Emergency Response Support System (ERSS — 112)',
    issuingAuthority: 'Ministry of Home Affairs, Government of India',
    jurisdiction: 'All India (Central framework, State PSAPs)',
    jurisdictionId: 'national',
    tier: 'emergency',
    cadence: 'emergency',
    url: 'https://112.gov.in/',
    publicationDate: null,
    lastVerifiedAt: '2026-12-30',
    effectiveDate: null,
    nextReviewDue: '2027-03-30',
    status: 'verified',
    helpline: '112',
    helplineNote:
      'Official pan-India unified emergency number (Police, Fire, Ambulance). Availability depends on local telecom/PSAP routing; confirm local backup if unavailable.',
    uncertaintyNote:
      'Publication date is not printed on the portal landing page. Response times are not stated or guaranteed by Civic Help Setu.',
    ownershipScope: 'Immediate life-safety emergency response across India.',
  },
  {
    id: 'src-powermin-rules',
    title: 'Ministry of Power — Rules Framed Under Electricity Act, 2003',
    issuingAuthority: 'Ministry of Power, Government of India',
    jurisdiction: 'All India (Electricity supply & consumer framework)',
    jurisdictionId: 'national',
    tier: 'central',
    cadence: 'emergency',
    url: 'https://powermin.gov.in/en/content/rules-framed-under-electricity-act-2003',
    publicationDate: null,
    lastVerifiedAt: '2026-12-30',
    effectiveDate: null,
    nextReviewDue: '2027-03-30',
    status: 'verified',
    helpline: '1912 (verify locally)',
    helplineNote:
      '1912 is commonly published as the electricity complaint short-code under the Electricity (Rights of Consumers) Rules framework, but state prefixes and operator coverage vary. Confirm on your state DISCOM website.',
    uncertaintyNote:
      'Repair and restoration timelines are set by each State Electricity Regulatory Commission (SERC) and are not verified here.',
    ownershipScope: 'Central policy framework for DISCOM call centres and consumer grievance forums.',
  },
  {
    id: 'src-cea-safety-2023',
    title: 'CEA (Measures relating to Safety and Electric Supply) Regulations, 2023 (PDF)',
    issuingAuthority: 'Central Electricity Authority (CEA)',
    jurisdiction: 'All India (Statutory safety regulations)',
    jurisdictionId: 'national',
    tier: 'central',
    cadence: 'standard',
    url: 'https://cea.nic.in/wp-content/uploads/regulations_cpt/2023/06/pdf_100_183_English-1.pdf',
    publicationDate: '2023-06',
    lastVerifiedAt: '2026-12-30',
    effectiveDate: null,
    nextReviewDue: '2027-06-28',
    status: 'verified',
    helpline: null,
    helplineNote: 'Regulatory PDF reference; not a fault-reporting helpline.',
    uncertaintyNote:
      'Check cea.nic.in for subsequent amendments and the exact gazette commencement date. Electrical work must only be done by licensed/authorised personnel.',
    ownershipScope: 'Public safety, clearance, earthing, and electrical accident reporting standards.',
  },
  {
    id: 'src-ndma-safety',
    title: 'National Disaster Management Authority (NDMA) — Public Safety Guidance',
    issuingAuthority: 'National Disaster Management Authority, Government of India',
    jurisdiction: 'All India (Storm, cyclone & disaster electrical safety)',
    jurisdictionId: 'national',
    tier: 'emergency',
    cadence: 'emergency',
    url: 'https://ndma.gov.in/',
    publicationDate: null,
    lastVerifiedAt: '2026-12-30',
    effectiveDate: null,
    nextReviewDue: '2027-03-30',
    status: 'verified',
    helpline: null,
    helplineNote: 'Guidance portal; call 112 for immediate life-safety emergencies.',
    uncertaintyNote:
      'Portal landing page does not display a single publication date. Specific advisories update during weather events.',
    ownershipScope: 'Keep-away safety precautions for fallen poles, loose wires, and severe weather.',
  },
  {
    id: 'src-indiacode',
    title: 'India Code — Electricity Act, 2003 (Central Acts Repository)',
    issuingAuthority: 'Legislative Department, Ministry of Law and Justice',
    jurisdiction: 'All India (Statutory text)',
    jurisdictionId: 'national',
    tier: 'central',
    cadence: 'standard',
    url: 'https://www.indiacode.nic.in/',
    publicationDate: '2003',
    lastVerifiedAt: '2026-12-25',
    effectiveDate: null,
    nextReviewDue: '2027-06-23',
    status: 'verified',
    helpline: null,
    helplineNote: 'Statutory archive only.',
    uncertaintyNote: 'Verify current state amendments and SERC regulations locally.',
    ownershipScope: 'Primary legal framework for electrical supply duties and grievance forums.',
  },
  {
    id: 'src-india-gov-states',
    title: 'National Portal of India — Official State and UT Websites Directory',
    issuingAuthority: 'National Informatics Centre (NIC)',
    jurisdiction: 'All India (State & UT portal directory)',
    jurisdictionId: 'national',
    tier: 'central',
    cadence: 'standard',
    url: 'https://www.india.gov.in/official-website-states-and-union-territories',
    publicationDate: null,
    lastVerifiedAt: '2026-12-25',
    effectiveDate: null,
    nextReviewDue: '2027-06-23',
    status: 'verified',
    helpline: null,
    helplineNote: 'Directory to locate official state energy departments, DISCOMs, and ULBs.',
    uncertaintyNote:
      'External state portal availability and links can change without notice.',
    ownershipScope: 'Official entry point when the local utility or municipal body is unknown.',
  },
  {
    id: 'src-pgportal',
    title: 'CPGRAMS — Centralised Public Grievance Redress and Monitoring System',
    issuingAuthority: 'Department of Administrative Reforms and Public Grievances (DARPG)',
    jurisdiction: 'All India (Non-emergency administrative escalation)',
    jurisdictionId: 'national',
    tier: 'central',
    cadence: 'standard',
    url: 'https://pgportal.gov.in/',
    publicationDate: null,
    lastVerifiedAt: '2026-12-25',
    effectiveDate: null,
    nextReviewDue: '2027-06-23',
    status: 'verified',
    helpline: null,
    helplineNote: 'Do NOT use CPGRAMS for live electrical emergencies — call 112 or your DISCOM first.',
    uncertaintyNote:
      'Forwarding to state utilities varies; response timelines are not guaranteed here.',
    ownershipScope: 'Follow-up escalation for unresolved administrative grievances only.',
  },
  {
    id: 'src-dl-mcd',
    title: 'Municipal Corporation of Delhi (MCD) Official Portal',
    issuingAuthority: 'Municipal Corporation of Delhi',
    jurisdiction: 'Delhi (MCD wards only — split ownership)',
    jurisdictionId: 'dl_delhi',
    tier: 'local_body',
    cadence: 'standard',
    url: 'https://mcdonline.nic.in/',
    publicationDate: null,
    lastVerifiedAt: '2026-12-25',
    effectiveDate: null,
    nextReviewDue: '2027-06-23',
    status: 'verified',
    helpline: null,
    helplineNote: 'Confirm active MCD zonal helpline and local DISCOM emergency line on official portals.',
    uncertaintyNote:
      'Road and lighting ownership in Delhi is split across MCD, PWD, NDMC, DDA, Cantonment Board, and NHAI; live distribution lines belong to local DISCOMs.',
    ownershipScope: 'Municipal ward assets only; does not replace DISCOM emergency isolation.',
  },
  {
    id: 'src-ka-bbmp',
    title: 'Bruhat Bengaluru Mahanagara Palike (BBMP) Official Portal',
    issuingAuthority: 'Bruhat Bengaluru Mahanagara Palike',
    jurisdiction: 'Karnataka — Bengaluru (BBMP limits)',
    jurisdictionId: 'ka_bengaluru',
    tier: 'local_body',
    cadence: 'standard',
    url: 'https://bbmp.gov.in/',
    publicationDate: null,
    lastVerifiedAt: '2026-12-25',
    effectiveDate: null,
    nextReviewDue: '2027-06-23',
    status: 'verified',
    helpline: null,
    helplineNote: 'Verify current BBMP ward helpline and local DISCOM fault line directly on official portals.',
    uncertaintyNote:
      'Power-supply lines and transformers require the electricity distribution utility, not municipal lighting staff.',
    ownershipScope: 'Municipal streetlight/ward infrastructure within BBMP limits.',
  },
  {
    id: 'src-wb-kmc',
    title: 'Kolkata Municipal Corporation (KMC) Official Portal',
    issuingAuthority: 'Kolkata Municipal Corporation',
    jurisdiction: 'West Bengal — Kolkata (KMC limits)',
    jurisdictionId: 'wb_kolkata',
    tier: 'local_body',
    cadence: 'standard',
    url: 'https://www.kmcgov.in/',
    publicationDate: null,
    lastVerifiedAt: '2026-12-25',
    effectiveDate: null,
    nextReviewDue: '2027-06-23',
    status: 'verified',
    helpline: null,
    helplineNote: 'Confirm active KMC lighting helpline and electricity licensee contact on official portals.',
    uncertaintyNote:
      'Flyovers, highways, or neighbouring municipalities fall outside KMC jurisdiction.',
    ownershipScope: 'KMC ward lighting; live grid faults require the authorised electricity licensee.',
  },
  {
    id: 'src-tn-gcc',
    title: 'Greater Chennai Corporation — Complaints Directory',
    issuingAuthority: 'Greater Chennai Corporation',
    jurisdiction: 'Tamil Nadu — Chennai (GCC limits)',
    jurisdictionId: 'tn_chennai',
    tier: 'local_body',
    cadence: 'standard',
    url: 'https://www.chennaicorporation.gov.in/gcc/complaints/',
    publicationDate: null,
    lastVerifiedAt: '2026-12-25',
    effectiveDate: null,
    nextReviewDue: '2027-06-23',
    status: 'unverified',
    helpline: null,
    helplineNote: 'Confirm current municipal and electricity utility emergency numbers on official portals.',
    uncertaintyNote:
      'Marked unverified for fault-class routing: directory covers municipal complaints, and live power-line ownership must be confirmed with the state electricity utility.',
    ownershipScope: 'Municipal complaints directory; SLA hours not verified here.',
  },
  {
    id: 'src-up-jansunwai',
    title: 'UP Jansunwai — Integrated Grievance Redressal Portal',
    issuingAuthority: 'Government of Uttar Pradesh',
    jurisdiction: 'Uttar Pradesh (State aggregator — conflict flagged)',
    jurisdictionId: 'up_state',
    tier: 'state',
    cadence: 'standard',
    url: 'https://jansunwai.up.nic.in/',
    publicationDate: null,
    lastVerifiedAt: '2026-12-25',
    effectiveDate: null,
    nextReviewDue: '2027-06-23',
    status: 'conflicting',
    helpline: null,
    helplineNote: 'Confirm direct ULB or local DISCOM emergency line for immediate electrical hazards.',
    uncertaintyNote:
      'Conflict flagged: Jansunwai aggregates non-emergency state grievances, whereas local DISCOM control rooms and urban bodies publish separate emergency channels. Do not rely solely on a web ticket for live wires.',
    ownershipScope: 'State grievance aggregator; not confirmed for urgent electrical isolation.',
  },
]);

export const JURISDICTION_PROFILES = Object.freeze([
  {
    id: 'national',
    label: 'All India / National emergency fallback',
    stateHint: 'Use when your city or DISCOM is not listed below',
    primaryAuthority: 'Emergency Response Support System (112) and Local DISCOM',
    sourceIds: ['src-erss-112', 'src-powermin-rules', 'src-cea-safety-2023', 'src-ndma-safety', 'src-india-gov-states'],
    escalationSourceIds: ['src-pgportal', 'src-indiacode'],
    uncertaintyNote:
      'No specific state DISCOM helpline is assumed. Call 112 for immediate danger and use the National Portal directory to verify your local electricity utility.',
  },
  {
    id: 'dl_delhi',
    label: 'Delhi (MCD — verify split road/DISCOM ownership)',
    stateHint: 'Delhi / NCT',
    primaryAuthority: 'Local Delhi DISCOM (live lines/transformers) or MCD (ward lighting)',
    sourceIds: ['src-erss-112', 'src-dl-mcd', 'src-powermin-rules', 'src-ndma-safety'],
    escalationSourceIds: ['src-pgportal', 'src-india-gov-states'],
    uncertaintyNote:
      'Ownership in Delhi is split across DISCOMs, MCD, PWD, NDMC, DDA, Cantonment Board, and NHAI. Confirm manually before filing follow-ups.',
  },
  {
    id: 'ka_bengaluru',
    label: 'Karnataka — Bengaluru (BBMP)',
    stateHint: 'Bengaluru / Karnataka',
    primaryAuthority: 'Local electricity utility (live lines/transformers) or BBMP (ward lighting)',
    sourceIds: ['src-erss-112', 'src-ka-bbmp', 'src-powermin-rules', 'src-ndma-safety'],
    escalationSourceIds: ['src-pgportal', 'src-india-gov-states'],
    uncertaintyNote:
      'No utility helpline number or repair SLA is published here unless officially verified and dated for the specific area.',
  },
  {
    id: 'wb_kolkata',
    label: 'West Bengal — Kolkata (KMC)',
    stateHint: 'Kolkata / West Bengal',
    primaryAuthority: 'Local electricity licensee (live lines/transformers) or KMC (ward lighting)',
    sourceIds: ['src-erss-112', 'src-wb-kmc', 'src-powermin-rules', 'src-ndma-safety'],
    escalationSourceIds: ['src-pgportal', 'src-india-gov-states'],
    uncertaintyNote:
      'Verify exact distribution licensee coverage on official state portals; do not assume one operator covers adjoining municipalities.',
  },
  {
    id: 'tn_chennai',
    label: 'Tamil Nadu — Chennai (GCC — unverified fault routing)',
    stateHint: 'Chennai / Tamil Nadu',
    primaryAuthority: 'State electricity utility (live lines) / GCC (municipal complaints)',
    sourceIds: ['src-erss-112', 'src-tn-gcc', 'src-powermin-rules', 'src-ndma-safety'],
    escalationSourceIds: ['src-pgportal', 'src-india-gov-states'],
    uncertaintyNote:
      'Municipal fault-routing status is marked unverified here; confirm the live electricity utility contact manually.',
  },
  {
    id: 'up_state',
    label: 'Uttar Pradesh (Jansunwai — conflicting channel note)',
    stateHint: 'Uttar Pradesh',
    primaryAuthority: 'Local DISCOM emergency line (live hazards) / ULB / UP Jansunwai',
    sourceIds: ['src-erss-112', 'src-up-jansunwai', 'src-powermin-rules', 'src-ndma-safety'],
    escalationSourceIds: ['src-pgportal', 'src-india-gov-states'],
    uncertaintyNote:
      'Conflict flagged between state portal ticket routing and urgent local DISCOM fault desks. Always prioritise 112 for immediate danger.',
  },
  {
    id: 'other_unavailable',
    label: 'Other State / UT / Rural area (directory unavailable locally)',
    stateHint: 'Not mapped in local catalog',
    primaryAuthority: 'Verify local DISCOM, Gram Panchayat, or Municipal Body manually',
    sourceIds: ['src-erss-112', 'src-india-gov-states', 'src-ndma-safety'],
    escalationSourceIds: ['src-powermin-rules', 'src-pgportal'],
    isFallbackUnavailable: true,
    uncertaintyNote:
      'No verified local utility or municipal record is stored for this region. Never substitute another city’s helpline or SLA.',
  },
]);

export const FOLLOW_UP_CHECKLIST = Object.freeze([
  {
    id: 'safety-distance',
    label: 'Confirm you and others are well outside the hazard zone before making a note.',
    plainLabel: 'Make sure everyone is far away before writing anything down.',
  },
  {
    id: 'official-docket',
    label: 'Ask the emergency or utility operator for an official complaint or docket number.',
    plainLabel: 'Ask the officer or helpline for a complaint number.',
  },
  {
    id: 'authority-name',
    label: 'Record which office or utility accepted the report (do not record staff personal details).',
    plainLabel: 'Write down the office name that took your report.',
  },
  {
    id: 'date-time',
    label: 'Note the date and time you called so you can quote it during follow-up.',
    plainLabel: 'Write down the date and time of your call.',
  },
  {
    id: 'local-check',
    label: 'Confirm expected follow-up steps directly with the utility — timelines vary by state and are not guaranteed here.',
    plainLabel: 'Ask the utility when to check back — timings differ in each area.',
  },
  {
    id: 'unresolved-escalate',
    label: 'If a non-emergency issue remains unresolved after utility follow-up, check the official state regulator (SERC), CGRF, or CPGRAMS.',
    plainLabel: 'If still unfixed later (and safe), check the electricity forum (CGRF) or official grievance portal.',
  },
]);

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'at', 'behind', 'beside', 'by', 'cross', 'for', 'from',
  'in', 'is', 'it', 'lane', 'main', 'near', 'next', 'no', 'of', 'on', 'opp',
  'opposite', 'or', 'rd', 'road', 'side', 'st', 'street', 'the', 'to', 'via',
]);

const EXACT_COORD_RE = /(-?\d{1,3}\.\d{3,})\s*[,;\s]\s*(-?\d{1,3}\.\d{3,})/g;
const PHONE_RE = /(?:\+91[\s-]?)?(?<!\d)[6-9]\d{4}[\s-]?\d{5}(?!\d)|(?<!\d)\d{3}[\s-]\d{3}[\s-]\d{4}(?!\d)/g;
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const AADHAAR_RE = /(?<!\d)\d{4}[\s-]?\d{4}[\s-]?\d{4}(?!\d)/g;
const PAN_RE = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;
const DOOR_NO_RE = /\b(?:house|h\.?\s*no\.?|flat|apt|apartment|door|d\.?\s*no\.?|plot|room)\s*(?:no\.?|number|#)?\s*[:#-]?\s*[A-Za-z0-9/-]+\b/gi;

function parseIsoDay(value) {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const date = new Date(`${trimmed}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function maskCoordinates(text) {
  const input = String(text || '');
  return input.replace(EXACT_COORD_RE, (_, latStr, lonStr) => {
    const lat = Number(latStr);
    const lon = Number(lonStr);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return '[coordinate removed]';
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return '[coordinate removed]';
    return `~${lat.toFixed(2)}, ${lon.toFixed(2)} (approx. 1.1 km grid)`;
  });
}

export function detectSensitivePersonalData(value) {
  const text = sanitizePlainText(value, { max: 1000, multiline: true });
  if (!text) return [];
  const findings = [];
  if (new RegExp(EXACT_COORD_RE.source, 'g').test(text)) {
    findings.push({
      type: 'precise_coordinates',
      label: 'Exact GPS coordinates detected; they will be rounded to ~1.1 km area.',
    });
  }
  if (new RegExp(AADHAAR_RE.source, 'g').test(text)) {
    findings.push({
      type: 'aadhaar_like',
      label: '12-digit ID-like number detected; remove identity numbers before preparing a summary.',
    });
  }
  if (new RegExp(PAN_RE.source, 'gi').test(text)) {
    findings.push({
      type: 'pan_like',
      label: 'PAN-like identifier detected; remove personal IDs.',
    });
  }
  if (new RegExp(PHONE_RE.source, 'g').test(text)) {
    findings.push({
      type: 'phone_number',
      label: 'Phone number detected; keep personal phone numbers out of public hazard summaries.',
    });
  }
  if (new RegExp(EMAIL_RE.source, 'g').test(text)) {
    findings.push({
      type: 'email',
      label: 'Email address detected; remove emails to protect personal data.',
    });
  }
  if (new RegExp(DOOR_NO_RE.source, 'gi').test(text)) {
    findings.push({
      type: 'door_number',
      label: 'House/flat/door number detected; use a broad area or public landmark instead.',
    });
  }
  return findings;
}

export function redactSensitivePersonalData(value) {
  let clean = sanitizePlainText(value, { max: 1000, multiline: true });
  if (!clean) return '';
  clean = maskCoordinates(clean);
  clean = clean.replace(EMAIL_RE, '[email removed]');
  clean = clean.replace(PAN_RE, '[ID removed]');
  clean = clean.replace(AADHAAR_RE, '[ID number removed]');
  clean = clean.replace(PHONE_RE, '[phone removed]');
  clean = clean.replace(DOOR_NO_RE, '[door number omitted]');
  return clean.replace(/\s+/g, ' ').trim();
}

export function normalizeHazardLocation(value) {
  return sanitizePlainText(value, { max: 160, multiline: false });
}

export function coarsenLocationText(value, precisionMode = 'broad_area') {
  const normalized = normalizeHazardLocation(value);
  if (!normalized) return '';
  let result = redactSensitivePersonalData(normalized);
  if (precisionMode === 'masked_grid') {
    result = maskCoordinates(result);
  }
  if (precisionMode === 'broad_area' && result.includes(',')) {
    const parts = result
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length > 2) {
      result = parts.slice(-2).join(', ');
    }
  }
  return sanitizePlainText(result, { max: 160, multiline: false });
}

export function normalizeHazardDescription(value) {
  return sanitizePlainText(value, { max: 500, multiline: true });
}

export function sanitizeHazardDescription(value) {
  return redactSensitivePersonalData(normalizeHazardDescription(value)).slice(0, 500);
}

export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'unavailable',
      label: 'Unavailable',
      ageDays: null,
      maxAgeDays: STANDARD_REVIEW_DAYS,
      reason: 'No official source record is available.',
    };
  }

  const maxAgeDays =
    source.cadence === 'emergency' ? EMERGENCY_REVIEW_DAYS : STANDARD_REVIEW_DAYS;

  if (source.status === 'unavailable') {
    return {
      status: 'unavailable',
      label: 'Unavailable',
      ageDays: null,
      maxAgeDays,
      reason: source.uncertaintyNote || 'This official source is currently unavailable or not recorded.',
    };
  }

  if (source.status === 'conflicting') {
    return {
      status: 'conflicting',
      label: 'Conflicting sources',
      ageDays: null,
      maxAgeDays,
      reason: source.uncertaintyNote || 'Official sources conflict on routing; confirm manually.',
    };
  }

  if (source.status === 'unverified') {
    return {
      status: 'unverified',
      label: 'Unverified',
      ageDays: null,
      maxAgeDays,
      reason: source.uncertaintyNote || 'Maintainer verification is still required before relying on this route.',
    };
  }

  const verifiedDay = parseIsoDay(source.lastVerifiedAt);
  const refDay = parseIsoDay(referenceDate) || parseIsoDay(DEFAULT_REFERENCE_DATE);
  if (!verifiedDay || !refDay) {
    return {
      status: 'unverified',
      label: 'Review date missing',
      ageDays: null,
      maxAgeDays,
      reason: 'Verification date is missing or invalid; treat guidance as needing manual review.',
    };
  }

  const ageDays = Math.floor((refDay.getTime() - verifiedDay.getTime()) / (1000 * 60 * 60 * 24));
  if (ageDays < 0) {
    return {
      status: 'verified',
      label: 'Verified',
      ageDays: 0,
      maxAgeDays,
      reason: 'Verification date is recorded on or after the reference date.',
    };
  }

  if (ageDays > maxAgeDays) {
    return {
      status: 'stale',
      label: 'Stale — re-verify',
      ageDays,
      maxAgeDays,
      reason: `Last verified ${ageDays} days ago, exceeding the ${maxAgeDays}-day review policy for ${source.cadence === 'emergency' ? 'emergency' : 'standard'} guidance.`,
    };
  }

  return {
    status: 'verified',
    label: 'Verified',
    ageDays,
    maxAgeDays,
    reason: `Last verified ${ageDays} days ago (within ${maxAgeDays}-day review policy).`,
  };
}

export function validateContactChannel(channel, failedUrls = new Set()) {
  if (!channel || typeof channel !== 'object') {
    return {
      ok: false,
      status: 'missing',
      href: '',
      displayValue: 'Not recorded',
      fallbackMessage:
        'Official contact record is missing. Call 112 for immediate danger or check the National Portal state directory.',
      manualCheckUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    };
  }

  const failedSet = failedUrls instanceof Set ? failedUrls : new Set(Array.isArray(failedUrls) ? failedUrls : []);
  const rawValue = typeof channel.url === 'string' ? channel.url.trim() : '';

  if (channel.type === 'tel') {
    const telHref = safeTelHref(channel.value || rawValue);
    if (!telHref) {
      return {
        ok: false,
        status: 'invalid_url',
        href: '',
        displayValue: sanitizePlainText(channel.value || '', { max: 40, multiline: false }) || 'Unavailable',
        fallbackMessage:
          'Phone link could not be validated. Dial 112 manually from a safe location if there is immediate danger.',
        manualCheckUrl: 'https://112.gov.in/',
      };
    }
    if (failedSet.has(telHref) || failedSet.has(channel.value)) {
      return {
        ok: false,
        status: 'failed_runtime',
        href: '',
        displayValue: sanitizePlainText(channel.value || '', { max: 40, multiline: false }),
        fallbackMessage:
          'Direct dial link failed on this device. Enter the number manually or call 112 from a working phone.',
        manualCheckUrl: 'https://112.gov.in/',
      };
    }
    return {
      ok: true,
      status: 'ready',
      href: telHref,
      displayValue: sanitizePlainText(channel.value || '', { max: 40, multiline: false }),
      fallbackMessage: '',
      manualCheckUrl: 'https://112.gov.in/',
    };
  }

  if (!rawValue) {
    return {
      ok: false,
      status: 'missing',
      href: '',
      displayValue: 'Official URL not recorded',
      fallbackMessage:
        'No official portal URL is recorded for this channel. Use the National Portal directory manually and call 112 for immediate danger.',
      manualCheckUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    };
  }

  const safeUrl = safeHttpUrl(rawValue);
  if (!safeUrl) {
    return {
      ok: false,
      status: 'invalid_url',
      href: '',
      displayValue: sanitizePlainText(rawValue, { max: 200, multiline: false }),
      fallbackMessage:
        'Contact link was blocked because its URL format is invalid or unsafe. Verify manually on india.gov.in.',
      manualCheckUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    };
  }

  if (!safeUrl.startsWith('https://')) {
    return {
      ok: false,
      status: 'insecure_protocol',
      href: '',
      displayValue: safeUrl,
      fallbackMessage:
        'Only HTTPS official links are opened directly. Verify the secure official site manually via india.gov.in.',
      manualCheckUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    };
  }

  if (failedSet.has(rawValue) || failedSet.has(safeUrl)) {
    return {
      ok: false,
      status: 'failed_runtime',
      href: '',
      displayValue: safeUrl,
      fallbackMessage:
        'This official link was flagged as failing or unreachable. Copy the URL to try later, use the state portal directory, or call 112 for immediate danger.',
      manualCheckUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    };
  }

  return {
    ok: true,
    status: 'ready',
    href: safeUrl,
    displayValue: safeUrl,
    fallbackMessage: '',
    manualCheckUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
  };
}

export function matchJurisdictionFromQuery(query = '') {
  const clean = normalizeHazardLocation(query).toLowerCase();
  if (!clean) return { status: 'none', matches: [] };
  const matches = JURISDICTION_PROFILES.filter((profile) => {
    if (profile.id === 'national' || profile.id === 'other_unavailable') return false;
    const hay = `${profile.label} ${profile.stateHint}`.toLowerCase();
    return hay.includes(clean) || clean.split(/\s+/).some((tok) => tok.length >= 4 && hay.includes(tok));
  });
  if (matches.length === 1) return { status: 'exact', matches };
  if (matches.length > 1) return { status: 'partial', matches };
  return { status: 'unknown', matches: [] };
}

export function resolveAuthorityRoute({
  hazardId,
  jurisdictionId = 'national',
  ownershipId = 'unclear',
  sources = OFFICIAL_SOURCES,
  referenceDate = DEFAULT_REFERENCE_DATE,
  failedUrls = new Set(),
} = {}) {
  const hazard = ELECTRICAL_HAZARDS.find((item) => item.id === hazardId) || null;
  const jurisdiction =
    JURISDICTION_PROFILES.find((item) => item.id === jurisdictionId) ||
    JURISDICTION_PROFILES.find((item) => item.id === 'other_unavailable');
  const ownership =
    ASSET_OWNERSHIP_OPTIONS.find((item) => item.id === ownershipId) ||
    ASSET_OWNERSHIP_OPTIONS[0];

  const sourceList = Array.isArray(sources) ? sources : [];
  const sourceMap = new Map(sourceList.map((src) => [src.id, src]));

  const enrichSource = (source) => {
    if (!source) return null;
    const freshness = evaluateSourceFreshness(source, referenceDate);
    const linkCheck = validateContactChannel({ type: 'url', url: source.url }, failedUrls);
    return {
      ...source,
      freshness,
      linkCheck,
    };
  };

  const primarySources = (jurisdiction?.sourceIds || [])
    .map((id) => enrichSource(sourceMap.get(id)))
    .filter(Boolean);
  const escalationSources = (jurisdiction?.escalationSourceIds || [])
    .map((id) => enrichSource(sourceMap.get(id)))
    .filter(Boolean);

  const ownershipUnclear = ownership.id === 'unclear';
  const hasUnavailableSource =
    Boolean(jurisdiction?.isFallbackUnavailable) ||
    primarySources.length === 0 ||
    primarySources.some((src) => src.freshness.status === 'unavailable' || !src.linkCheck.ok);
  const hasStaleSource = primarySources.some((src) => src.freshness.status === 'stale');
  const hasConflictingSource = primarySources.some((src) => src.freshness.status === 'conflicting');
  const hasUnverifiedSource = primarySources.some((src) => src.freshness.status === 'unverified');

  const routeGuidance = [];
  if (hazard?.urgent || ownership.id === 'railway_traction') {
    routeGuidance.push(
      'Immediate danger first: call 112 from a safe distance before preparing follow-up notes.'
    );
  }
  if (ownershipUnclear) {
    routeGuidance.push(
      'Asset ownership is unclear. Do not approach poles, cables, or boxes to read stickers or stencils. Contact 112 for live danger and verify between the local DISCOM and municipal body using official directories.'
    );
  } else {
    routeGuidance.push(ownership.summary);
  }
  if (hasConflictingSource) {
    routeGuidance.push(
      'Conflicting official routing records exist for this region. Do not rely solely on a web ticket for urgent hazards.'
    );
  }
  if (hasStaleSource) {
    routeGuidance.push(
      'At least one source record exceeds the review policy window and must be re-verified manually before relying on it.'
    );
  }
  if (hasUnavailableSource) {
    routeGuidance.push(
      'Some regional or contact sources are unavailable or could not be opened. Fallback guidance remains active: keep away, call 112 for emergencies, and verify contacts manually on india.gov.in.'
    );
  }

  return {
    hazard,
    jurisdiction,
    ownership,
    ownershipUnclear,
    hasUnavailableSource,
    hasStaleSource,
    hasConflictingSource,
    hasUnverifiedSource,
    primarySources,
    escalationSources,
    routeGuidance,
    emergencyChannel: {
      label: 'Emergency Response Support System (112)',
      ...validateContactChannel({ type: 'tel', value: '112' }, failedUrls),
      jurisdiction: 'All India',
      note: 'Confirm local connectivity; no dispatch or response time is guaranteed by Civic Help Setu.',
    },
  };
}

function tokenizeLocation(text) {
  return new Set(
    String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((tok) => tok.length >= 3 && !STOP_WORDS.has(tok))
  );
}

function jaccardSimilarity(setA, setB) {
  if (setA.size === 0 || setB.size === 0) return 0;
  let overlap = 0;
  for (const item of setA) {
    if (setB.has(item)) overlap += 1;
  }
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 0 : overlap / union;
}

export function findPotentialDuplicates(candidate, existingReports = []) {
  if (!candidate || !Array.isArray(existingReports) || existingReports.length === 0) {
    return [];
  }
  const candidateLoc = coarsenLocationText(candidate.location, candidate.precisionMode || 'broad_area');
  const candidateTokens = tokenizeLocation(candidateLoc);
  if (candidateTokens.size === 0) return [];

  const matches = [];
  for (const entry of existingReports) {
    if (!entry || entry.id === candidate.id) continue;
    if (candidate.jurisdictionId && entry.jurisdictionId && candidate.jurisdictionId !== entry.jurisdictionId) {
      continue;
    }
    const entryTokens = tokenizeLocation(entry.location);
    const similarity = jaccardSimilarity(candidateTokens, entryTokens);
    const sameCategory = candidate.hazardId && entry.hazardId === candidate.hazardId;
    if (sameCategory && similarity >= 0.5) {
      matches.push({
        referenceId: entry.referenceId,
        hazardLabel: entry.hazardLabel,
        location: entry.location,
        matchType: 'possible_duplicate',
        similarity: Number(similarity.toFixed(2)),
        guidance:
          'This matches the same hazard type and approximate area as an existing local note. Refer to the earlier reference with the utility instead of sending duplicate urgent tickets — or continue separately if this is a second distinct hazard.',
      });
    } else if (!sameCategory && similarity >= 0.6) {
      matches.push({
        referenceId: entry.referenceId,
        hazardLabel: entry.hazardLabel,
        location: entry.location,
        matchType: 'related_nearby',
        similarity: Number(similarity.toFixed(2)),
        guidance:
          'Another hazard note exists in a very similar broad area. Mention both together if they appear related, keeping a safe distance.',
      });
    }
  }
  return matches.sort((a, b) => b.similarity - a.similarity);
}

export function validateHazardSubmission({ hazardId, location, description }) {
  const errors = {};
  const hazard = ELECTRICAL_HAZARDS.find((item) => item.id === hazardId);
  if (!hazard) {
    errors.hazardId = 'Select a hazard category first.';
  }
  const cleanLocation = normalizeHazardLocation(location);
  if (!cleanLocation || cleanLocation.length < 3) {
    errors.location = 'Provide an approximate location (at least 3 characters) without a full address or identifying detail.';
  }
  const piiWarnings = [
    ...detectSensitivePersonalData(location),
    ...detectSensitivePersonalData(description),
  ];
  const uniqueWarnings = Array.from(
    new Map(piiWarnings.map((item) => [item.type, item])).values()
  );
  return {
    valid: Object.keys(errors).length === 0,
    errors,
    piiWarnings: uniqueWarnings,
  };
}

export function generateLocalReferenceId(seed) {
  if (typeof seed === 'string' && seed.trim()) {
    let hash = 0;
    for (let i = 0; i < seed.length; i += 1) {
      hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
    }
    return `LOCAL-EH-${hash.toString(36).toUpperCase().padStart(6, '0').slice(0, 6)}`;
  }
  const token = Math.floor(100000 + Math.random() * 900000).toString(36).toUpperCase().padStart(5, '0');
  const suffix = Date.now().toString(36).slice(-2).toUpperCase();
  return `LOCAL-EH-${token}${suffix}`.slice(0, 15);
}

export function buildHazardSummary({
  hazardId,
  location,
  description,
  jurisdictionId = 'national',
  ownershipId = 'unclear',
  precisionMode = 'broad_area',
  localReferenceId = '',
  duplicateOfRef = '',
}) {
  const hazard = ELECTRICAL_HAZARDS.find((item) => item.id === hazardId);
  if (!hazard) return null;
  const jurisdiction = JURISDICTION_PROFILES.find((item) => item.id === jurisdictionId);
  const ownership = ASSET_OWNERSHIP_OPTIONS.find((item) => item.id === ownershipId);
  const safeLocation = coarsenLocationText(location, precisionMode) || 'Not provided';
  const safeDescription = sanitizeHazardDescription(description) || 'Not provided';
  const lines = [
    `Hazard: ${hazard.label}`,
    `Urgency guidance: ${hazard.urgent ? 'Urgent life-safety hazard — call 112 and utility first' : 'Report safely from a distance'}`,
    `Jurisdiction: ${jurisdiction ? jurisdiction.label : 'Unlisted / verify manually'}`,
    `Asset ownership: ${ownership ? ownership.label : 'Unclear — confirm with utility and local body'}`,
    `Approximate location (${precisionMode}): ${safeLocation}`,
    `Safe-distance description: ${safeDescription}`,
  ];
  if (localReferenceId) {
    lines.push(`Local note ID (NOT an official docket): ${sanitizePlainText(localReferenceId, { max: 32, multiline: false })}`);
  }
  if (duplicateOfRef) {
    lines.push(`Possible related local note: ${sanitizePlainText(duplicateOfRef, { max: 32, multiline: false })}`);
  }
  lines.push('Safety note: No close-up photo, inspection, touching, or repair was requested.');
  lines.push('Status: Civic Help Setu is not dispatching responders and has not transmitted this report.');
  return lines.join('\n');
}

export function buildFollowUpReference({
  hazardId,
  location,
  description,
  jurisdictionId = 'national',
  ownershipId = 'unclear',
  precisionMode = 'broad_area',
  duplicateOfRef = '',
  keepSeparateConfirmed = false,
  createdAt = DEFAULT_REFERENCE_DATE,
  seed,
}) {
  const hazard = ELECTRICAL_HAZARDS.find((item) => item.id === hazardId);
  if (!hazard) return null;
  const safeLocation = coarsenLocationText(location, precisionMode);
  const referenceId = generateLocalReferenceId(seed);
  return {
    id: referenceId,
    referenceId,
    hazardId: hazard.id,
    hazardLabel: hazard.label,
    urgent: hazard.urgent,
    jurisdictionId,
    ownershipId,
    precisionMode,
    location: safeLocation,
    description: sanitizeHazardDescription(description),
    officialDocketNumber: '',
    authorityContacted: '',
    status: 'draft_local',
    duplicateOfRef: sanitizePlainText(duplicateOfRef, { max: 32, multiline: false }),
    keepSeparateConfirmed: Boolean(keepSeparateConfirmed),
    createdAt: parseIsoDay(createdAt) ? createdAt : DEFAULT_REFERENCE_DATE,
    isLocalOnly: true,
  };
}

export function createSafeAuditNote({ action, sourceId = '', previousStatus = '', nextStatus = '', timestamp = DEFAULT_REFERENCE_DATE }) {
  return {
    action: sanitizePlainText(action, { max: 60, multiline: false }),
    sourceId: sanitizePlainText(sourceId, { max: 60, multiline: false }),
    previousStatus: sanitizePlainText(previousStatus, { max: 30, multiline: false }),
    nextStatus: sanitizePlainText(nextStatus, { max: 30, multiline: false }),
    timestamp: parseIsoDay(timestamp) ? timestamp : DEFAULT_REFERENCE_DATE,
  };
}

function sanitizeStoredReference(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const hazard = ELECTRICAL_HAZARDS.find((item) => item.id === raw.hazardId);
  if (!hazard) return null;
  const referenceId = sanitizePlainText(raw.referenceId, { max: 32, multiline: false });
  if (!referenceId.startsWith('LOCAL-EH-')) return null;
  const precisionMode = LOCATION_PRECISION_MODES.some((item) => item.id === raw.precisionMode)
    ? raw.precisionMode
    : 'broad_area';
  return {
    id: referenceId,
    referenceId,
    hazardId: hazard.id,
    hazardLabel: hazard.label,
    urgent: hazard.urgent,
    jurisdictionId: JURISDICTION_PROFILES.some((item) => item.id === raw.jurisdictionId)
      ? raw.jurisdictionId
      : 'national',
    ownershipId: ASSET_OWNERSHIP_OPTIONS.some((item) => item.id === raw.ownershipId)
      ? raw.ownershipId
      : 'unclear',
    precisionMode,
    location: coarsenLocationText(raw.location, precisionMode),
    description: sanitizeHazardDescription(raw.description),
    officialDocketNumber: sanitizePlainText(raw.officialDocketNumber, { max: 48, multiline: false }),
    authorityContacted: sanitizePlainText(raw.authorityContacted, { max: 120, multiline: false }),
    status: ['draft_local', 'reported_externally', 'closed_locally'].includes(raw.status)
      ? raw.status
      : 'draft_local',
    duplicateOfRef: sanitizePlainText(raw.duplicateOfRef, { max: 32, multiline: false }),
    keepSeparateConfirmed: Boolean(raw.keepSeparateConfirmed),
    createdAt: parseIsoDay(raw.createdAt) ? raw.createdAt : DEFAULT_REFERENCE_DATE,
    isLocalOnly: true,
  };
}

export function loadSavedReferences() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { items: [], optedIn: false, error: null };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { items: [], optedIn: false, error: null };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.items)) {
      return { items: [], optedIn: false, error: 'Saved local references could not be read.' };
    }
    const items = parsed.items
      .map(sanitizeStoredReference)
      .filter(Boolean)
      .slice(0, MAX_LOCAL_REFERENCES);
    return { items, optedIn: Boolean(parsed.optedIn), error: null };
  } catch {
    return { items: [], optedIn: false, error: 'Local storage is unavailable in this browser.' };
  }
}

export function saveReferences(items, optedIn = true) {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { saved: false, error: 'Local storage is unavailable outside the browser.' };
  }
  if (!optedIn) {
    return { saved: false, error: null };
  }
  try {
    const safeItems = (Array.isArray(items) ? items : [])
      .map(sanitizeStoredReference)
      .filter(Boolean)
      .slice(0, MAX_LOCAL_REFERENCES);
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: 1, optedIn: true, items: safeItems })
    );
    return { saved: true, error: null };
  } catch {
    return { saved: false, error: 'Could not save notes locally (storage blocked or full). Notes remain in memory for this tab.' };
  }
}

export function clearSavedReferences() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { cleared: true };
  }
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    return { cleared: true };
  } catch {
    return { cleared: false };
  }
}
