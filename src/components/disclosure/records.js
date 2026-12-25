export const offices = {
  roads: { name: 'NDMC Civil Engineering', area: 'New Delhi Municipal Council area', category: 'Municipal road works', url: 'https://ndmc.gov.in/Departments/civili_responsibilities.aspx' },
  parks: { name: 'NDMC Horticulture', area: 'New Delhi Municipal Council area', category: 'Park maintenance', url: 'https://ndmc.gov.in/departments/horticulture.aspx' },
  pwd: { name: 'Delhi Public Works Department', area: 'Delhi • PWD roads only', category: 'Road works', url: 'https://pwd.delhi.gov.in/pwd/roads-pwd' },
  unknown: { name: 'Office to verify', area: 'Other or uncertain jurisdiction', category: 'Other records' },
};

export const stages = ['Submission', 'Transfer', 'Clarification', 'Partial response', 'Response', 'Appeal preparation'];
export const outcomes = ['Unanswered', 'Partial', 'Transferred', 'Answered'];

export function build(original, office, period, number) {
  const lines = original.split(/[;\n]+/).map(line => line.trim()).filter(Boolean);
  if (!lines.length || !period.trim() || !Object.hasOwn(offices, office)) throw Error('Add a record and a period.');
  if (lines.length > 30 || new Set(lines).size !== lines.length) throw Error('Use up to 30 distinct record items.');
  const items = lines.map((text, i) => ({ id: 'V' + number + '-' + (i + 1), text, office }));
  return { number, original, period, items };
}

export function draft(version) {
  return version.items.map(item => [
    item.id + ' · ' + offices[item.office].name,
    'Please provide a copy of the following existing record for ' + version.period.trim() + ' — ' + item.text,
  ].join('\n')).join('\n\n');
}

const words = text => text.normalize('NFKC').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || [];
export function analyse(item, reply) {
  const tokens = new Set(words(item.text).filter(word => word.length > 2));
  const lines = reply.split(/[\n.!?]+/);
  const hits = lines.filter(line => {
    const terms = new Set(words(line));
    return line.toUpperCase().split(/[^A-Z0-9-]+/).includes(item.id) ||
      [...tokens].filter(word => terms.has(word)).length >= Math.min(2, Math.max(1, tokens.size));
  });
  if (!hits.length) return 'Unanswered';
  const statuses = hits.map(line => {
    if (/\b(not|no|pending|refused|denied|unavailable)\b/i.test(line)) return 'Unanswered';
    if (/\b(partial|partly|partially|remaining|redacted)\b/i.test(line)) return 'Partial';
    if (/\b(transferred|forwarded)\b/i.test(line)) return 'Transferred';
    return 'Mention found';
  });
  return new Set(statuses).size === 1 ? statuses[0] : 'Mixed signals';
}

export function chronology(events) {
  return [...events].sort((a, b) => a.date.localeCompare(b.date));
}

export function matrix(version, events) {
  return version.items.map(item => {
    const last = chronology(events).filter(entry => entry.id === item.id && entry.status).at(-1);
    return { ...item, status: last?.status || 'Unanswered' };
  });
}
