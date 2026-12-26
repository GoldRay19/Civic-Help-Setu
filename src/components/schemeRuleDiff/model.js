import { computeServiceRuleDiff } from '../../services/serviceRuleDiffService';
import { safeHttpUrl } from '../../utils/safeContent';

const text = (v) => typeof v === 'string' && v.trim().length > 0;
const id = (v) => text(v) && /^[a-z0-9-]+$/.test(v);
const timestamp = (v) =>
  text(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().replace('.000Z', 'Z') === v;
export function historyFor(records, now = Date.now()) {
  if (!Array.isArray(records)) throw Error('Invalid archive');
  const seen = new Set();
  const dates = new Set();
  const versions = records
    .map((r) => {
      const {
        serviceId,
        authority,
        jurisdiction,
        versionId,
        title,
        note,
        url,
        effective,
        checked,
        status,
        rules,
      } = r;
      if (
        serviceId !== 'pm-kisan' ||
        authority !== 'Ministry of Agriculture and Farmers Welfare' ||
        jurisdiction !== 'India · National scheme' ||
        !id(versionId) ||
        !text(title) ||
        !text(note) ||
        !text(url) ||
        !safeHttpUrl(url).startsWith('https://pmkisan.gov.in/Documents/') ||
        !timestamp(effective + 'T00:00:00Z') ||
        !timestamp(checked) ||
        Date.parse(checked) > now ||
        ![
          'verified',
          'unavailable',
          'unverified',
          'incomplete',
          'superseded',
          'conflicting',
        ].includes(status) ||
        !Array.isArray(rules) ||
        !rules.length ||
        rules.some((c) => !id(c.ruleId) || !text(c.title) || !text(c.value)) ||
        new Set(rules.map((c) => c.ruleId)).size !== rules.length
      )
        throw Error('Invalid scheme record');
      const key = effective + '|' + safeHttpUrl(url);
      if (seen.has(versionId) || seen.has(key))
        throw Error('Duplicate scheme version');
      seen.add(versionId);
      seen.add(key);
      const flags = status === 'verified' ? [] : [status];
      if (now - Date.parse(checked) > 90 * 86400000) flags.push('stale');
      if (Date.parse(effective) > now) flags.push('future effective date');
      if (dates.has(effective)) dates.add('conflict:' + effective);
      dates.add(effective);
      return { ...r, flags };
    })
    .sort(
      (a, b) =>
        a.effective.localeCompare(b.effective) ||
        a.versionId.localeCompare(b.versionId),
    );
  return versions.map((r, i) => {
    const flags = new Set(r.flags);
    if (dates.has('conflict:' + r.effective)) flags.add('conflicting');
    if (
      versions
        .slice(i + 1)
        .some(
          (next) =>
            next.effective > r.effective &&
            next.status === 'verified' &&
            Date.parse(next.effective) <= now &&
            !dates.has('conflict:' + next.effective),
        )
    )
      flags.add('superseded');
    return { ...r, flags: [...flags] };
  });
}
export function compare(before, after) {
  if (
    before.serviceId !== after.serviceId ||
    before.authority !== after.authority ||
    before.jurisdiction !== after.jurisdiction ||
    before.effective > after.effective
  )
    throw Error('Incompatible versions');
  const diff = computeServiceRuleDiff(before, after);
  return [
    ...diff.modified.map((c) => [
      c.title,
      'Changed',
      c.previousValue,
      c.currentValue,
    ]),
    ...diff.added.map((c) => [
      c.title,
      'Added to snapshot',
      'Absent from excerpt',
      c.value,
    ]),
    ...diff.removed.map((c) => [
      c.title,
      'Removed from snapshot',
      c.value,
      'Absent from excerpt',
    ]),
    ...diff.unchanged.map((c) => [c.title, 'Unchanged', c.value, c.value]),
  ];
}
