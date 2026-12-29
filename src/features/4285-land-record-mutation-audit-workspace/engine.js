export const EMPTY_EVENT = { date: '', stage: 'Application submitted', description: '', reference: '' };
export const EMPTY_SOURCE = { title: '', authority: '', jurisdiction: '', url: '', verifiedOn: '' };

export function validateEvent(event) {
  const errors = [];
  if (!event.date || Number.isNaN(Date.parse(event.date))) errors.push('Enter a valid event date.');
  if (!event.description.trim()) errors.push('Describe what the record or notice says.');
  if (event.date && Date.parse(event.date) > Date.now()) errors.push('An audit event cannot be dated in the future.');
  return { valid: errors.length === 0, errors };
}

export function validateSource(source) {
  const errors = [];
  if (!source.title.trim()) errors.push('Enter the source title.');
  if (!source.authority.trim()) errors.push('Enter the issuing authority.');
  if (!source.jurisdiction.trim()) errors.push('Enter the jurisdiction covered by the source.');
  try {
    const parsed = new URL(source.url);
    if (parsed.protocol !== 'https:') errors.push('Use an HTTPS official-source URL.');
  } catch { errors.push('Enter a valid source URL.'); }
  if (!source.verifiedOn || Number.isNaN(Date.parse(source.verifiedOn))) errors.push('Enter the date this source was checked.');
  return { valid: errors.length === 0, errors };
}

export function sortEvents(events) {
  return [...events].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

export function sourceIsStale(source, now = new Date()) {
  if (!source.verifiedOn) return true;
  const age = (now - new Date(source.verifiedOn)) / 86400000;
  return age < 0 || age > 180;
}

export function buildCaseSummary({ parcelLabel, jurisdiction, events, sources, notes }) {
  const timeline = sortEvents(events).map((event) =>
    `- ${event.date} | ${event.stage}: ${event.description}${event.reference ? ` (Reference: ${event.reference})` : ''}`
  );
  const references = sources.map((source) =>
    `- ${source.title} — ${source.authority} (${source.jurisdiction}); checked ${source.verifiedOn}; ${source.url}`
  );
  return [
    'LAND RECORD MUTATION — PREPARATION SUMMARY',
    'This is a private preparation aid, not a title opinion or a government filing.',
    `Parcel / record label: ${parcelLabel || 'Not provided'}`,
    `Jurisdiction: ${jurisdiction || 'Not provided'}`,
    '',
    'CHRONOLOGY',
    ...(timeline.length ? timeline : ['- No events recorded.']),
    '',
    'OFFICIAL SOURCES (verify before relying on them)',
    ...(references.length ? references : ['- No sources recorded.']),
    '',
    'DRAFT NOTES FOR USER REVIEW',
    notes || 'No notes provided.',
    '',
    'Do not include Aadhaar numbers, passwords, payment details, or another person’s private information.',
  ].join('\n');
}
