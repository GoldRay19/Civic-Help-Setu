export const TYPES = ['course', 'certification', 'placement', 'outcome'];
export const JURISDICTIONS = ['national', 'delhi'];
export const CHECKS = ['source', 'period', 'denominator', 'authority'];
export const REASONS = ['incorrect_value', 'wrong_period', 'source_changed', 'missing_context', 'other'];
export const GUIDANCE = [
  { id: 'dgt-cts', title: 'Craftsmen Training Scheme', authority: 'Directorate General of Training',
    jurisdiction: 'national', type: 'course', url: 'https://www.dgt.gov.in/en/CTS',
    publishedOn: null, verifiedOn: '2026-12-29', version: 1, kind: 'guidance',
    summary: 'DGT describes national training standards and state or UT administration of ITIs.' },
  { id: 'ncvet-adoption-2024', title: 'Guidelines on Adoption of Qualifications', authority: 'NCVET',
    jurisdiction: 'national', type: 'certification', url: 'https://ncvet.gov.in/wp-content/uploads/2024/12/Guidelines-on-Adoption-of-Qualifications-2024.pdf',
    publishedOn: '2024-12-26', verifiedOn: '2026-12-29', version: 1, kind: 'official_guidance',
    summary: 'A dated notification on adoption of qualifications by awarding bodies. Check for later revisions.' },
  { id: 'pmkvy-stt-placement', title: 'PMKVY 1–3 reported STT placement',
    authority: 'Ministry of Skill Development and Entrepreneurship, via PIB', jurisdiction: 'national', type: 'placement',
    url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2238230', publishedOn: '2026-03-11',
    verifiedOn: '2026-12-29', version: 1, kind: 'published_claim', period: 'FY 2015-16 to FY 2021-22',
    cohort: 'PMKVY 1–3 STT', value: 42.8, unit: 'percent', denominator: 'STT certified',
    summary: 'The ministry reported placement among certified short-term training candidates for the first three versions.' },
  { id: 'pmkvy-survey-outcome', title: 'PMKVY 2.0 surveyed sector placement',
    authority: 'Ministry of Skill Development and Entrepreneurship, via PIB', jurisdiction: 'national', type: 'outcome',
    url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2238230', publishedOn: '2026-03-11',
    verifiedOn: '2026-12-29', version: 1, kind: 'published_claim', period: 'PMKVY 2.0',
    cohort: 'Surveyed candidates', value: 70.5, unit: 'percent', denominator: 'Surveyed candidates',
    summary: 'The ministry cited an independent evaluation of placement in the desired skill sector among surveyed candidates.' },
  { id: 'delhi-iti-placement-2022-electrician', title: 'Arab Ki Sarai ITI · Electrician placement',
    authority: 'ITI Arab Ki Sarai, Government of NCT of Delhi', jurisdiction: 'delhi', type: 'placement',
    url: 'https://itinizamuddin.delhi.gov.in/itinizamuddin/placement',
    publishedOn: null, verifiedOn: '2026-12-29', version: 1, kind: 'published_claim',
    period: '2022-23', cohort: 'Electrician', value: 58, unit: 'percent', denominator: 'unspecified',
    summary: 'The institution reports a placement percentage for this trade and period. The denominator is not stated.' },
];
export const SOURCE_HOSTS = {
  national: ['www.pib.gov.in', 'www.dgt.gov.in', 'dgt.gov.in', 'ncvet.gov.in', 'kaushalverse.ncvet.gov.in'],
  delhi: ['itinizamuddin.delhi.gov.in', 'itilhrg.delhi.gov.in', 'delhi.gov.in'],
};

