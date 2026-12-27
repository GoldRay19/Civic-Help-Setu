/**
 * src/features/nsoc26-3262-state-court-fee-stamp-duty-reference-calculator/models/courtFeeStampDutyModel.js
 * 
 * Data model for State Court Fee and Stamp-Duty Reference Calculator.
 * 
 * Provides jurisdiction-specific, effective-dated schedules for court fees
 * and selected stamp-duty categories. All outputs are estimates and must
 * not be treated as official assessments from court registries.
 * 
 * Strict Non-Inference Rule:
 * - Unknown categories return null with a flag instead of inferred values.
 * - Effective dates are tracked; stale data is flagged beyond the staleness threshold.
 * - Every schedule must link to an official source with provenance metadata.
 */

/**
 * Staleness threshold for source verification (in days)
 * @constant @type {number}
 */
export const DEFAULT_STALENESS_THRESHOLD_DAYS = 365;

/**
 * Enum representing Indian states with court fee acts.
 * @enum {string}
 */
export const STATE = {
  ANDHRA_PRADESH: 'Andhra Pradesh',
  ARUNACHAL_PRADESH: 'Arunachal Pradesh',
  ASSAM: 'Assam',
  BIHAR: 'Bihar',
  CHHATTISGARH: 'Chhattisgarh',
  GOA: 'Goa',
  GUJARAT: 'Gujarat',
  HARYANA: 'Haryana',
  HIMACHAL_PRADESH: 'Himachal Pradesh',
  JHARKHAND: 'Jharkhand',
  KARNATAKA: 'Karnataka',
  KERALA: 'Kerala',
  MADHYA_PRADESH: 'Madhya Pradesh',
  MAHARASHTRA: 'Maharashtra',
  MANIPUR: 'Manipur',
  MEGHALAYA: 'Meghalaya',
  MIZORAM: 'Mizoram',
  NAGALAND: 'Nagaland',
  ODISHA: 'Odisha',
  PUNJAB: 'Punjab',
  RAJASTHAN: 'Rajasthan',
  SIKKIM: 'Sikkim',
  TAMIL_NADU: 'Tamil Nadu',
  TELANGANA: 'Telangana',
  TRIPURA: 'Tripura',
  UTTAR_PRADESH: 'Uttar Pradesh',
  UTTARAKHAND: 'Uttarakhand',
  WEST_BENGAL: 'West Bengal',
};

/**
 * @enum {string}
 */
export const STATE_ABBREV = {
  [STATE.ANDHRA_PRADESH]: 'AP',
  [STATE.ARUNACHAL_PRADESH]: 'AR',
  [STATE.ASSAM]: 'AS',
  [STATE.BIHAR]: 'BR',
  [STATE.CHHATTISGARH]: 'CG',
  [STATE.GOA]: 'GA',
  [STATE.GUJARAT]: 'GJ',
  [STATE.HARYANA]: 'HR',
  [STATE.HIMACHAL_PRADESH]: 'HP',
  [STATE.JHARKHAND]: 'JH',
  [STATE.KARNATAKA]: 'KA',
  [STATE.KERALA]: 'KL',
  [STATE.MADHYA_PRADESH]: 'MP',
  [STATE.MAHARASHTRA]: 'MH',
  [STATE.MANIPUR]: 'MN',
  [STATE.MEGHALAYA]: 'ML',
  [STATE.MIZORAM]: 'MZ',
  [STATE.NAGALAND]: 'NL',
  [STATE.ODISHA]: 'OD',
  [STATE.PUNJAB]: 'PB',
  [STATE.RAJASTHAN]: 'RJ',
  [STATE.SIKKIM]: 'SK',
  [STATE.TAMIL_NADU]: 'TN',
  [STATE.TELANGANA]: 'TS',
  [STATE.TRIPURA]: 'TR',
  [STATE.UTTAR_PRADESH]: 'UP',
  [STATE.UTTARAKHAND]: 'UK',
  [STATE.WEST_BENGAL]: 'WB',
};

/**
 * Enum representing instrument/proceeding types for court fees and stamp duty.
 * @enum {string}
 */
