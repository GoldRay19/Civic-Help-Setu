/**
 * @file catalog.js
 * @description Verified authoritative government portal directory, fee-date
 * context, plain-language guidance steps, and charge classifications for the
 * Public Cremation Service Fee Disclosure & Receipt Grievance Navigator (#7896).
 *
 * Honesty & source-grounding rules:
 *  - Every source URL uses HTTPS and belongs strictly to an official .gov.in or
 *    .nic.in domain.
 *  - No rupee fee figures are fabricated or copied from unverified secondary
 *    sources. Where a current primary municipal tariff PDF has not been verified
 *    in this catalog, `publishedFeeAmount` is explicitly `null` and
 *    `feeVerified` is `false`.
 *  - Outdated, conflicting, and unavailable schedules are surfaced explicitly so
 *    residents know to verify rates directly with the local authority.
 */

export const GUIDE_METADATA = Object.freeze({
  issueRef: '#7896',
  title: 'Public Cremation Service Fee Disclosure & Receipt Grievance Navigator',
  referenceDate: '2026-12-30',
  staleThresholdDays: 180,
});

export const SAFEGUARD_NOTICES = Object.freeze({
  notGovernmentApp:
    'Independent civic preparation guide — this tool is not a government portal, does not collect payments, and does not submit complaints on your behalf.',
  noUnverifiedRates:
    'This guide never displays unverified or estimated cremation fee amounts. Official rates change by municipal resolution, facility type, and date; always verify the current rate board or published schedule directly with the managing authority.',
  noGuarantees:
    'Preparing a complaint note does not guarantee a refund, penalty, or fixed resolution timeline. Final verification and action depend on the competent municipal or grievance authority.',
  privacyFirst:
    'Do not enter names of deceased persons, family members, Aadhaar/PAN numbers, phone numbers, email addresses, bank account details, or OTPs. Notes stay in memory on this page only and are not saved to any server.',
});

export const FRESHNESS_STATUS_META = Object.freeze({
  verified: {
    id: 'verified',
    label: 'Source verified',
    shortLabel: 'Verified portal',
    description:
      'Official government portal link verified within the review window. Still confirm current facility-specific fees directly on the rate board or published notice.',
  },
  outdated: {
    id: 'outdated',
    label: 'Outdated — re-verify',
    shortLabel: 'Outdated',
    description:
      'Last verification is older than the 180-day review window or marked stale. Check the official portal directly before relying on it.',
  },
  conflict: {
    id: 'conflict',
    label: 'Conflicting notices',
    shortLabel: 'Conflict',
    description:
      'Conflicting notices have been flagged between older listings and local circulars. Confirm the active tariff in writing with the zonal office.',
  },
  unavailable: {
    id: 'unavailable',
    label: 'Schedule unavailable',
    shortLabel: 'Unavailable',
    description:
      'A city- or facility-specific fee schedule is not indexed here. Use the verified state or national fallback directory to locate the local office.',
  },
  unverified: {
    id: 'unverified',
    label: 'Unverified',
    shortLabel: 'Unverified',
    description:
      'Verification date or source details are missing or invalid. Do not treat this entry as an authoritative fee source.',
  },
});

export const AUTHORITY_TIERS = Object.freeze({
  local_body: 'Municipal / Local Body',
  state: 'State / UT Government',
  cantonment: 'Cantonment Board',
  rural: 'Rural / Gram Panchayat',
  central: 'National Directory / Escalation',
});

