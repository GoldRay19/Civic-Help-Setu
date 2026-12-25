export function getProgress(items, completedIds) {
  const total = items.length;

  const completed = items.filter((item) => completedIds.includes(item.id)).length;

  return { total, completed, percent: total ? Math.round((completed / total) * 100) : 0 };

}

export function matchesQuery(item, query) {
  const needle = String(query || '').trim().toLowerCase();

  return !needle || [item.label, item.detail].some((value) => String(value || '').toLowerCase().includes(needle));

}

export function buildPreparationSummary({ title, location, authority, observedOn, description, channel, completed }) {
  return [
    title,
    '',
    'Locality / ward: ' + (location || 'Not provided'),
    'Responsible authority: ' + (authority || 'Not yet verified'),
    'Date observed: ' + (observedOn || 'Not recorded'),
    'Complaint channel: ' + (channel || 'Not confirmed'),
    '',
    'Observation:',
    description || 'No observation entered.',
    '',
    'Completed preparation items:',
    ...(completed.length ? completed.map((item) => '- ' + item) : ['- None recorded']),
    '',
    'This is a citizen-prepared note only. It is not an official complaint, inspection result or service-status confirmation.'
  ].join('\n');

}
