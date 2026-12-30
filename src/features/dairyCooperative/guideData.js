import { safeHttpUrl } from '../../utils/safeContent';
import { evaluateFreshness, parseIsoDate } from '../cooperativeSocietyElectionNavigator/navigatorEngine';

const source = (name, url) => ({ name, url, checked: '2026-12-30' });

export const national = [
  source('National Dairy Development Board · cooperative procurement manual (PDF)',
    'https://www.nddb.coop/sites/default/files/NDDB-Procurement-Manual.pdf#page=60'),
  source('National Dairy Development Board · membership register and share ledger (PDF)',
    'https://www.nddb.coop/sites/default/files/NDDB-Procurement-Manual.pdf#page=134'),
  source('National Dairy Development Board · milk collection and slips (PDF)',
    'https://beta.nddb.coop/wp-content/uploads/2025/11/Manual_Component_A_Strengthening_Milk_Procurement_Infrastructure.pdf#page=24'),
];

export const states = {
  general: {
    name: 'Other state or unsure',
    union: 'Ask the society which milk union or purchasing body receives its milk. Confirm its affiliation before sharing records.',
    department: 'Check the society’s registration certificate and ask your state dairy development or cooperation department which registrar handles this society.',
    grievance: 'No state portal has been verified here for this selection. Ask the responsible office for its official grievance channel and filing rules.',
    sources: [],
  },
  kerala: {
    name: 'Kerala',
    union: 'For a Milma society, ask which regional union covers it — Thiruvananthapuram, Ernakulam or Malabar. Send the unresolved procurement or payment query to that union.',
    department: 'Ask the local Dairy Extension Service Unit or district Deputy Director of Dairy Development to identify the responsible officer.',
    quality: 'For a disputed test, ask the district Quality Control Officer about sample review.',
    grievance: 'For an unresolved government service issue, submit a petition through Kerala’s public grievance portal. Keep the docket number for tracking.',
    sources: [
      source('Milma · regional unions', 'https://milma.com/'),
      source('Kerala Dairy Development Department · district offices',
        'https://www.dairydevelopment.kerala.gov.in/Eng/index.php/institutions/district-wise-offices'),
      source('Kerala CMO · filing and tracking guidance', 'https://www.cmo.kerala.gov.in/help-en.php'),
      source('Kerala · public grievance portal', 'https://cmo.kerala.gov.in/'),
    ],
  },
  tamilNadu: {
    name: 'Tamil Nadu',
    union: 'For an Aavin-affiliated society, identify the district milk producers’ cooperative union on the collection records. Ask its procurement or accounts team to review the society’s response.',
    department: 'Ask the Deputy Registrar (Dairying) serving your district for the applicable procedure under the Commissioner for Milk Production and Dairy Development.',
    quality: 'Ask the district union’s quality team which test record and sample review procedure apply.',
    grievance: 'For an unresolved government service issue, use the Tamil Nadu CM Helpline portal. Save the grievance ID and track it in the dashboard.',
    sources: [
      source('Perambalur district · Aavin procurement example',
        'https://perambalur.nic.in/district-cooperative-milk-producers-union-ltd-aavin/'),
      source('Ariyalur district · dairy administration example',
        'https://ariyalur.nic.in/milk-and-dairy-development/'),
      source('Tamil Nadu CM Helpline · filing and tracking guidance',
        'https://cmhelpline.tnega.org/portal/en/kb/articles/tamil-nadu-cm-helpline-faqs'),
      source('Tamil Nadu · CM Helpline portal', 'https://cmhelpline.tnega.org/portal/en/home'),
    ],
  },
};

const statement = [
  'Collection slips or passbook entries for the full payment period',
  'Itemised statement showing gross value, bonuses, deductions and net amount',
  'Applicable rate chart and written payment schedule for that period',
];