export function dateValid(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value + 'T00:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
}
export function officialUrl(value, jurisdiction) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port && (!url.search || (url.hostname === 'www.pib.gov.in' && url.pathname === '/PressReleasePage.aspx' && /^\?PRID=\d{7}$/.test(url.search))) && !url.hash
      && (SOURCE_HOSTS[jurisdiction] || []).includes(url.hostname);
  } catch { return false; }
}
export function safeText(value, max = 200) {
  return typeof value === 'string' && value.length <= max && !/[<>@]/.test(value)
    && !/(?:\d[ -]?){8,}/.test(value.replace(/\b\d{4}-\d{2}-\d{2}\b/g, (date) => dateValid(date) ? '' : date)) && !/\b[A-Z]{5}\d{4}[A-Z]\b/i.test(value)
    && !/\b(?:password|otp|passcode|secret|cvv|bank account)\s*[:=]?\s*\S+/i.test(value)
    && Array.from(value).every((c) => c.charCodeAt(0) >= 32);
}
export function validateRecord(r) {
  if (!r || typeof r !== 'object') return ['Invalid record'];
  const errors = [];
  if (typeof r.id !== 'string' || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(r.id)) errors.push('Invalid ID');
  if (!TYPES.includes(r.type) || !JURISDICTIONS.includes(r.jurisdiction)) errors.push('Invalid mapping');
  if (![r.title, r.authority, r.summary].every((v) => safeText(v) && v.trim())) errors.push('Invalid text');
  if (!officialUrl(r.url, r.jurisdiction)) errors.push('Invalid official URL');
  if (!dateValid(r.verifiedOn) || (r.publishedOn != null && !dateValid(r.publishedOn))
    || (r.publishedOn && r.publishedOn > r.verifiedOn)) errors.push('Invalid dates');
  if (!Number.isSafeInteger(r.version) || r.version < 1) errors.push('Invalid version');
  if (r.status && !['retired', 'conflicting', 'uncertain', 'unavailable'].includes(r.status)) errors.push('Invalid status');
  if (!['guidance', 'official_guidance', 'published_claim'].includes(r.kind)) errors.push('Invalid kind');
  if (r.value != null && (!Number.isFinite(r.value) || r.value < 0 || r.value > 100 || r.unit !== 'percent')) errors.push('Invalid value');
  return errors;
}
export function freshness(record, today = new Date().toISOString().slice(0, 10)) {
  if (validateRecord(record).length) return 'unverified';
  if (record.status === 'retired') return 'retired';
  if (record.status === 'conflicting') return 'conflicting';
  if (record.status === 'uncertain') return 'uncertain';
  if (record.status === 'unavailable') return 'unavailable';
  const age = (Date.parse(today) - Date.parse(record.verifiedOn)) / 86400000;
  return !Number.isFinite(age) || age < 0 || age > 90 ? 'stale' : 'dated_reference';
}
export function searchRecords(records, { query = '', jurisdiction = '', type = '', status = '', sort = 'title' } = {}, today) {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  return records.filter((r) => (!jurisdiction || r.jurisdiction === jurisdiction) && (!type || r.type === type)
    && (!status || freshness(r, today) === status)
    && words.every((word) => [r.title, r.authority, r.summary, r.period, r.cohort, r.type].join(' ').toLowerCase().includes(word)))
    .sort((a, b) => (sort === 'date' ? b.verifiedOn.localeCompare(a.verifiedOn) : a.title.localeCompare(b.title))
      || a.id.localeCompare(b.id));
}
export function compareClaim(record, draft, today) {
  if (!record || record.kind !== 'published_claim' || freshness(record, today) !== 'dated_reference') return 'No current reviewed claim available for comparison.';
  if (!draft.period || !draft.cohort || !draft.denominator || draft.denominator === 'unspecified'
    || record.denominator === 'unspecified' || draft.period !== record.period
    || draft.cohort.toLowerCase() !== record.cohort?.toLowerCase() || draft.denominator !== record.denominator) {
    return 'Comparison uncertain. Period, cohort and denominator must match.';
  }
  if (!Number.isFinite(draft.value) || draft.value < 0 || draft.value > 100 || !Number.isFinite(record.value)) return 'Same stated scope. Enter a reported percentage to compare.';
  const difference = Math.round((draft.value - record.value) * 100) / 100;
  return 'Same stated scope. Your unverified value differs by ' + difference + ' percentage points.';
}
export function validateDraft(d = {}) {
  const keys = ['recordId', 'period', 'cohort', 'denominator', 'value', 'note', 'actionDate', 'action', 'checks'];
  return d && typeof d === 'object' && !Array.isArray(d) && Object.keys(d).every((k) => keys.includes(k))
    && ['recordId', 'period', 'cohort', 'denominator', 'note', 'action'].every((k) => d[k] == null || safeText(d[k], k === 'note' ? 300 : 100))
    && (d.value == null || (Number.isFinite(d.value) && d.value >= 0 && d.value <= 100))
    && (d.checks == null || (Array.isArray(d.checks) && d.checks.length <= CHECKS.length
      && new Set(d.checks).size === d.checks.length && d.checks.every((c) => CHECKS.includes(c))))
    && (!d.actionDate || dateValid(d.actionDate));
}
export function authorityFor(record) {
  if (record?.jurisdiction === 'delhi') return 'Ask the issuing institution or Delhi training directorate about the applicable scheme.';
  if (record?.type === 'certification') return 'Check the issuing awarding body and NCVET guidance for the relevant qualification.';
  if (record?.type === 'course') return 'For CTS standards consult DGT. Local ITI administration rests with the state or UT.';
  return record?.id?.startsWith('pmkvy-') ? 'For PMKVY, ask the programme authority at MSDE. Confirm the scheme and period first.' : 'Contact the authority named in the source and confirm the applicable scheme.';
}
export function summarize(record, draft, date) {
  return ['Evidence and action summary · ' + date, record ? record.title : 'No record selected',
    record ? 'Source: ' + record.url : '', record ? 'Reference reviewed: ' + record.verifiedOn : '',
    'Comparison: ' + compareClaim(record, draft, date), 'Checklist: ' + (draft.checks ?? []).join(', '), draft.actionDate ? 'Planned date: ' + draft.actionDate : '', 'Action: ' + (draft.action || 'Review source and contact the responsible authority.')].filter(Boolean).join('\n');
}
