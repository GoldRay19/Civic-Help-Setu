export const DISTRICT_TRANSPORT_SCHEMA_VERSION = 1;
export const SOURCE_STALE_AFTER_DAYS = 90;
export const MAX_NOTICE_RECORDS = 100;
export const MAX_TIMELINE_EVENTS = 250;
export const MAX_TEXT_LENGTH = 2000;

export const RECORD_KINDS = Object.freeze({
  OFFICIAL_NOTICE: 'official_notice',
  USER_NOTE: 'user_note',
  COMMUNITY_OBSERVATION: 'community_observation',
});

export const RECORD_KIND_LABELS = Object.freeze({
  official_notice: 'Official notice reference (user-entered; not independently verified)',
  user_note: 'Private user note',
  community_observation: 'Community observation (not an official finding)',
});

export const CHANGE_TYPES = Object.freeze({
  route_withdrawal: 'Route withdrawal or consolidation',
  stop_removal: 'Stop removal or relocation',
  frequency_change: 'Frequency or service-hour change',
  timetable_change: 'Timetable change',
  fare_or_transfer_change: 'Fare or transfer arrangement change',
  accessibility_change: 'Accessibility or vehicle allocation change',
  other: 'Other published service change',
});

export const PROCESS_STAGES = Object.freeze({
  notice_reviewed: 'Notice or record reviewed',
  enquiry_prepared: 'Enquiry prepared',
  objection_drafted: 'Objection or comment drafted',
  submission_recorded: 'User recorded an external submission',
  acknowledgement_recorded: 'User recorded an acknowledgement',
  corrigendum_recorded: 'Amendment or corrigendum noted',
  response_recorded: 'User recorded an authority response',
  follow_up_prepared: 'Follow-up prepared',
  escalation_prepared: 'Escalation preparation noted',
});

export const ACTOR_TYPES = Object.freeze({
  resident: 'Resident or passenger note',
  community: 'Community group observation',
  operator: 'Transport operator or undertaking',
  district_transport_authority: 'District transport authority',
  regional_transport_authority: 'Regional transport authority',
  state_transport_department: 'State or Union Territory transport department',
  other_public_authority: 'Other public authority',
});

export const DOCUMENT_CATEGORIES = Object.freeze({
  source_notice: 'Published notice or corrigendum',
  route_map: 'Current and proposed route or stop map',
  timetable: 'Published timetable or service-frequency information',
  accessibility: 'Published accessibility or vehicle information',
  impact_reference: 'Non-sensitive public-service impact reference',
  submission_copy: 'User-held copy of an enquiry or comment',
  acknowledgement: 'User-held acknowledgement or response reference',
});