export const topics = {
  join: {
    name: 'Join a dairy cooperative',
    advice: 'Start with the primary society serving your village. Check its current bylaws for service area, producer eligibility, supply conditions and any share contribution.',
    records: [
      'Current admission form and list of required proofs',
      'Bylaw clauses on membership, fees and share capital',
      'Dated application acknowledgement and receipts for any amounts paid',
    ],
    request: 'Ask the secretary for a written admission decision. If approved, check your membership number, share entry and milk supplier code.',
  },
  missing: {
    name: 'Missing membership record',
    advice: 'A supplier code alone cannot establish membership. Compare your admission decision with the member register and share ledger.',
    records: [
      'Application acknowledgement or earlier admission decision',
      'Share receipt, certificate or available payment proof',
      'Your member register entry and the supplier code on your milk slips',
    ],
    request: 'Ask the secretary to trace the application and committee decision. If the entry is missing, request a written search result, correction procedure and reasons for any refusal.',
  },
  procurement: {
    name: 'Procurement rules or rejected milk',
    advice: 'Check the collection shift, accepted milk types, weighing unit, sampling procedure and rejection criteria that applied on the delivery date.',
    records: [
      'Society procurement notice and rate chart with effective dates',
      'Shift register entry showing quantity offered and accepted',
      'Test result and written reason for any rejection or price adjustment',
    ],
    request: 'Ask the collection supervisor to identify the rule applied and explain any difference between the register and your receipt.',
  },
  quality: {
    name: 'Disputed quality slip',
    advice: 'Match the date, shift, supplier code, milk type and weight. Compare the fat and solids-not-fat (SNF) percentages with the rate chart for that shift.',
    records: [
      'Original or duplicate milk slip and matching collection register entry',
      'Sample or batch reference, fat and SNF readings and test log',
      'Applicable rate chart and any available analyser calibration or check record',
    ],
    request: 'Report the disputed reading promptly to the collection supervisor. Ask whether a retained sample can be retested under local rules and request a written result and any revised slip.',
  },
  statement: {
    name: 'Check a payment statement',
    advice: 'Match each accepted quantity to the rate for its unit and quality. Add the slip values and bonuses, subtract documented deductions and compare the net amount with the actual credit.',
    records: [...statement, 'Deduction authorisations and the matching credit or cash receipt'],
    request: 'Ask the society accounts team to explain missing shifts, changed rates or deductions line by line and issue a corrected statement if needed.',
  },
  delayed: {
    name: 'Delayed milk payment',
    advice: 'Check the agreed payment cycle and whether the society has recorded a transfer. A missing bank credit alone does not identify where the delay occurred.',
    records: [...statement, 'Transfer reference, failed credit advice or a redacted record of the relevant bank entries'],
    request: 'Ask the society accounts team to trace the payment, confirm any unpaid balance and explain the next step in writing. If a transfer was sent, ask your bank to trace its reference.',
  },
};

export function todayInIndia() {
  // Keep the comparison independent of the browser's local date and date separators.
  const parts = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  return ['year', 'month', 'day'].map(type => parts.find(part => part.type === type).value).join('-');
}

export function paymentStatus(due, today = todayInIndia()) {
  if (!due) return 'Due date unknown. Request the written schedule before deciding whether payment is late.';
  const scheduled = parseIsoDate(due);
  const current = parseIsoDate(today);
  if (scheduled === null || current === null) return 'Check the date against the written schedule.';
  if (scheduled > current) return 'The scheduled date has not arrived. Keep the slips and check the credit on that date.';
  if (scheduled === current) return 'Payment is scheduled for today. Confirm the settlement time with the society.';
  return 'The scheduled date has passed. If still unpaid, request a payment trace and keep the acknowledgement.';
}

const publishers = new Set([
  'www.nddb.coop', 'beta.nddb.coop', 'milma.com', 'www.dairydevelopment.kerala.gov.in',
  'www.cmo.kerala.gov.in', 'cmo.kerala.gov.in', 'perambalur.nic.in', 'ariyalur.nic.in',
  'cmhelpline.tnega.org',
]);

export function checkSource(item, today = todayInIndia()) {
  const url = safeHttpUrl(item?.url);
  const review = evaluateFreshness(item?.checked, today);
  if (!url.startsWith('https://') || !publishers.has(new URL(url).host) ||
      ['unverified', 'future_dated'].includes(review.status)) {
    return { url: '', warning: 'Source unavailable or unverified. Confirm with the issuing office.' };
  }
  return { url, warning: review.status === 'stale' ? 'Review overdue. Confirm current instructions before relying on this source.' : '' };
}
