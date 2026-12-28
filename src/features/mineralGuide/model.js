export const areas = {
  Kerala: ['Ernakulam', 'Kollam'],
  Rajasthan: ['Ajmer', 'Dausa'],
};
export const tasks = {
  receipt: {
    title: 'Check a royalty receipt',
    tip: 'Keep the challan (payment slip) and royalty demand together. Compare the government reference, payment status, department, payment purpose, amount and date. Ask the mining office to match the payment to the mineral and permit.',
  },
  permit: {
    title: 'Check a transit pass',
    tip: 'Ask the issuing office which pass applies before dispatch. Compare the pass with the dispatch record and weighment slip where available. Check mineral, quantity and unit, vehicle, origin, destination and validity period.',
  },
  report: {
    title: 'Report a concern',
    tip: 'From a safe place, note the time, general location and discrepancy. Do not stop vehicles or publish identifiers. Ask the district office to review it. Keep any acknowledgement for follow-up.',
  },
};
const hosts = {
  Kerala: [
    'dmg.kerala.gov.in',
    'www.portal.dmg.kerala.gov.in',
    'etreasury.kerala.gov.in',
    'gad.kerala.gov.in',
    'ernakulam.nic.in',
    'kollam.nic.in',
  ],
  Rajasthan: [
    'mines.rajasthan.gov.in',
    'egras.rajasthan.gov.in',
    'sampark.rajasthan.gov.in',
  ],
};
export function directory(rows, state, district, task, now = Date.now()) {
  if (
    !Object.hasOwn(areas, state) ||
    !areas[state].includes(district) ||
    !Object.hasOwn(tasks, task)
  )
    return [];
  return rows
    .filter(
      (r) =>
        r?.state === state &&
        (r.kind === task || r.kind === 'office') &&
        (r.district === district ||
          (r.kind !== 'office' && r.district === null)),
    )
    .map((r) => {
      const date = Date.parse(r.checked);
      let url;
      try {
        url = new URL(r.url);
      } catch {
        return { problem: 'Invalid source link' };
      }
      if (
        !hosts[state].some((h) => url.origin === 'https://' + h) ||
        url.username ||
        url.password ||
        ![r.title, r.authority, r.summary, r.url, r.checked].every(
          (v) => typeof v === 'string' && v.trim(),
        ) ||
        !Number.isFinite(date) ||
        new Date(date).toISOString().slice(0, 10) !== r.checked ||
        date > now
      )
        return { problem: 'Incomplete or invalid source' };
      const problem =
        r.status === 'unavailable'
          ? 'Source unavailable'
          : r.status !== 'verified'
            ? 'Unverified source'
            : now - date >= 90 * 86400000
              ? 'Stale source'
              : '';
      return { ...r, problem };
    });
}