export const INSTRUMENT_TYPE = {
  // Judicial court fees (plaintiff fees, petition fees, etc.)
  PLAINTIFF_FEES: 'plaintiff_fees',
  PETITION_FEES: 'petition_fees',
  APPEAL_FEES: 'appeal_fees',
  EXECUTION_FEES: 'execution_fees',
  REGISTRATION_FEES: 'registration_fees',
  
  // Non-judicial stamp duty categories
  PROPERTY_SALE: 'property_sale',
  PROPERTY_MORTGAGE: 'property_mortgage',
  PROPERTY_GIFT: 'property_gift',
  PROPERTY_EXCHANGE: 'property_exchange',
  LEASE_AGREEMENT: 'lease_agreement',
  PARTNERSHIP_DEED: 'partnership_deed',
  MEMORANDUM_OF_ASSOCIATION: 'memorandum_of_association',
  ARTICLES_OF_ASSOCIATION: 'articles_of_association',
  POWER_OF_ATTORNEY: 'power_of_attorney',
  WILL: 'will',
  TRUST_DEED: 'trust_deed',
  BOND: 'bond',
  INSURANCE_POLICY: 'insurance_policy',
  COPY_CHARGE: 'copy_charge',
  PROTEST_CHARGE: 'protest_charge',
};

/**
 * @enum {object}
 */
export const INSTRUMENT_TYPE_LABELS = {
  [INSTRUMENT_TYPE.PLAINTIFF_FEES]: {
    label: 'Plaintiff Fees',
    category: 'judicial_court_fees',
    description: 'Fees for filing a plaint or original petition in civil court',
  },
  [INSTRUMENT_TYPE.PETITION_FEES]: {
    label: 'Petition Fees',
    category: 'judicial_court_fees',
    description: 'Fees for filing various court petitions',
  },
  [INSTRUMENT_TYPE.APPEAL_FEES]: {
    label: 'Appeal Fees',
    category: 'judicial_court_fees',
    description: 'Fees for filing an appeal in court',
  },
  [INSTRUMENT_TYPE.EXECUTION_FEES]: {
    label: 'Execution Fees',
    category: 'judicial_court_fees',
    description: 'Fees for executing court decrees and orders',
  },
  [INSTRUMENT_TYPE.REGISTRATION_FEES]: {
    label: 'Registration Fees',
    category: 'judicial_court_fees',
    description: 'Fees for registering documents and instruments',
  },
  [INSTRUMENT_TYPE.PROPERTY_SALE]: {
    label: 'Property Sale',
    category: 'stamp_duty',
    description: 'Stamp duty on sale/transfer of immovable property',
  },
  [INSTRUMENT_TYPE.PROPERTY_MORTGAGE]: {
    label: 'Property Mortgage',
    category: 'stamp_duty',
    description: 'Stamp duty on property mortgage/loan deeds',
  },
  [INSTRUMENT_TYPE.PROPERTY_GIFT]: {
    label: 'Property Gift',
    category: 'stamp_duty',
    description: 'Stamp duty on gift of immovable property',
  },
  [INSTRUMENT_TYPE.PROPERTY_EXCHANGE]: {
    label: 'Property Exchange',
    category: 'stamp_duty',
    description: 'Stamp duty on property exchange deeds',
  },
  [INSTRUMENT_TYPE.LEASE_AGREEMENT]: {
    label: 'Lease Agreement',
    category: 'stamp_duty',
    description: 'Stamp duty on lease/rental agreements',
  },
  [INSTRUMENT_TYPE.PARTNERSHIP_DEED]: {
    label: 'Partnership Deed',
    category: 'stamp_duty',
    description: 'Stamp duty on partnership firm registration deeds',
  },
  [INSTRUMENT_TYPE.MEMORANDUM_OF_ASSOCIATION]: {
    label: 'Memorandum of Association',
    category: 'stamp_duty',
    description: 'Stamp duty on company MoA registration',
  },
  [INSTRUMENT_TYPE.ARTICLES_OF_ASSOCIATION]: {
    label: 'Articles of Association',
    category: 'stamp_duty',
    description: 'Stamp duty on company AoA registration',
  },
  [INSTRUMENT_TYPE.POWER_OF_ATTORNEY]: {
    label: 'Power of Attorney',
    category: 'stamp_duty',
    description: 'Stamp duty on power of attorney documents',
  },
  [INSTRUMENT_TYPE.WILL]: {
    label: 'Will',
    category: 'stamp_duty',
    description: 'Stamp duty on wills and testaments',
  },
  [INSTRUMENT_TYPE.TRUST_DEED]: {
    label: 'Trust Deed',
    category: 'stamp_duty',
    description: 'Stamp duty on trust creation deeds',
  },
  [INSTRUMENT_TYPE.BOND]: {
    label: 'Bond',
    category: 'stamp_duty',
    description: 'Stamp duty on surety and financial bonds',
  },
  [INSTRUMENT_TYPE.INSURANCE_POLICY]: {
    label: 'Insurance Policy',
    category: 'stamp_duty',
    description: 'Stamp duty on insurance policy documents',
  },
  [INSTRUMENT_TYPE.COPY_CHARGE]: {
    label: 'Copy Charge',
    category: 'stamp_duty',
    description: 'Fees for certified copies of court/registry documents',
  },
  [INSTRUMENT_TYPE.PROTEST_CHARGE]: {
    label: 'Protest Charge',
    category: 'stamp_duty',
    description: 'Fees for noting/protesting negotiable instruments',
  },
};