export const GUIDE_STEPS = Object.freeze([
  {
    step: 1,
    title: 'Identify the managing authority',
    detail:
      'Confirm whether the cremation ground is run by a municipal corporation, municipality, cantonment board, gram panchayat, or a trust/NGO operating under civic authorization. Fee rules and grievance desks depend on this boundary.',
  },
  {
    step: 2,
    title: 'Check the official published schedule and date',
    detail:
      'Open the official .gov.in or .nic.in portal below or read the physical rate board at the facility gate. Note the schedule effective date and facility type (electric, CNG/PNG, or wood pyre) before comparing charges.',
  },
  {
    step: 3,
    title: 'Separate statutory fees, optional add-ons, and donations',
    detail:
      'Ask for an itemized official receipt showing each charge separately. Voluntary donations and optional ritual items should not be bundled with core municipal charges or presented as compulsory without a written rule.',
  },
  {
    step: 4,
    title: 'Prepare a privacy-safe complaint note',
    detail:
      'Record only factual details needed for review: municipality/ward, facility name, service date, amount charged, receipt status, and any unexplained items. Leave out unnecessary IDs, family names, and contact secrets.',
  },
  {
    step: 5,
    title: 'Submit through the official grievance channel',
    detail:
      'Copy or download your draft and submit it through the municipal grievance desk or state/central portal (such as CPGRAMS for escalated public-authority complaints). Keep the grievance registration number issued by the portal.',
  },
]);

export const CHARGE_TYPES = Object.freeze([
  {
    id: 'statutory_fee',
    label: 'Core municipal / statutory fee',
    expectation: 'Should match the currently effective published schedule for that facility type.',
    askFor: 'An official numbered receipt (printed or digital) listing the service category and amount.',
  },
  {
    id: 'optional_service',
    label: 'Optional service or fuel add-on',
    expectation: 'Applies only if requested or authorised under local rules (e.g., extra fuel, hearse, or ritual assistance).',
    askFor: 'Written line-item description showing quantity/unit and whether the charge is optional.',
  },
  {
    id: 'voluntary_donation',
    label: 'Voluntary donation / trust contribution',
    expectation: 'Purely voluntary unless a current municipal notification states otherwise.',
    askFor: 'Confirmation in writing if staff describe a donation as mandatory, plus a separate donation receipt if freely given.',
  },
  {
    id: 'unexplained_charge',
    label: 'Unexplained or unitemized charge',
    expectation: 'Cannot be labelled lawful or unlawful without checking the current applicable municipal order.',
    askFor: 'Written reference to the municipal circular, resolution number, or rate-board entry authorising that amount.',
  },
]);

export const ISSUE_TYPES = Object.freeze([
  {
    id: 'missing_receipt',
    label: 'No receipt issued for payment',
    guidance:
      'Request an official numbered receipt showing date, facility, service type, and amount paid.',
  },
  {
    id: 'informal_slip',
    label: 'Handwritten or informal slip instead of official receipt',
    guidance:
      'Ask the zonal office to confirm whether the slip matches an authorised municipal receipt series.',
  },
  {
    id: 'unitemized_bundle',
    label: 'Bundled total without line-item breakdown',
    guidance:
      'Request an itemized breakup separating core facility fee, fuel/consumables, optional services, and any donations.',
  },
  {
    id: 'unexplained_extra',
    label: 'Unexplained or additional charge requested',
    guidance:
      'Ask for the active municipal rate-board notice or circular effective on the service date.',
  },
  {
    id: 'donation_presented_mandatory',
    label: 'Voluntary donation described as compulsory',
    guidance:
      'Note the exact wording used and ask the authority to clarify whether the contribution is mandatory under local rules.',
  },
  {
    id: 'outdated_tariff',
    label: 'Possible outdated rate board or superseded tariff',
    guidance:
      'Compare the effective date shown at the gate with the latest circular on the official municipal portal.',
  },
]);

export const RECEIPT_STATUS_OPTIONS = Object.freeze([
  { id: 'none', label: 'No receipt received' },
  { id: 'informal_slip', label: 'Handwritten / plain slip only' },
  { id: 'unitemized_official', label: 'Official receipt, but total is not itemized' },
  { id: 'itemized_official', label: 'Itemized official receipt received' },
]);

export const FACILITY_TYPES = Object.freeze([
  { id: 'electric', label: 'Electric crematorium' },
  { id: 'cng_png', label: 'CNG / PNG crematorium' },
  { id: 'wood_pyre', label: 'Traditional wood cremation ground' },
  { id: 'composite_or_unsure', label: 'Composite facility / unsure' },
]);