const SENSITIVE_PATTERNS = Object.freeze([
  { label: 'identity number', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { label: 'phone number', regex: /(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/ },
  { label: 'email address', regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i },
  { label: 'bank or payment detail', regex: /\b(?:account|ifsc|upi|card)\b.{0,24}\b\d{6,}\b/i },
  { label: 'credential', regex: /\b(?:otp|password|passcode|pin\s*code|access[_-]?token)\b/i },
]);

export function scanSensitiveText(value = '') {
  const text = typeof value === 'string' ? value : '';
  return SENSITIVE_PATTERNS.filter(({ regex }) => regex.test(text)).map(({ label }) => label);
}

export function isValidIsoDate(value, { allowEmpty = false } = {}) {
  if (allowEmpty && (value === '' || value === null || value === undefined)) return true;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function isSafeHttpsUrl(value, { allowEmpty = false } = {}) {
  if (allowEmpty && !String(value || '').trim()) return true;
  try {
    const url = new URL(String(value || '').trim());
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

function clean(value, max = MAX_TEXT_LENGTH) {
  if (typeof value !== 'string') return '';
  const safe = Array.from(value).filter((character) => {
    const code = character.charCodeAt(0);
    return !(code <= 8 || code === 11 || code === 12 || (code >= 14 && code <= 31));
  }).join('');
  return safe.trim().slice(0, max);
}

function makeId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function getSourceFreshness(record, referenceDate = new Date()) {
  if (record?.recordKind !== RECORD_KINDS.OFFICIAL_NOTICE) return 'not_applicable';
  if (record?.sourceStatus === 'conflicting' || record?.sourceStatus === 'unavailable') return record.sourceStatus;
  if (!record?.sourceUrl || !isValidIsoDate(record.lastVerifiedDate)) return 'unverified';
  const ref = referenceDate instanceof Date ? referenceDate : new Date(referenceDate);
  if (!Number.isFinite(ref.getTime())) return 'unknown';
  const verified = new Date(`${record.lastVerifiedDate}T00:00:00.000Z`);
  if (verified.getTime() > ref.getTime()) return 'invalid_verification_date';
  const ageDays = Math.floor((ref.getTime() - verified.getTime()) / 86400000);
  return ageDays > SOURCE_STALE_AFTER_DAYS ? 'stale' : 'user_checked';
}

export function validateNoticeRecord(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { valid: false, errors: ['Notice or record must be an object.'] };
  }
  const errors = [];
  if (!Object.values(RECORD_KINDS).includes(input.recordKind)) errors.push('Choose a record type.');
  if (!Object.hasOwn(CHANGE_TYPES, input.changeType)) errors.push('Choose a service-change category.');
  const title = clean(input.title, 180);
  const authority = clean(input.authority, 140);
  const state = clean(input.state, 100);
  const district = clean(input.district, 120);
  const locality = clean(input.locality, 120);
  const route = clean(input.route, 160);
  const summary = clean(input.summary, MAX_TEXT_LENGTH);
  const consultationDeadlineText = clean(input.consultationDeadlineText, 160);
  const hearingDetails = clean(input.hearingDetails, 240);
  const submissionChannel = clean(input.submissionChannel, 160);
  const fieldLimits = [
    ['title', input.title, 180], ['authority', input.authority, 140], ['state', input.state, 100],
    ['district', input.district, 120], ['locality', input.locality, 120], ['route', input.route, 160],
    ['summary', input.summary, MAX_TEXT_LENGTH], ['source title', input.sourceTitle, 180],
    ['source URL', input.sourceUrl, 1000], ['correction-route label', input.correctionRouteLabel, 160],
    ['correction-route URL', input.correctionRouteUrl, 1000], ['deadline wording', input.consultationDeadlineText, 160],
    ['hearing details', input.hearingDetails, 240], ['submission channel', input.submissionChannel, 160],
    ['submission-route URL', input.submissionRouteUrl, 1000],
  ];
  fieldLimits.forEach(([label, value, max]) => {
    if (typeof value === 'string' && value.length > max) errors.push(`${label} must be ${max} characters or fewer.`);
  });
  if (!title) errors.push('Enter a notice or record title.');
  if (!authority) errors.push('Enter the authority as named in the source, or record that it is unknown.');
  if (!state || !district) errors.push('Enter the relevant State/UT and district, or use “Unknown”.');
  if (!locality) errors.push('Enter the affected locality or write “Unknown”.');
  if (!route) errors.push('Enter the route or corridor, or write “Unknown”.');
  if (String(input.summary || '').length > MAX_TEXT_LENGTH) errors.push('Summary is too long.');
  if (!isSafeHttpsUrl(input.sourceUrl, { allowEmpty: input.recordKind !== RECORD_KINDS.OFFICIAL_NOTICE })) {
    errors.push('Official notice references must use a safe HTTPS URL.');
  }
  if (!isSafeHttpsUrl(input.correctionRouteUrl, { allowEmpty: true })) {
    errors.push('Correction or reporting routes must use a safe HTTPS URL.');
  }
  if (!isSafeHttpsUrl(input.submissionRouteUrl, { allowEmpty: true })) {
    errors.push('Submission routes must use a safe HTTPS URL.');
  }
  if (Boolean(clean(input.correctionRouteLabel, 160)) !== Boolean(clean(input.correctionRouteUrl, 1000))) {
    errors.push('Enter both the published correction-route label and URL, or leave both blank.');
  }
  if (Boolean(submissionChannel) !== Boolean(clean(input.submissionRouteUrl, 1000))) {
    errors.push('Enter both a published submission-channel label and URL, or leave both blank.');
  }
  for (const [label, value] of [
    ['publication date', input.publicationDate],
    ['effective date', input.effectiveDate],
    ['last-checked date', input.lastVerifiedDate],
    ['published consultation date', input.consultationDeadline],
    ['hearing date', input.hearingDate],
  ]) {
    if (!isValidIsoDate(value, { allowEmpty: true })) errors.push(`Enter a valid ${label} or leave it unknown.`);
  }
  if (input.sourceStatus && !['unverified', 'conflicting', 'unavailable'].includes(input.sourceStatus)) {
    errors.push('Choose a supported source status.');
  }
  if (input.supersedesId && input.supersedesId === input.id) errors.push('A record cannot supersede itself.');

  const sensitiveFields = [
    title,
    authority,
    state,
    district,
    locality,
    route,
    summary,
    clean(input.sourceTitle, 180),
    clean(input.sourceUrl, 1000),
    clean(input.correctionRouteUrl, 1000),
    consultationDeadlineText,
    hearingDetails,
    submissionChannel,
    clean(input.submissionRouteUrl, 1000),
  ];
  const sensitive = sensitiveFields.flatMap((value) => scanSensitiveText(value));
  if (sensitive.length) errors.push(`Remove sensitive ${[...new Set(sensitive)].join(', ')} from this public-information workspace.`);

  if (errors.length) return { valid: false, errors };
  return {
    valid: true,
    errors: [],
    value: {
      id: input.id || makeId('transport-notice'),
      recordKind: input.recordKind,
      title,
      authority,
      state,
      district,
      locality,
      route,
      changeType: input.changeType,
      summary,
      sourceTitle: clean(input.sourceTitle, 180) || title,
      sourceUrl: clean(input.sourceUrl, 1000),
      publicationDate: clean(input.publicationDate, 10),
      effectiveDate: clean(input.effectiveDate, 10),
      consultationDeadline: clean(input.consultationDeadline, 10),
      consultationDeadlineText,
      hearingDate: clean(input.hearingDate, 10),
      hearingDetails,
      submissionChannel,
      submissionRouteUrl: clean(input.submissionRouteUrl, 1000),
      lastVerifiedDate: clean(input.lastVerifiedDate, 10),
      sourceStatus: input.sourceStatus || 'unverified',
      correctionRouteLabel: clean(input.correctionRouteLabel, 160),
      correctionRouteUrl: clean(input.correctionRouteUrl, 1000),
      supersedesId: clean(input.supersedesId, 100),
      enteredAt: input.enteredAt || new Date().toISOString(),
      provenance: input.recordKind === RECORD_KINDS.OFFICIAL_NOTICE ? 'user_entered_source_reference' : input.recordKind,
      version: Number.isInteger(input.version) && input.version > 0 ? input.version : 1,
      history: Array.isArray(input.history) ? input.history : [],
    },
  };
}

export function validateTimelineEvent(input = {}, existingEvents = []) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { valid: false, errors: ['Timeline entry must be an object.'] };
  }
  const prior = Array.isArray(existingEvents) ? existingEvents : [];
  const errors = [];
  if (!Object.hasOwn(PROCESS_STAGES, input.stage)) errors.push('Choose a supported process stage.');
  if (!Object.hasOwn(ACTOR_TYPES, input.actor)) errors.push('Choose an actor category, not a person’s name.');
  if (!isValidIsoDate(input.date)) errors.push('Enter a valid event date.');
  if (input.date && isValidIsoDate(input.date) && input.date > new Date().toISOString().slice(0, 10)) {
    errors.push('The event date cannot be in the future.');
  }
  if (!Object.values(RECORD_KINDS).includes(input.recordKind)) errors.push('Choose whether this is an official record reference, private note, or community observation.');
  if (typeof input.noticeId !== 'string' || !input.noticeId.trim()) errors.push('Choose a notice or record for this history entry.');
  if (typeof input.note === 'string' && input.note.length > 500) errors.push('Timeline note must be 500 characters or fewer.');
  const note = clean(input.note, 500);
  const sensitive = scanSensitiveText(note);
  if (sensitive.length) errors.push(`Remove sensitive ${sensitive.join(', ')} from the timeline note.`);
  if (input.relatedEventId) {
    const related = prior.find((event) => event.id === input.relatedEventId && event.noticeId === input.noticeId);
    if (!related) errors.push('The related event was not found in this notice history.');
    else if (isValidIsoDate(input.date) && related.date > input.date) errors.push('A timeline entry can only link to an earlier or same-day event.');
  }
  const duplicate = prior.some((event) =>
    event.noticeId === input.noticeId && event.date === input.date && event.stage === input.stage && event.actor === input.actor &&
    event.recordKind === input.recordKind && event.note === note && event.relatedEventId === (input.relatedEventId || ''),
  );
  if (duplicate) errors.push('That timeline entry already exists.');
  if (prior.length >= MAX_TIMELINE_EVENTS) errors.push(`A case can contain up to ${MAX_TIMELINE_EVENTS} timeline entries.`);
  if (errors.length) return { valid: false, errors };
  return {
    valid: true,
    errors: [],
    value: {
      id: clean(input.id, 100) || makeId('transport-event'),
      noticeId: clean(input.noticeId, 100),
      date: input.date,
      stage: input.stage,
      actor: input.actor,
      recordKind: input.recordKind,
      note,
      relatedEventId: input.relatedEventId || '',
      provenance: 'user_entered_unverified',
    },
  };
}

export function addTimelineEvent(events = [], input = {}) {
  const prior = Array.isArray(events) ? events : [];
  const result = validateTimelineEvent(input, prior);
  if (!result.valid) return { ...result, events };
  const nextEvents = [...prior, result.value].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  return { valid: true, errors: [], value: result.value, events: nextEvents };
}

export function createChecklistState() {
  return Object.fromEntries(Object.keys(DOCUMENT_CATEGORIES).map((category) => [category, false]));
}

export function buildPreparationExport({ notice, events = [], checklist = {}, draft = '', generatedAt = new Date().toISOString().slice(0, 10) }) {
  const freshness = getSourceFreshness(notice, new Date(`${generatedAt}T12:00:00Z`));
  const lines = [
    'DISTRICT PUBLIC TRANSPORT SERVICE CHANGE — PREPARATION SUMMARY',
    'Prepared for personal organisation. This is not an official submission or authority finding.',
    `Prepared on: ${generatedAt}`,
    '',
    'NOTICE / RECORD DETAILS',
    `Record type: ${RECORD_KIND_LABELS[notice?.recordKind] || 'Unknown'}`,
    `Title: ${notice?.title || 'Not entered'}`,
    `Authority: ${notice?.authority || 'Unknown'}`,
    `Jurisdiction: ${notice?.state || 'Unknown'} · ${notice?.district || 'Unknown'} · ${notice?.locality || 'Unknown'}`,
    `Route/corridor: ${notice?.route || 'Unknown'}`,
    `Change type: ${CHANGE_TYPES[notice?.changeType] || 'Unknown'}`,
    `Source title: ${notice?.sourceTitle || 'Not supplied'}`,
    `Official source URL (entered by user): ${isSafeHttpsUrl(notice?.sourceUrl) ? notice.sourceUrl : 'Not supplied or not a safe HTTPS address'}`,
    `Publication date: ${notice?.publicationDate || 'Not stated'}`,
    `Effective date: ${notice?.effectiveDate || 'Not stated'}`,
    `Consultation date/deadline: ${notice?.consultationDeadline || 'Not stated; do not infer'}`,
    `Consultation deadline wording: ${notice?.consultationDeadlineText || 'Not stated; do not infer'}`,
    `Hearing date: ${notice?.hearingDate || 'Not stated'}`,
    `Hearing details: ${notice?.hearingDetails || 'Not stated'}`,
    `Last checked: ${notice?.lastVerifiedDate || 'Not checked'}`,
    `Source freshness: ${freshness}`,
    `Submission channel: ${notice?.submissionChannel && isSafeHttpsUrl(notice?.submissionRouteUrl) ? `${notice.submissionChannel} — ${notice.submissionRouteUrl} (user-entered; confirm against current notice)` : 'No sourced submission route recorded'}`,
    `Correction/report route: ${notice?.correctionRouteLabel && isSafeHttpsUrl(notice?.correctionRouteUrl) ? `${notice.correctionRouteLabel} — ${notice.correctionRouteUrl} (user-entered; confirm against current notice)` : 'No sourced route recorded'}`,
    `Supersedes record: ${notice?.supersedesId || 'None recorded'}`,
    '',
    'PROCESS HISTORY (USER-ENTERED; NOT INDEPENDENTLY VERIFIED)',
  ];
  if (!events.length) lines.push('- No process events recorded.');
  events.forEach((event) => {
    lines.push(`- ${event.date} · ${PROCESS_STAGES[event.stage] || 'Unknown stage'} · ${ACTOR_TYPES[event.actor] || 'Unknown actor'} · ${RECORD_KIND_LABELS[event.recordKind] || 'Unknown record type'}`);
    if (event.note) lines.push(`  Note: ${event.note}`);
    if (event.relatedEventId) lines.push(`  Related local entry: ${event.relatedEventId}`);
  });
  lines.push('', 'DOCUMENT CHECKLIST');
  Object.entries(DOCUMENT_CATEGORIES).forEach(([key, label]) => lines.push(`${checklist[key] ? '[x]' : '[ ]'} ${label}`));
  lines.push('', 'DRAFT (USER-AUTHORED; REVIEW BEFORE COPYING OR SHARING)', draft || 'No draft recorded.');
  lines.push('', 'Privacy reminder: remove personal identifiers and private reference numbers before sharing. No case was filed by this tool.');
  return lines.join('\n');
}

export function upsertNoticeRecord(records = [], input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { valid: false, errors: ['Notice or record must be an object.'], records: Array.isArray(records) ? records : [] };
  }
  if (!Array.isArray(records)) {
    return { valid: false, errors: ['Workspace record list is unavailable.'], records: [] };
  }
  if (records.length >= MAX_NOTICE_RECORDS && !records.some((record) => record.id === input.id)) {
    return { valid: false, errors: [`A workspace can contain up to ${MAX_NOTICE_RECORDS} records.`], records };
  }
  const result = validateNoticeRecord(input);
  if (!result.valid) return { ...result, records };
  const existingIndex = records.findIndex((record) => record.id === result.value.id);
  if (result.value.supersedesId && !records.some((record) => record.id === result.value.supersedesId)) {
    return { valid: false, errors: ['Choose an earlier record from this local workspace, or clear the supersession link.'], records };
  }
  if (existingIndex < 0) return { valid: true, errors: [], record: result.value, records: [...records, result.value] };
  const previous = records[existingIndex];
  const revision = {
    version: previous.version || 1,
    savedAt: new Date().toISOString(),
    snapshot: { ...previous, history: undefined },
  };
  const updated = {
    ...result.value,
    version: (previous.version || 1) + 1,
    history: [...(previous.history || []), revision],
  };
  const nextRecords = [...records];
  nextRecords[existingIndex] = updated;
  return { valid: true, errors: [], record: updated, records: nextRecords };
}
