export const noticeUrl = 'https://mines.gov.in/admin/download/6a2a7d55b84431781169493.pdf';

export const notices = [{
  id: 'mines-jan-vishwas', version: '2026-06-11', type: 'Notice', authority: 'Ministry of Mines',
  title: 'Draft rules under the Jan Vishwas amendments', published: '2026-06-11',
  deadline: '2026-07-11', channel: '', url: noticeUrl, reviewed: true,
  sections: [
    { anchor: 'Page 1, paragraph 2', page: 1, original: 'The amendments made to the MMDR Act and OAMDR Act',
      summary: 'The notice explains why the ministry is proposing changes to inquiry and penalty procedures.' },
    { anchor: 'Page 1, paragraph 3', page: 1, original: 'Accordingly, following draft rules',
      summary: 'The notice lists draft rules for the mines and offshore minerals laws. Read the annexures for the proposed procedures.' },
    { anchor: 'Page 1, paragraph 5', page: 1, original: 'on or before 11.07.2026',
      summary: 'The original notice invited comments from the public, state governments and mining stakeholders by 11 July 2026.' },
  ],
  groups: 'Public, state and UT governments, mining stakeholders and associations',
  annexures: ['Annexure 1 · MMDR draft rules', 'Annexure 2 · offshore draft rules',
    'Annexures 3–8 · consequential amendments to existing rules'],
  questions: ['Which proposed procedure needs clarification?', 'Which annexure and clause supports your comment?'],
}];

export const fields = ['title', 'published', 'deadline', 'channel', 'url', 'groups', 'annexures', 'sections'];

function officialUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password &&
      /(^|\.)(gov\.in|nic\.in)$/.test(url.hostname);
  } catch { return false; }
}

function validDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}

const text = value => typeof value === 'string' && value.trim().length > 0 && value.length <= 1000;

// Imported transcriptions remain unreviewed until checked against the original.
export function parseNotice(value) {
  if (!value || !text(value.id) || !text(value.authority) || !text(value.title) ||
      !['Notice', 'Corrigendum', 'Extension'].includes(value.type) ||
      !validDate(value.version) || !validDate(value.published) ||
      !officialUrl(value.url) || (value.deadline && !validDate(value.deadline)) ||
      (value.channel && !text(value.channel)) || (value.groups && !text(value.groups)) ||
      !Array.isArray(value.annexures) || !value.annexures.every(text) ||
      !Array.isArray(value.sections) || !value.sections.length ||
      !value.sections.every(s => s && text(s.anchor) && Number.isInteger(s.page) && s.page > 0 &&
        text(s.original) && text(s.summary))) return null;
  return {
    id: value.id, version: value.version, type: value.type, authority: value.authority,
    title: value.title, published: value.published, deadline: value.deadline || '',
    channel: value.channel || '', url: value.url, reviewed: false, groups: value.groups || '',
    annexures: [...value.annexures],
    sections: value.sections.map(({ anchor, page, original, summary }) => ({ anchor, page, original, summary })),
  };
}

export function changes(before, after) {
  if (!before) return [];
  return fields.filter(key => JSON.stringify(before[key]) !== JSON.stringify(after[key]))
    .map(key => ({ field: key, before: before[key], after: after[key] }));
}

export function addRevision(existing, next) {
  if (existing.some(n => n.id === next.id && n.version === next.version)) throw new Error('This version already exists.');
  if (!existing.some(n => n.id === next.id)) throw new Error('Use the ID of an existing consultation.');
  return [...existing, next].sort((a, b) => a.version.localeCompare(b.version));
}

export function addDraftRevision(history, author, body, evidence, anchor) {
  if (!text(author) || !text(body) || !text(anchor)) throw new Error('Add an author alias, comment and source anchor.');
  return [...history, { revision: history.length + 1, author: author.trim(), body: body.trim(),
    evidence, anchor, savedAt: new Date().toISOString() }];
}

export function safeEvidenceUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
}

export function mergeDrafts(existing, incoming, records) {
  if (!Array.isArray(incoming) || incoming.length > 200) throw new Error('Invalid draft history.');
  const allowed = new Set(records.flatMap(n => n.sections.map(s => n.url + '#page=' + s.page)));
  const result = [...existing];
  for (const r of incoming) {
    if (!r || !text(r.author) || !text(r.body) || !allowed.has(r.anchor) ||
        !text(r.savedAt) || Number.isNaN(Date.parse(r.savedAt)) || !Array.isArray(r.evidence) ||
        !r.evidence.every(e => e && text(e.title) && safeEvidenceUrl(e.url))) {
      throw new Error('Draft references must match a notice in this workspace.');
    }
    const item = { author: r.author, body: r.body, anchor: r.anchor, savedAt: r.savedAt,
      evidence: r.evidence.map(e => ({ title: e.title, url: safeEvidenceUrl(e.url) })) };
    if (!result.some(old => old.author === item.author && old.body === item.body &&
        old.savedAt === item.savedAt && old.anchor === item.anchor &&
        JSON.stringify(old.evidence) === JSON.stringify(item.evidence))) {
      result.push({ ...item, revision: result.length + 1 });
    }
  }
  return result;
}
