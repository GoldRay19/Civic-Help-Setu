export const areas = {
  central: 'India · Central government works',
  ekm: 'Kerala · Ernakulam · PWD Roads',
  pune: 'Maharashtra · Pune · PWD',
};
const hosts = {
  central: ['eprocure.gov.in', 'rtionline.gov.in'],
  ekm: [
    'etenders.kerala.gov.in',
    'www.pwd.kerala.gov.in',
    'rtiportal.kerala.gov.in',
  ],
  pune: ['mahatenders.gov.in', 'pune.gov.in', 'rtionline.maharashtra.gov.in'],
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

export function compare(approved, reported) {
  if (!approved || !reported)
    return 'Enter both quantities. Leave missing values blank.';
  if (
    ![approved, reported].every((x) => /^\d{1,8}(\.\d{1,3})?$/.test(x)) ||
    Number(approved) === 0
  )
    return 'Use a positive approved quantity and a non-negative reported quantity, up to 8 digits and 3 decimals.';
  const delta =
    Math.round(Number(reported) * 1000) - Math.round(Number(approved) * 1000);
  return delta === 0
    ? 'Quantities match.'
    : Math.abs(delta) / 1000 +
        ' ' +
        (delta > 0 ? 'above' : 'below') +
        ' the approved quantity. Check amendments and measurement entries with the division.';
}
