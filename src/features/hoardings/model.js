import { safeHttpUrl } from '../../utils/safeContent';
export const city = 'Brihanmumbai Municipal Corporation';

const text = (v) => typeof v === 'string' && v.trim().length > 0;
export const day = (v) =>
  text(v) &&
  /^\d{4}-\d\d-\d\d$/.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().startsWith(v);
export function indiaDay(now) {
  return new Date(now + 330 * 60000).toISOString().slice(0, 10);
}
export function validity({ start, end }, today) {
  if (end && today > end)
    return 'Published period expired. Renewal and enforcement remain unconfirmed.';
  if (start && today < start) return 'Published period has not started.';
  if (!start || !end) return 'Validity incomplete. Verify with the ward.';
  return 'Within the listed dates. Current authorisation unconfirmed.';
}
export function parse({ records, sources }, now = Date.now()) {
  const refs = {};
  for (const [key, s] of Object.entries(sources)) {
    const url = safeHttpUrl(s.url);
    const trusted =
      key === 'emergency'
        ? 'www.mha.gov.in'
        : key === 'civic'
          ? 'dm.mcgm.gov.in'
          : null;
    if (
      !text(s.title) ||
      ![s.published, s.effective].every((d) => d === null || day(d)) ||
      !text(s.checked) ||
      !Number.isFinite(Date.parse(s.checked)) ||
      new Date(s.checked).toISOString().replace('.000Z', 'Z') !== s.checked ||
      Date.parse(s.checked) > now ||
      s.published > s.checked ||
      (s.url !== null &&
        !(trusted ? [trusted] : ['portal.mcgm.gov.in', 'www.mcgm.gov.in']).some(
          (h) => url.startsWith('https://' + h + '/'),
        ))
    )
      throw Error('Invalid source');
    refs[key] = {
      ...s,
      url,
      stale: now - Date.parse(s.checked) > 90 * 86400000,
    };
  }
  if (
    !['rules', 'index', 'tender', 'civic', 'emergency'].every((k) => refs[k]) ||
    new Set(records.map((r) => r.id)).size !== records.length
  )
    throw Error('Missing references or duplicate permits');
  return {
    sources: refs,
    records: records.map((r) => {
      if (
        r.body !== city ||
        ![r.id, r.reference, r.location].every(text) ||
        !r.wards.length ||
        !r.wards.every((w) => ['D', 'H/West'].includes(w)) ||
        !r.agencies.length ||
        !r.agencies.every(text) ||
        !r.notices.length ||
        new Set(r.notices.map((n) => n.version)).size !== r.notices.length
      )
        throw Error('Conflicting permit data');
      const notices = [...r.notices].sort((a, b) => b.version - a.version);
      for (const n of notices) {
        if (
          !Number.isInteger(n.version) ||
          n.version < 1 ||
          ![
            'Listing',
            'Renewal',
            'Suspension',
            'Removal',
            'Inspection',
            'Amendment',
          ].includes(n.kind) ||
          !text(n.note) ||
          !Object.hasOwn(refs, n.source) ||
          ['emergency', 'civic', 'rules', 'tender', 'index'].includes(
            n.source,
          ) ||
          (n.source === 'd' && !r.wards.includes('D')) ||
          (n.source === 'west' && !r.wards.includes('H/West')) ||
          ![n.date, n.start, n.end].every((v) => v === null || day(v)) ||
          (n.start && n.end && n.end < n.start) ||
          !text(n.size) ||
          !Number.isInteger(n.row) ||
          n.row < 1
        )
          throw Error('Invalid notice');
      }
      return { ...r, notices };
    }),
  };
}
export function select(records, ward, query) {
  const q = query.toLowerCase().trim();
  return records.filter(
    (r) =>
      (!ward || r.wards.includes(ward)) &&
      [r.id, r.body, r.reference, r.location, ...r.agencies].some((v) =>
        v.toLowerCase().includes(q),
      ),
  );
}
