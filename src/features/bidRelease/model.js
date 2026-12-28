export const areas = {
  central: 'India · Central goods procurement',
  ekm: 'Kerala · Ernakulam · PWD Roads',
  pune: 'Maharashtra · Pune · PWD',
};
const hosts = {
  central: ['eprocure.gov.in', 'doe.gov.in'],
  ekm: ['etenders.kerala.gov.in', 'www.pwd.kerala.gov.in'],
  pune: ['mahatenders.gov.in', 'pune.gov.in'],
};
export function review(row, now = Date.now()) {
  const date = Date.parse(row.checked);
  if (
    !Object.hasOwn(areas, row.area) ||
    ![row.title, row.authority, row.step, row.url, row.checked].every(
      (x) => typeof x === 'string' && x.trim(),
    ) ||
    !Number.isFinite(date) ||
    new Date(date).toISOString().slice(0, 10) !== row.checked ||
    date > now
  )
    return 'Invalid source details';
  try {
    const url = new URL(row.url);
    if (
      url.username ||
      url.password ||
      !hosts[row.area].some((host) => url.origin === 'https://' + host)
    )
      return 'Invalid source link';
  } catch {
    return 'Invalid source link';
  }
  if (row.status !== 'verified') return 'Source unavailable or unverified';
  return now - date >= 90 * 86400000 ? 'Stale source' : '';
}

export const stages = {
  technical: [
    'Unsuccessful at first stage',
    'First-stage result and its publication date',
  ],
  unsuccessful: [
    'Unsuccessful after evaluation',
    'Award notice and final bid validity including extensions',
  ],
  selected: [
    'Selected bidder',
    'Award and receipt of performance security if required',
  ],
  cancelled: ['Tender cancelled', 'Cancellation order and refund instructions'],
  disputed: [
    'Withdrawal or withholding',
    'Withdrawal acknowledgement or withholding notice and reply terms',
  ],
};
export const instruments = {
  deposit: [
    'Paid deposit',
    'Deposit receipt and payment status, separate from tender fees',
  ],
  guarantee: [
    'Bank guarantee',
    'Guarantee acknowledgement, amendments and release instructions',
  ],
  declaration: [
    'Declaration or exemption',
    'Declaration or exemption evidence. Confirm whether any deposit was actually taken.',
  ],
};
export function timing(date, now = Date.now()) {
  if (!date)
    return 'No date assumed. Confirm the trigger and release window with the issuer.';
  const parsed = Date.parse(date);
  if (
    !Number.isFinite(parsed) ||
    new Date(parsed).toISOString().slice(0, 10) !== date
  )
    return 'Check the calendar date.';
  const today = new Date(now + 330 * 60000).toISOString().slice(0, 10);
  if (date === today)
    return 'Your date is today in India. Check the official status.';
  return date < today
    ? 'Your date has passed. Request an update without assuming a breach.'
    : 'Your date is ahead. Retain proof and recheck any amendments.';
}