export const NATIONAL_FALLBACK_SOURCES = Object.freeze([
  {
    id: 'src_pgportal',
    title: 'CPGRAMS — Centralised Public Grievance Redress & Monitoring System',
    agency: 'DARPG, Government of India',
    url: 'https://pgportal.gov.in/',
    jurisdictionLabel: 'National (India) · Escalation portal',
    lastVerifiedAt: '2026-11-18',
    status: 'verified',
    note: 'Secondary escalation channel for unresolved grievances involving public authorities. Municipal matters are generally forwarded to the concerned state/local body.',
  },
  {
    id: 'src_india_states',
    title: 'India.gov.in — Official State & UT Government Directory',
    agency: 'National Informatics Centre (NIC)',
    url: 'https://www.india.gov.in/official-website-states-and-union-territories',
    jurisdictionLabel: 'National (All States & UTs) · Official directory',
    lastVerifiedAt: '2026-11-12',
    status: 'verified',
    note: 'Use to locate your state urban development department or municipal corporation portal when your city is not listed here.',
  },
  {
    id: 'src_services_india',
    title: 'National Government Services Portal',
    agency: 'Government of India / NIC',
    url: 'https://services.india.gov.in/',
    jurisdictionLabel: 'National (India) · Service index',
    lastVerifiedAt: '2026-10-02',
    status: 'verified',
    note: 'Search civic certificates, death registration links, and state grievance services.',
  },
  {
    id: 'src_crsorgi',
    title: 'Civil Registration System (CRS) — Registrar General of India',
    agency: 'Office of the Registrar General & Census Commissioner, India',
    url: 'https://crsorgi.gov.in/',
    jurisdictionLabel: 'National (India) · Death registration',
    lastVerifiedAt: '2026-11-05',
    status: 'verified',
    note: 'Reference portal for death registration linked to cremation/burial ground slips.',
  },
  {
    id: 'src_rtionline',
    title: 'RTI Online (Central Public Authorities)',
    agency: 'DoPT, Government of India',
    url: 'https://rtionline.gov.in/',
    jurisdictionLabel: 'Central / UT public authorities only',
    lastVerifiedAt: '2026-10-28',
    status: 'verified',
    note: 'Use for central/UT authorities (including cantonment-level queries where applicable); state municipal bodies use separate state RTI portals.',
  },
]);

/**
 * Jurisdiction entries intentionally leave `publishedFeeAmount` as `null` and
 * `feeVerified` as `false` whenever the exact current municipal tariff PDF has
 * not been directly confirmed inside this dataset. This prevents presenting
 * stale, estimated, or secondary-reported amounts as official rates.
 */
