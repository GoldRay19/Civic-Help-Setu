import { localDay } from './complaint';

export const sources = [
  [
    'Consumer Protection (E-Commerce) Rules, 2020 · rules 4–7',
    '2020-07-23',
    'https://consumeraffairs.gov.in/public/upload/files/E%20commerce%20rules_1732703966.pdf#page=7',
  ],
  [
    'Consumer commission jurisdiction rules, 2021 · rules 3–5',
    '2021-12-30',
    'https://consumer.tn.gov.in/pdf/cfcp_e_72_2022.pdf#page=3',
  ],
  ['National Consumer Helpline · 1915', null, 'https://consumerhelpline.gov.in/public/contact'],
  ['e-Jagriti · consumer commission filing', null, 'https://e-jagriti.gov.in/'],
].map(([title, effective, url]) => ({
  title,
  url,
  context:
    'India · ' +
    (effective ? 'Effective ' + effective : 'Service portal · effective date unavailable') +
    ' · Verified 2026-12-25',
}));

export const roles = {
  seller: 'Seller',
  platform: 'Marketplace',
  carrier: 'Logistics provider',
  payment: 'Payment intermediary or card issuer',
};
export const issues = [
  'Missing order',
  'Damaged item',
  'Different from description',
  'Cancelled order',
  'Refund outstanding',
];
export const remedies = ['Delivery', 'Repair', 'Replacement', 'Refund', 'Other lawful relief'];
export const statuses = [
  'Unknown',
  'In transit',
  'Missing',
  'Delivered',
  'Delivery disputed',
  'Cancelled',
  'Returned',
];
export const disputes = [
  'None reported',
  'Enquiry',
  'Open dispute',
  'Provisional credit',
  'Closed',
];
export const shipment = () => ({ status: 'Unknown', date: '', item: '' });
export const contact = () => ({ date: '', role: 'seller', note: '' });
export function blankCase() {
  return {
    ordered: '',
    seller: '',
    platform: '',
    carrier: '',
    payment: '',
    suffix: '',
    issue: issues[0],
    remedy: remedies[0],
    gift: false,
    shipments: [shipment()],
    contacts: [],
    paid: '',
    refund: '',
    credited: '',
    cancelled: '',
    dispute: disputes[0],
    disputeDate: '',
    held: [],
  };
}
function paise(value) {
  if (!value) return null;
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(value)) return NaN;
  const [rupees, fraction = ''] = value.split('.');
  return Number(rupees) * 100 + Number(fraction.padEnd(2, '0'));
}
function money(n) {
  return '₹' + (n / 100).toFixed(2);
}
function valid(date) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().slice(0, 10) === date
  );
}
export function reviewCase(d, today = localDay()) {
  const errors = [],
    tips = [];
  const documents = [
    'Order confirmation or gift receipt',
    'Listing and terms at checkout',
    'Masked payment record',
    'Seller and marketplace correspondence',
  ];
  const events = [];
  function record(date, label) {
    if (!date) return;
    if (!valid(date) || date > today) errors.push(label + ' needs a valid date up to today.');
    else if (d.ordered && date < d.ordered) errors.push(label + ' predates the order.');
    else events.push({ date, label });
  }
  if (!d.ordered) errors.push('Add the order date.');
  record(d.ordered, 'Order placed');
  const cancelled = d.issue === 'Cancelled order';
  if (cancelled) {
    documents.push('Cancellation confirmation');
    if (!d.cancelled) tips.push('Cancellation date missing. Confirm it with the seller.');
    record(d.cancelled, 'Cancellation recorded');
  }
  if (d.gift) {
    documents.push('Gift return terms and purchaser authorisation if requested');
    tips.push(
      'Check with the purchaser who can request a remedy and where any credit would go. Keep their contact details private.',
    );
  }
  if (d.issue === 'Damaged item') documents.push('Condition and packaging photos');
  if (d.issue === 'Different from description')
    documents.push('Comparison of listed features and item received');
  if (d.remedy === 'Repair') documents.push('Warranty or service correspondence');
  if (d.remedy === 'Replacement') documents.push('Replacement terms and dispatch status');
  if (d.remedy === 'Refund' || d.issue === 'Refund outstanding')
    documents.push('Refund promise or request and current status');
  if (d.shipments.length > 1)
    tips.push(
      'Reconcile each parcel separately. Delivery of one parcel does not confirm the rest.',
    );
  d.shipments.forEach((s, i) => {
    const name = 'Parcel ' + (i + 1);
    record(s.date, name + ' · ' + s.status);
    documents.push(name + ' · tracking and item allocation');
    if (!s.date) tips.push(name + ' status date missing.');
    if (s.status === 'Delivery disputed') {
      documents.push(name + ' · delivery scan and response to proof request');
      tips.push(
        name +
          ' delivery is disputed. Request the carrier’s proof through the platform and describe the discrepancy without assuming fault.',
      );
    }
    if (s.status === 'Returned') documents.push(name + ' · return pickup receipt');
    if (cancelled && s.status === 'Delivered')
      tips.push(
        name +
          ' also shows delivery. Reconcile the cancellation and delivery records before sharing.',
      );
  });
  d.contacts.forEach((c, i) => {
    if (!c.date) errors.push('Add a date for communication ' + (i + 1) + ' or remove it.');
    record(c.date, 'Communication ' + (i + 1) + ' · ' + roles[c.role]);
    documents.push('Communication ' + (i + 1) + ' · dated copy');
  });
  const paid = paise(d.paid),
    refund = paise(d.refund);
  if ([paid, refund].some(Number.isNaN) || paid === 0)
    errors.push(
      'Use positive INR amounts with at most two decimal places. A zero refund is allowed.',
    );
  if (refund > 0) {
    documents.push('Refund credit confirmation');
    record(d.credited, 'Latest confirmed seller refund');
    if (!d.credited) tips.push('Refund credit date missing.');
    if (paid === null) tips.push('Original payment unknown. No difference calculated.');
    else if (refund > paid)
      errors.push('Seller refunds exceed the recorded payment. Check the amounts.');
    else if (refund < paid)
      tips.push(
        'Partial refund · ' +
          money(paid - refund) +
          ' of the payment is unmatched by seller credits. This is not a finding of money owed.',
      );
  } else if (d.credited) errors.push('A credit date requires a confirmed seller refund amount.');
  if (d.dispute !== disputes[0]) {
    record(d.disputeDate, 'Payment dispute · ' + d.dispute);
    documents.push('Issuer dispute correspondence and credit status');
    tips.push(
      'Ask the issuer about applicable dispute options and deadlines. Report any seller credits to the issuer and reconcile provisional credits separately to avoid duplicate recovery.',
    );
    if (!d.disputeDate) tips.push('Payment dispute date missing.');
  }
  if (!d.seller.trim() || !d.platform.trim())
    tips.push('Confirm the seller and platform from the invoice or note a direct purchase.');
  return {
    errors,
    tips,
    documents,
    missing: documents.filter((doc) => !d.held.includes(doc)),
    events: events.sort((a, b) => a.date.localeCompare(b.date)),
  };
}

