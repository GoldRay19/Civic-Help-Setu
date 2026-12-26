import { evaluateFreshness } from '../../services/septicDesludgingSafetyService';

// Snapshot review dates are independent of licence validity and facility availability.
const checked = '2026-12-26';
export const safety = {
  title: 'CPHEEO • Cleaning of sewers and septic tanks (2018)',
  url: 'https://cpheeo.gov.in/upload/whatsnew/5c0a06f7137beSOP%20for%20cleaning%20of%20Sewers%20%26%20Septic%20Tanks.pdf',
  checked,
};

const ajmerPlants = {
  title: 'Rajasthan • State Sewerage and Waste Water Policy 2025, plant inventory',
  url: 'https://www.jda.rajasthan.gov.in/content/dam/raj/udh/organizations/ruidp/LatestNews/Final%20copy%20of%20sewerage%20policy%202025.pdf#page=83',
  checked,
};
const bmc = {
  title: 'Bhubaneswar Municipal Corporation • Cesspool Booking and Grievance',
  url: 'https://www.bmc.gov.in/',
  checked,
};

export const cities = [
  {
    id: 'ajmer',
    label: 'Ajmer, Rajasthan',
    authority: 'Municipal Corporation Ajmer',
    route: {
      title: 'Ajmer • Feedback / Grievances',
      url: 'https://www.lsg.urban.rajasthan.gov.in/content/raj/udh/ulb-ajmer/en/feedback---grievances.html',
      checked,
    },
    operators: [{
      id: 'nagar-nigam',
      name: 'Nagar Nigam, Ajmer',
      description: 'In-house municipal operator. Ask the corporation to confirm the assigned vehicle.',
      source: {
        title: 'Municipal Corporation Ajmer • In-house desludging operators, p. 1',
        url: 'https://lsg.urban.rajasthan.gov.in/content/dam/raj/udh/lsgs/lsg-ajmer/pdf/Departmentalfile/operators.pdf#page=1',
        checked,
      },
    }],
    facilities: ['Khanpura', 'Aanasagar'].map(name => ({
      id: name.toLowerCase(),
      name: name + ' sewage treatment plant',
      description: 'Plant inventory only. Septic waste acceptance is unconfirmed. Ask the city for the designated receiving point.',
      source: ajmerPlants,
    })),
  },
  {
    id: 'bmc',
    label: 'Bhubaneswar, Odisha',
    authority: 'Bhubaneswar Municipal Corporation',
    route: bmc,
    operators: [{
      id: 'cesspool',
      name: 'BMC cesspool service',
      description: 'Municipal booking channel only. Ask BMC to identify and confirm the assigned operator.',
      bookingOnly: true,
      source: bmc,
    }],
    facilities: [{
      id: 'basuaghai',
      name: 'Basuaghai septage treatment plant',
      description: 'Listed by BMC. Confirm availability for the service day directly.',
      source: {
        title: 'Bhubaneswar Municipal Corporation • Septage management',
        url: 'https://www.bmc.gov.in/programs/septage-management',
        checked,
      },
    }],
  },
];

export function isDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value);
}

export function listingStatus(entry, day, today) {
  if (!entry) return 'Unlisted or unknown. Check with the municipality.';
  if (entry.unavailable) return 'Unavailable. Ask the municipality for another option.';
  if (!isDate(day) || (entry.validFrom && !isDate(entry.validFrom)) ||
      (entry.validUntil && !isDate(entry.validUntil)) || (entry.validFrom > entry.validUntil)) {
    return 'Invalid dates. Request a fresh check.';
  }
  if (entry.validUntil && entry.validUntil < day) return 'Expired for this date. Request an updated listing.';
  if (entry.validFrom && entry.validFrom > day) return 'Not yet in effect on this date.';
  if (!isDate(entry.source?.checked) || evaluateFreshness(entry.source.checked, new Date(today)).needsReview) {
    return 'Source date missing or stale. Recheck with the municipality.';
  }
  return 'Confirm directly for the selected date.';
}

export const preparation = [
  'Ask the municipality to check the operator, vehicle and authorization period for your visit.',
  'Agree on a time, vehicle access and the designated receiving facility with the service desk.',
  'Request mechanical pumping. Never enter the tank or ask anyone to enter it.',
  'Keep people and pets away from the work area and leave opening and securing the cover to trained staff.',
  'Ask for a service receipt and separate proof of acceptance from the receiving facility.',
];
