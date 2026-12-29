export const areas = {
  Goa: ['North Goa', 'South Goa'],
  Kerala: ['Wayanad', 'Ernakulam'],
};
export const tasks = {
  verification: {
    title: 'Verification, stamping and fees',
    kinds: ['verify', 'validity', 'fee', 'portal'],
    tip: 'Verification checks the instrument. Stamping records the official check. Compare the mark, instrument description and certificate due date. Keep the last certificate and purchase receipt handy. Ask the office which documents apply.',
  },
  repair: {
    title: 'Find a licensed repairer',
    kinds: ['repair', 'provider'],
    tip: 'Request a licence reference and a written estimate privately. Keep the repair receipt. Before using the instrument again, check with the Inspector whether another verification or stamp is required.',
  },
  camps: {
    title: 'Camp schedules',
    kinds: ['schedule', 'portal', 'camp'],
    tip: 'Confirm your instrument category, appointment, venue, documents and payment channel before travel. A published notice does not guarantee a slot.',
  },
  complaint: {
    title: 'Report a suspected violation',
    kinds: ['complaint'],
    tip: 'Keep the receipt, date, general location and a factual description privately. Avoid confrontation. Describe the discrepancy without accusing anyone. Keep a complaint reference for follow-up.',
  },
};
const hosts = {
  Goa: ['clm.goa.gov.in'],
  Kerala: ['lmd.kerala.gov.in', 'lmoms.kerala.gov.in', 'www.prd.kerala.gov.in'],
};
function day(value) {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d\d-\d\d$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  );
}
export function directory(rows, state, district, task, now = Date.now()) {
  if (
    !Array.isArray(rows) ||
    !Object.hasOwn(areas, state) ||
    !areas[state].includes(district) ||
    !Object.hasOwn(tasks, task)
  )
    throw Error('Unsupported selection');
  const today = new Date(now + 330 * 60000).toISOString().slice(0, 10);
  const selected = rows.filter(
    (r) =>
      r?.state === state &&
      (!r.district || r.district === district) &&
      (r.kind === 'office' || tasks[task].kinds.includes(r.kind)),
  );
  return selected
    .map((r) => {
      try {
        const url = new URL(r.url);
        if (
          !hosts[state].includes(url.hostname) ||
          url.protocol !== 'https:' ||
          url.username ||
          url.password ||
          url.port ||
          ![r.title, r.summary, r.authority].every(
            (s) => typeof s === 'string' && s.trim(),
          ) ||
          !day(r.checked) ||
          r.checked > today
        )
          throw Error();
        const camp = r.kind === 'camp';
        if (
          camp &&
          (!r.district ||
            !day(r.published) ||
            r.published > r.checked ||
            !day(r.date) ||
            r.date < r.published ||
            !/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time))
        )
          throw Error();
        const provider = r.kind === 'provider';
        if (
          provider &&
          (!r.district ||
            !day(r.expires) ||
            url.hostname === 'www.prd.kerala.gov.in')
        )
          throw Error();
        const stale =
          Date.parse(today) - Date.parse(r.checked) >=
          (camp ? 7 : provider ? 30 : 90) * 86400000;
        const past = camp && r.date < today;
        const problem =
          r.status === 'unavailable'
            ? 'Source unavailable'
            : r.status === 'cancelled'
              ? 'Cancelled'
              : r.status !== 'reviewed'
                ? 'Unverified'
                : provider && r.expires < today
                  ? 'Licence expired'
                  : stale
                    ? 'Source review overdue'
                    : '';
        return { ...r, past, problem };
      } catch {
        return { kind: r.kind, problem: 'Invalid directory record' };
      }
    })
    .sort(
      (a, b) =>
        Number(!!a.past) - Number(!!b.past) ||
        (a.date || '').localeCompare(b.date || ''),
    );
}