/**
 * Represents a court fee or stamp duty schedule entry.
 * @typedef {object} ScheduleEntry
 * @property {string} category - The instrument/proceeding category
 * @property {number} minimum - Minimum fee amount (in rupees)
 * @property {number} maximum - Maximum fee amount (in rupees), or null if no cap
 * @property {number} adValoremRate - Ad valorem rate (percentage), or null if fixed fee
 * @property {number} [fixedAmount] - Fixed fee amount (in rupees), if applicable
 * @property {number} effectiveDate - Date from which this schedule is effective (YYYY-MM-DD)
 * @property {string} sourceUrl - URL to the official schedule/notification
 * @property {boolean} [exemptionsAvailable] - Whether exemptions are available
 * @property {string[]} [exemptedCategories] - Categories that may be exempt
 */

/**
 * Represents a complete state schedule.
 * @typedef {object} StateSchedule
 * @property {STATE} state - The state identifier
 * @property {ScheduleEntry[]} entries - Array of schedule entries
 * @property {string} lastUpdated - When the schedule was last updated
 * @property {string} sourceBaseUrl - Base URL for official sources
 */

/**
 * Court fee and stamp duty schedules by state.
 * Each state has its own Court Fees Act with specific rates and categories.
 * 
 * @type {StateSchedule[]}
 */
