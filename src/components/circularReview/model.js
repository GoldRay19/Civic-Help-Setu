import { safeHttpUrl } from '../../utils/safeContent';
import { requirePermission } from '../../services/accessControl';

export const languages = { hi: 'Hindi', mr: 'Marathi' };
const glossary = {
  affiliated: { hi: 'संबद्ध', mr: 'संलग्न' },
  Yoga: { hi: 'योग', mr: 'योग' },
  Workshops: { hi: 'कार्यशालाएँ', mr: 'कार्यशाळा' },
};
export const notes = [
  'Pending',
  'Meaning matches',
  'Check terminology',
  'Check missing context',
  'Withhold translation',
];
const text = (v) => typeof v === 'string' && v.trim().length > 0;
const valid = (v) =>
  text(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().replace('.000Z', 'Z') === v;

export function catalogue(records, now = Date.now()) {
  if (!Array.isArray(records)) throw Error('Invalid catalogue');
  const groups = new Map();
  for (const r of records) {
    const {
      id,
      authority,
      jurisdiction,
      url,
      published,
      checked,
      version,
      status,
      title,
      clauses,
      reason,
    } = r;
    const match = /^Acad-(\d+)\/(\d{4})$/.exec(id);
    if (
      !match ||
      authority !== 'Central Board of Secondary Education' ||
      jurisdiction !== 'India · CBSE-affiliated schools only' ||
      safeHttpUrl(url) !==
        'https://cbseacademic.nic.in/web_material/Circulars/' +
          match[2] +
          '/' +
          match[1] +
          '_Circular_' +
          match[2] +
          '.pdf' ||
      !valid(published + 'T00:00:00Z') ||
      !published.startsWith(match[2]) ||
      !valid(checked) ||
      Date.parse(checked) > now ||
      Date.parse(checked) < Date.parse(published) ||
      !Number.isSafeInteger(version) ||
      version < 1 ||
      !text(title) ||
      !text(reason) ||
      ![
        'verified',
        'incomplete',
        'unverified',
        'unavailable',
        'conflicting',
        'superseded',
      ].includes(status) ||
      !Array.isArray(clauses) ||
      !clauses.length ||
      new Set(clauses.map((c) => c.id)).size !== clauses.length ||
      clauses.some(
        (c) =>
          !text(c.id) ||
          !text(c.source) ||
          !Object.hasOwn(glossary, c.term) ||
          !c.source.includes(c.term) ||
          Object.keys(languages).some(
            (lang) => c[lang] != null && !text(c[lang]),
          ),
      )
    )
      throw Error('Invalid circular');
    const versions = groups.get(id) || [];
    if (versions.some((old) => old.version === version))
      throw Error('Duplicate circular revision');
    const flags = status === 'verified' ? [] : [status];
    if (now - Date.parse(checked) > 90 * 86400000) flags.push('stale');
    versions.push({ ...r, flags });
    groups.set(id, versions);
  }
  return [...groups.values()].flatMap((group) =>
    group
      .sort((a, b) => b.version - a.version)
      .map((r, i) => {
        if (i && r.checked > group[i - 1].checked)
          throw Error('Invalid history');
        return i ? { ...r, flags: [...r.flags, 'superseded'] } : r;
      }),
  );
}

export function align(row, lang) {
  if (!Object.hasOwn(languages, lang)) throw Error('Unsupported language');
  const expected = glossary[row.term][lang];
  const draft = row[lang];
  const flags = [];
  if (!draft) flags.push('Incomplete translation');
  else {
    if (
      !draft
        .normalize()
        .split(/[\s।,]+/u)
        .includes(expected.normalize())
    )
      flags.push('Check glossary wording');
    const numbers = (s) => (s.match(/\d+/g) || []).join(',');
    if (numbers(row.source) !== numbers(draft)) flags.push('Check numbers');
  }
  return { expected, draft, flags };
}

export function reviewPacket(record, lang, choices) {
  requirePermission('civictranslationmemory.review');
  if (
    !Array.isArray(choices) ||
    choices.length !== record.clauses.length ||
    record.clauses.some(
      (row, i) =>
        !notes.slice(1).includes(choices[i]) ||
        (choices[i] === notes[1] &&
          (record.flags.length || align(row, lang).flags.length)),
    )
  )
    throw Error('Resolve review flags');
  return {
    id: record.id,
    version: record.version,
    lang,
    choices,
    source: record.url,
    created: new Date().toISOString(),
    status: 'Editorial draft only',
  };
}