// Only controlled labels, validated dates and amounts enter the default packet.
export function packet(d, includeDetails = false, includeSuffix = false, today = localDay()) {
  const result = reviewCase(d, today);
  if (result.errors.length) return '';
  const detail = (value) => (includeDetails && value.trim() ? ' · ' + value.trim() : '');
  return [
    'Consumer evidence index · India · ' + today,
    'Reported concern · ' + d.issue,
    'Requested remedy · ' + d.remedy,
    d.gift ? 'Gift purchase' : '',
    ...Object.entries(roles).map(
      ([key, label]) => label + (d[key].trim() ? detail(d[key]) || ' · withheld' : ' · unknown'),
    ),
    ...d.shipments.map((s, i) => 'Parcel ' + (i + 1) + ' · ' + s.status + detail(s.item)),
    d.paid ? 'Amount paid · ' + money(paise(d.paid)) : '',
    d.refund ? 'Confirmed seller credits · ' + money(paise(d.refund)) : '',
    includeSuffix && /^[A-Za-z0-9]{1,4}$/.test(d.suffix)
      ? 'Payment reference · ••••' + d.suffix
      : '',
    'Chargeback status · ' + d.dispute,
    'Timeline · consumer-reported',
    ...result.events.map((e) => e.date + ' · ' + e.label),
    ...d.contacts.map(
      (c, i) => 'Communication ' + (i + 1) + ' · ' + roles[c.role] + detail(c.note),
    ),
    'Evidence held privately',
    ...result.documents.map(
      (doc, i) => 'E' + (i + 1) + ' · ' + (d.held.includes(doc) ? 'Held' : 'Missing') + ' · ' + doc,
    ),
    'Review points',
    ...result.tips,
    'Please review the records and explain the available remedy. No outcome is assumed. Nothing has been filed.',
    'Official references',
    ...sources.map((s) => [s.title, s.context, s.url].join(' · ')),
  ]
    .filter(Boolean)
    .join('\n');
}