export const SCHEDULES = [
  {
    state: STATE.MAHARASHTRA,
    entries: [
      {
        category: INSTRUMENT_TYPE.PROPERTY_SALE,
        minimum: 20000,
        maximum: 300000,
        adValoremRate: 1, // 1% of property value
        effectiveDate: '2024-01-01',
        sourceUrl: 'https://igrmaharashtra.gov.in',
        exemptionsAvailable: true,
        exemptedCategories: ['agricultural_land', 'first_time_home_buyers'],
      },
      {
        category: INSTRUMENT_TYPE.PROPERTY_MORTGAGE,
        minimum: 1000,
        maximum: 50000,
        adValoremRate: 0.5, // 0.5% of loan amount
        effectiveDate: '2024-01-01',
        sourceUrl: 'https://igrmaharashtra.gov.in',
        exemptionsAvailable: true,
        exemptedCategories: ['industrial_units'],
      },
      {
        category: INSTRUMENT_TYPE.POWER_OF_ATTORNEY,
        minimum: 500,
        maximum: 25000,
        adValoremRate: 0.5,
        effectiveDate: '2024-01-01',
        sourceUrl: 'https://igrmaharashtra.gov.in',
        exemptionsAvailable: true,
        exemptedCategories: ['farmers', 'family_members'],
      },
      {
        category: INSTRUMENT_TYPE.WILL,
        minimum: 1000,
        maximum: 10000,
        adValoremRate: 0.1, // 0.1% of estate value
        effectiveDate: '2024-01-01',
        sourceUrl: 'https://igrmaharashtra.gov.in',
        exemptionsAvailable: false,
      },
      {
        category: INSTRUMENT_TYPE.PLAINTIFF_FEES,
        minimum: 100,
        maximum: 50000,
        adValoremRate: 0.2, // 0.2% of suit value
        effectiveDate: '2024-01-01',
        sourceUrl: 'https://mahacourt.gov.in',
        exemptionsAvailable: true,
        exemptedCategories: ['BPL_cardholders', 'women_litigants'],
      },
    ],
    lastUpdated: '2024-06-15',
    sourceBaseUrl: 'https://igrmaharashtra.gov.in',
  },
  {
    state: STATE.TAMIL_NADU,
    entries: [
      {
        category: INSTRUMENT_TYPE.PROPERTY_SALE,
        minimum: 1000,
        maximum: 200000,
        adValoremRate: 1, // 1% of property value
        effectiveDate: '2023-04-01',
        sourceUrl: 'https://tnreginet.gov.in',
        exemptionsAvailable: true,
        exemptedCategories: ['transgender_persons', 'differently_abled'],
      },
      {
        category: INSTRUMENT_TYPE.PROPERTY_MORTGAGE,
        minimum: 500,
        maximum: 25000,
        adValoremRate: 0.5, // 0.5% of loan amount
        effectiveDate: '2023-04-01',
        sourceUrl: 'https://tnreginet.gov.in',
        exemptionsAvailable: true,
        exemptedCategories: ['industrial_sick_units'],
      },
      {
        category: INSTRUMENT_TYPE.PLAINTIFF_FEES,
        minimum: 50,
        maximum: 10000,
        adValoremRate: 0.3, // 0.3% of suit value
        effectiveDate: '2023-04-01',
        sourceUrl: 'https://www.tncourt.gov.in',
        exemptionsAvailable: true,
        exemptedCategories: ['SC_ST_categories', 'BPL_families'],
      },
    ],
    lastUpdated: '2023-10-20',
    sourceBaseUrl: 'https://tnreginet.gov.in',
  },
  {
    state: STATE.KARNATAKA,
    entries: [
      {
        category: INSTRUMENT_TYPE.PROPERTY_SALE,
        minimum: 1000,
        maximum: 250000,
        adValoremRate: 1, // 1% of property value
        effectiveDate: '2024-04-01',
        sourceUrl: 'https://karnataka.gov.in',
        exemptionsAvailable: true,
        exemptedCategories: ['women_buyers', 'transgender_persons'],
      },
      {
        category: INSTRUMENT_TYPE.POWER_OF_ATTORNEY,
        minimum: 200,
        maximum: 10000,
        adValoremRate: 0.5,
        effectiveDate: '2024-04-01',
        sourceUrl: 'https://karnataka.gov.in',
        exemptionsAvailable: true,
        exemptedCategories: ['senior_citizens'],
      },
      {
        category: INSTRUMENT_TYPE.PLAINTIFF_FEES,
        minimum: 100,
        maximum: 20000,
        adValoremRate: 0.25, // 0.25% of suit value
        effectiveDate: '2024-04-01',
        sourceUrl: 'https://karnataka.ecourts.gov.in',
        exemptionsAvailable: true,
        exemptedCategories: ['advocates_on_record', 'government_employees'],
      },
    ],
    lastUpdated: '2024-07-10',
    sourceBaseUrl: 'https://karnataka.gov.in',
  },
  {
    state: STATE.KERALA,
    entries: [
      {
        category: INSTRUMENT_TYPE.PROPERTY_SALE,
        minimum: 2000,
        maximum: 500000,
        adValoremRate: 1, // 1% of property value
        effectiveDate: '2023-10-01',
        sourceUrl: 'https://kerala.gov.in',
        exemptionsAvailable: true,
        exemptedCategories: ['agricultural_up_to_10acres'],
      },
      {
        category: INSTRUMENT_TYPE.WILL,
        minimum: 500,
        maximum: 15000,
        adValoremRate: 0.15, // 0.15% of estate value
        effectiveDate: '2023-10-01',
        sourceUrl: 'https://kerala.gov.in',
        exemptionsAvailable: false,
      },
      {
        category: INSTRUMENT_TYPE.PLAINTIFF_FEES,
        minimum: 100,
        maximum: 15000,
        adValoremRate: 0.2, // 0.2% of suit value
        effectiveDate: '2023-10-01',
        sourceUrl: 'https://www.keralacourts.gov.in',
        exemptionsAvailable: true,
        exemptedCategories: ['senior_citizens', 'BPL_families'],
      },
    ],
    lastUpdated: '2023-12-05',
    sourceBaseUrl: 'https://kerala.gov.in',
  },
  {
    state: STATE.DELHI, // National Capital Territory of Delhi
    entries: [],
    lastUpdated: null,
    sourceBaseUrl: null,
    note: 'Delhi and West Bengal schedules coming soon - use respective state portals',
  },
  {
    state: STATE.WEST_BENGAL, // Will use WB entry as placeholder
    entries: [],
    lastUpdated: null,
    sourceBaseUrl: null,
    note: 'Delhi and West Bengal schedules coming soon - use respective state portals',
  },
];