export const JURISDICTION_ENTRIES = Object.freeze([
  {
    id: 'dl_mcd',
    name: 'Delhi — Municipal Corporation of Delhi (MCD)',
    jurisdictionLabel: 'NCT of Delhi · Urban Local Body (MCD Zones)',
    state: 'Delhi',
    tier: 'local_body',
    authorityName: 'Municipal Corporation of Delhi',
    sourceStatus: 'verified',
    feeVerified: false,
    publishedFeeAmount: null,
    currency: 'INR',
    feeScheduleLabel: 'MCD cremation rate schedule (verify live notice)',
    effectiveDate: null,
    lastVerifiedAt: '2026-11-22',
    rateAvailabilityNote:
      'Portal links are verified, but live per-item rupee rates and effective dates are not mirrored here because municipal revisions and NGO/operator rate boards must be checked directly on the MCD portal or gate board.',
    receiptGuidance:
      'Ask for an authorised MCD/operator receipt detailing slot, fuel/wood weight if applicable, and any optional ritual charges separately.',
    primarySource: {
      title: 'MCD — Cremation Details Portal',
      url: 'https://mcdonline.nic.in/portal/cremationDetails',
      lastVerifiedAt: '2026-11-22',
      status: 'verified',
    },
    grievanceSource: {
      title: 'MCD — Portal & Zonal Contact Directory',
      url: 'https://mcdonline.nic.in/portal/contactUs',
      lastVerifiedAt: '2026-11-22',
      status: 'verified',
    },
    additionalSources: [
      {
        title: 'MCD — Birth & Death Registration Citizen Portal',
        url: 'https://mcdonline.nic.in/rbdedmc/web/citizen/registration',
        lastVerifiedAt: '2026-10-30',
        status: 'verified',
      },
    ],
  },
  {
    id: 'mh_bmc',
    name: 'Mumbai — Brihanmumbai Municipal Corporation (BMC / MCGM)',
    jurisdictionLabel: 'Maharashtra · Mumbai Municipal Wards (BMC)',
    state: 'Maharashtra',
    tier: 'local_body',
    authorityName: 'Brihanmumbai Municipal Corporation (MCGM)',
    sourceStatus: 'verified',
    feeVerified: false,
    publishedFeeAmount: null,
    currency: 'INR',
    feeScheduleLabel: 'BMC cemetery / crematorium ward circular',
    effectiveDate: null,
    lastVerifiedAt: '2026-11-08',
    rateAvailabilityNote:
      'BMC operates electric, gas, and wood facilities across wards. Current fee waivers, wood-allocation limits, and death-certificate copy charges are not hard-coded here; confirm on the active BMC circular or ward office board.',
    receiptGuidance:
      'Request an official BMC ward/facility receipt if any fee is collected and ask for separate documentation for any optional services or donations.',
    primarySource: {
      title: 'BMC / MCGM Official Citizen Portal',
      url: 'https://portal.mcgm.gov.in/',
      lastVerifiedAt: '2026-11-08',
      status: 'verified',
    },
    grievanceSource: {
      title: 'BMC / MCGM Official Citizen Portal (Grievance / Ward Services)',
      url: 'https://portal.mcgm.gov.in/',
      lastVerifiedAt: '2026-11-08',
      status: 'verified',
    },
    additionalSources: [],
  },
  {
    id: 'ka_bbmp',
    name: 'Bengaluru — Bruhat Bengaluru Mahanagara Palike (BBMP)',
    jurisdictionLabel: 'Karnataka · Bengaluru City (BBMP Limits)',
    state: 'Karnataka',
    tier: 'local_body',
    authorityName: 'Bruhat Bengaluru Mahanagara Palike',
    sourceStatus: 'verified',
    feeVerified: false,
    publishedFeeAmount: null,
    currency: 'INR',
    feeScheduleLabel: 'BBMP electric crematorium booking schedule',
    effectiveDate: null,
    lastVerifiedAt: '2026-11-10',
    rateAvailabilityNote:
      'Verify current slot booking charges and which ritual items are excluded directly on the official BBMP portal or zonal health office notice before paying any third party.',
    receiptGuidance:
      'Prefer official portal payment receipts for booked slots and request written itemisation for any additional payments at the site.',
    primarySource: {
      title: 'BBMP Official Portal',
      url: 'https://bbmp.gov.in/',
      lastVerifiedAt: '2026-11-10',
      status: 'verified',
    },
    grievanceSource: {
      title: 'BBMP Official Portal (Public Health & Grievances)',
      url: 'https://bbmp.gov.in/',
      lastVerifiedAt: '2026-11-10',
      status: 'verified',
    },
    additionalSources: [],
  },
  {
    id: 'tn_gcc',
    name: 'Chennai — Greater Chennai Corporation (GCC)',
    jurisdictionLabel: 'Tamil Nadu · Chennai City (GCC Zones)',
    state: 'Tamil Nadu',
    tier: 'local_body',
    authorityName: 'Greater Chennai Corporation',
    sourceStatus: 'conflict',
    feeVerified: false,
    publishedFeeAmount: null,
    currency: 'INR',
    feeScheduleLabel: 'GCC zonal notice (conflicting references flagged)',
    effectiveDate: null,
    lastVerifiedAt: '2026-08-14',
    rateAvailabilityNote:
      'Conflicting fee and timing notices have been flagged between older PDF listings and zonal circulars. Confirm the active written tariff with GCC before disputing or paying a specific amount.',
    receiptGuidance:
      'Ask for an official GCC/operator receipt mentioning the zone and facility, and quote the exact notice discrepancy when requesting clarification.',
    primarySource: {
      title: 'GCC — Citizen Services Portal',
      url: 'https://chennaicorporation.gov.in/gcc/citizen-services/',
      lastVerifiedAt: '2026-08-14',
      status: 'conflict',
    },
    grievanceSource: {
      title: 'GCC — Grievance Redressal Portal',
      url: 'https://chennaicorporation.gov.in/gcc/grievance/',
      lastVerifiedAt: '2026-08-14',
      status: 'verified',
    },
    additionalSources: [],
  },
  {
    id: 'up_lmc',
    name: 'Lucknow — Lucknow Municipal Corporation (LMC)',
    jurisdictionLabel: 'Uttar Pradesh · Lucknow (LMC Limits)',
    state: 'Uttar Pradesh',
    tier: 'local_body',
    authorityName: 'Lucknow Municipal Corporation',
    sourceStatus: 'outdated',
    feeVerified: false,
    publishedFeeAmount: null,
    currency: 'INR',
    feeScheduleLabel: 'LMC ghat / crematorium rate notice (stale — re-verify)',
    effectiveDate: null,
    lastVerifiedAt: '2026-05-01',
    rateAvailabilityNote:
      'Last verification is more than 180 days old. Do not rely on older rate references until re-checked directly on the LMC portal or at the ghat office rate board.',
    receiptGuidance:
      'Ask for a numbered receipt issued by the authorised ghat/municipal counter and retain proof of the displayed gate rate board.',
    primarySource: {
      title: 'Lucknow Municipal Corporation — Citizen Services',
      url: 'https://lmc.up.nic.in/services',
      lastVerifiedAt: '2026-05-01',
      status: 'outdated',
    },
    grievanceSource: {
      title: 'UP Jansunwai — Integrated Grievance Redressal System (IGRS)',
      url: 'https://jansunwai.up.nic.in/',
      lastVerifiedAt: '2026-05-10',
      status: 'verified',
    },
    additionalSources: [],
  },
  {
    id: 'rj_ulb',
    name: 'Rajasthan — Urban Local Bodies (Statewide guidance)',
    jurisdictionLabel: 'Rajasthan · City-specific ULB schedules unavailable',
    state: 'Rajasthan',
    tier: 'state',
    authorityName: 'Concerned Nagar Nigam / Parishad / Palika (Rajasthan)',
    sourceStatus: 'unavailable',
    feeVerified: false,
    publishedFeeAmount: null,
    currency: 'INR',
    feeScheduleLabel: 'City-level tariff circular not indexed',
    effectiveDate: null,
    lastVerifiedAt: '2026-10-19',
    rateAvailabilityNote:
      'The state grievance portal is verified, but individual city cremation fee circulars are not indexed here. Confirm the applicable rate directly with your local municipal body.',
    receiptGuidance:
      'Record the name of the municipality/ward and request a written copy of the current rate schedule when filing a receipt enquiry.',
    primarySource: {
      title: 'India.gov.in — Official State & UT Government Directory',
      url: 'https://www.india.gov.in/official-website-states-and-union-territories',
      lastVerifiedAt: '2026-11-12',
      status: 'verified',
    },
    grievanceSource: {
      title: 'Rajasthan Sampark — State Grievance Portal',
      url: 'https://sampark.rajasthan.gov.in/',
      lastVerifiedAt: '2026-10-19',
      status: 'verified',
    },
    additionalSources: [],
  },
  {
    id: 'cantt_india',
    name: 'Cantonment Areas — Concerned Cantonment Board',
    jurisdictionLabel: 'All Notified Cantonments (India) · Ministry of Defence',
    state: 'All States (Cantonment)',
    tier: 'cantonment',
    authorityName: 'Concerned Cantonment Board (eChhawani)',
    sourceStatus: 'verified',
    feeVerified: false,
    publishedFeeAmount: null,
    currency: 'INR',
    feeScheduleLabel: 'Board-specific schedule (varies by cantonment)',
    effectiveDate: null,
    lastVerifiedAt: '2026-10-10',
    rateAvailabilityNote:
      'Municipal corporation fee schedules do not apply inside notified cantonments. Check your specific Cantonment Board tariff and grievance desk via the central portal.',
    receiptGuidance:
      'Confirm the receipt bears the concerned Cantonment Board office name or authorised contractor reference.',
    primarySource: {
      title: 'DGDE / eChhawani — Cantonment Boards Directory',
      url: 'https://cantt.gov.in/',
      lastVerifiedAt: '2026-10-10',
      status: 'verified',
    },
    grievanceSource: {
      title: 'CPGRAMS — Centralised Public Grievance Portal',
      url: 'https://pgportal.gov.in/',
      lastVerifiedAt: '2026-11-18',
      status: 'verified',
    },
    additionalSources: [],
  },
  {
    id: 'up_rural',
    name: 'Uttar Pradesh — Rural / Gram Panchayat Grounds',
    jurisdictionLabel: 'Uttar Pradesh · Rural / Gram Panchayat',
    state: 'Uttar Pradesh',
    tier: 'rural',
    authorityName: 'Concerned Gram Panchayat / Block Office',
    sourceStatus: 'outdated',
    feeVerified: false,
    publishedFeeAmount: null,
    currency: 'INR',
    feeScheduleLabel: 'Local panchayat resolution (not centrally indexed)',
    effectiveDate: null,
    lastVerifiedAt: '2026-04-22',
    rateAvailabilityNote:
      'Rural grounds are governed locally and this portal timestamp is older than 180 days. Verify any fee resolution with the Gram Panchayat or Block Development Office.',
    receiptGuidance:
      'If a payment is collected, ask which panchayat resolution authorises it and request a dated receipt.',
    primarySource: {
      title: 'UP Panchayati Raj Department Portal',
      url: 'https://panchayatiraj.up.nic.in/',
      lastVerifiedAt: '2026-04-22',
      status: 'outdated',
    },
    grievanceSource: {
      title: 'UP Jansunwai — Integrated Grievance Redressal System (IGRS)',
      url: 'https://jansunwai.up.nic.in/',
      lastVerifiedAt: '2026-05-10',
      status: 'verified',
    },
    additionalSources: [],
  },
  {
    id: 'other_unlisted',
    name: 'Other / Unlisted City or Municipality',
    jurisdictionLabel: 'Jurisdiction not yet profiled · Use official fallback directory',
    state: 'Other / Unlisted',
    tier: 'central',
    authorityName: 'Local Municipal Corporation / Municipality / Panchayat',
    sourceStatus: 'unavailable',
    feeVerified: false,
    publishedFeeAmount: null,
    currency: 'INR',
    feeScheduleLabel: 'Not indexed — confirm locally',
    effectiveDate: null,
    lastVerifiedAt: '2026-11-12',
    rateAvailabilityNote:
      'No city-specific fee schedule is stored for unlisted areas. Never assume another city’s rates apply; locate your local body through India.gov.in or the National Government Services Portal.',
    receiptGuidance:
      'Record the local authority name, facility location, and gate-board wording, and request a written schedule alongside your receipt enquiry.',
    primarySource: {
      title: 'India.gov.in — Official State & UT Government Directory',
      url: 'https://www.india.gov.in/official-website-states-and-union-territories',
      lastVerifiedAt: '2026-11-12',
      status: 'verified',
    },
    grievanceSource: {
      title: 'CPGRAMS — Public Grievance Escalation Portal',
      url: 'https://pgportal.gov.in/',
      lastVerifiedAt: '2026-11-18',
      status: 'verified',
    },
    additionalSources: [
      {
        title: 'National Government Services Portal',
        url: 'https://services.india.gov.in/',
        lastVerifiedAt: '2026-10-02',
        status: 'verified',
      },
    ],
  },
]);
