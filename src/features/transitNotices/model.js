import { safeHttpUrl } from '../../utils/safeContent';
export const stages = {
  relocation: ['Relocation', 'स्थलांतर'],
  rent: ['Rent assistance', 'भाडे सहाय्य'],
  allotment: ['Allotment', 'वाटप'],
  possession: ['Possession', 'ताबा'],
};
const text = (v) => typeof v === 'string' && v.trim().length > 0;
const pair = (v) => Array.isArray(v) && v.length === 2 && v.every(text);
export const day = (v) =>
  text(v) &&
  /^\d{4}-\d\d-\d\d$/.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().startsWith(v);
export function parse({ sources, projects }, now = Date.now()) {
  const refs = {};
  for (const [id, s] of Object.entries(sources)) {
    if (
      !text(s.title) ||
      !text(s.checked) ||
      !Number.isFinite(Date.parse(s.checked)) ||
      new Date(s.checked).toISOString().replace('.000Z', 'Z') !== s.checked ||
      Date.parse(s.checked) > now ||
      ![s.date, s.publication, s.effective].every(
        (d) => d === null || day(d),
      ) ||
      s.publication > s.checked ||
      s.date > s.checked
    )
      throw Error('Invalid source date');
    const url = safeHttpUrl(s.url);
    if (s.url !== null && !/^https:\/\/(www\.)?mhada\.gov\.in\//.test(url))
      throw Error('Untrusted link');
    refs[id] = {
      ...s,
      url: s.unavailable ? null : url,
      stale: now - Date.parse(s.checked) > 90 * 86400000,
    };
  }
  if (
    !['worli', 'meeting', 'board'].every((id) => Object.hasOwn(refs, id)) ||
    !Array.isArray(projects)
  )
    throw Error('Missing sources');
  const groups = new Map();
  for (const p of projects) {
    if (
      ![p.id, p.reference, p.authority].every(text) ||
      p.jurisdiction !== 'Mumbai, Maharashtra' ||
      !Object.hasOwn(refs, p.source) ||
      !Object.hasOwn(refs, p.contact) ||
      !Number.isInteger(p.version) ||
      p.version < 1 ||
      ![p.name, p.category, p.gap].every(pair) ||
      !p.phases.length ||
      new Set(p.phases.map((f) => f.id)).size !== p.phases.length
    )
      throw Error('Invalid project');
    for (const phase of p.phases) {
      if (
        !text(phase.id) ||
        !pair(phase.label) ||
        !phase.events.length ||
        phase.events.some(
          (e) =>
            !Object.hasOwn(stages, e.stage) ||
            !pair(e.summary) ||
            (e.date !== null && !day(e.date)),
        )
      )
        throw Error('Invalid phase');
    }
    const revisions = groups.get(p.id) || [];
    if (revisions.some((r) => r.version === p.version))
      throw Error('Conflicting versions');
    revisions.push(p);
    groups.set(p.id, revisions);
  }
  return {
    sources: refs,
    projects: Array.from(groups.values(), (items) => {
      const [current, ...history] = items.sort((a, b) => b.version - a.version);
      return { ...current, history };
    }),
  };
}
export function filter(projects, q) {
  const terms = q.toLowerCase().trim().split(/\s+/);
  return projects.filter((p) =>
    terms.every((t) =>
      [...p.name, p.authority, p.jurisdiction, p.reference]
        .join(' ')
        .toLowerCase()
        .includes(t),
    ),
  );
}