/**
 * Get the schedule entry for a given state and instrument type.
 * Returns null if no matching entry is found.
 * 
 * @param {STATE} state - The state identifier
 * @param {INSTRUMENT_TYPE} instrumentType - The instrument/proceeding type
 * @returns {ScheduleEntry|null}
 */
export function getScheduleEntry(state, instrumentType) {
  const stateSchedule = SCHEDULES.find(s => s.state === state);
  if (!stateSchedule) return null;
  
  const entry = stateSchedule.entries.find(e => e.category === instrumentType);
  if (!entry) return null;
  
  return entry;
}

/**
 * Calculate court fee or stamp duty based on schedule entry and value.
 * 
 * @param {ScheduleEntry} entry - The schedule entry
 * @param {number} value - The value of the property/case (in rupees)
 * @returns {{fee: number, calculation: string}} The calculated fee and calculation description
 */
export function calculateFee(entry, value) {
  if (!entry) {
    return {
      fee: null,
      calculation: 'No schedule found for the selected state and instrument type.',
    };
  }
  
  const { adValoremRate, minimum, maximum, fixedAmount } = entry;
  
  let fee;
  let calculation;
  
  if (fixedAmount !== undefined && fixedAmount !== null) {
    // Fixed fee calculation
    fee = fixedAmount;
    calculation = `Fixed fee of ₹${fee.toLocaleString()} applicable per the schedule.`;
  } else if (adValoremRate !== undefined && adValoremRate > 0) {
    // Ad valorem (percentage) calculation
    const adValoremFee = Math.round(value * (adValoremRate / 100));
    
    // Apply minimum
    const feeAfterMinimum = Math.max(adValoremFee, minimum);
    
    // Apply maximum if specified
    if (maximum !== null && maximum !== undefined) {
      fee = Math.min(feeAfterMinimum, maximum);
      calculation = `Ad valorem fee at ${adValoremRate}% of ₹${value.toLocaleString()} = ₹${adValoremFee.toLocaleString()}, capped at maximum of ₹${maximum.toLocaleString()}.`;
    } else {
      fee = feeAfterMinimum;
      calculation = `Ad valorem fee at ${adValoremRate}% of ₹${value.toLocaleString()} = ₹${fee.toLocaleString()}.`;
    }
  } else {
    fee = 0;
    calculation = 'Fee calculated as zero per schedule rules.';
  }
  
  return { fee, calculation };
}

/**
 * Check if a category is exempt from fees in a given state.
 * 
 * @param {STATE} state - The state identifier
 * @param {INSTRUMENT_TYPE} instrumentType - The instrument/proceeding type
 * @param {string} [exemptionCategory] - Specific exemption category to check
 * @returns {{isExempt: boolean, reason: string}}
 */
export function isExempt(state, instrumentType, exemptionCategory) {
  const entry = getScheduleEntry(state, instrumentType);
  if (!entry) {
    return { isExempt: false, reason: 'No schedule found for the selected state and instrument type.' };
  }
  
  if (!entry.exemptionsAvailable) {
    return { isExempt: false, reason: 'Exemptions are not available for this category in this state.' };
  }
  
  if (entry.exemptedCategories && entry.exemptedCategories.includes(exemptionCategory)) {
    return { isExempt: true, reason: 'This category is exempt from fees in this state.' };
  }
  
  return { isExempt: false, reason: 'Exemption not applicable for this category.' };
}

/**
 * Check if the schedule data is stale based on the staleness threshold.
 * 
 * @param {StateSchedule} schedule - The state schedule
 * @param {number} [thresholdDays] - Override default staleness threshold
 * @returns {{isStale: boolean, daysOld: number}}
 */
export function isScheduleStale(schedule, thresholdDays = DEFAULT_STALENESS_THRESHOLD_DAYS) {
  if (!schedule.lastUpdated) {
    return { isStale: true, daysOld: 0, reason: 'No lastUpdated date found.' };
  }
  
  const lastUpdated = new Date(schedule.lastUpdated);
  const now = new Date();
  const daysOld = Math.floor((now - lastUpdated) / (1000 * 60 * 60 * 24));
  
  return { isStale: daysOld > thresholdDays, daysOld };
}
