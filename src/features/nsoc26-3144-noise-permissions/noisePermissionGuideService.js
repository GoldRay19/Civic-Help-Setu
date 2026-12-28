export const NOISE_GUIDE_STORAGE_KEY = 'civic-help-setu.noise-permission-guide.v1';

export const NOISE_SOURCE_CATEGORIES = Object.freeze([
  { value: 'loudspeaker-pa', label: 'Loudspeaker / public-address system' },
  { value: 'construction', label: 'Construction activity' },
  { value: 'festival-event', label: 'Festival / public event' },
  { value: 'industrial', label: 'Industrial / commercial source' },
  { value: 'vehicle', label: 'Vehicle / transport source' },
  { value: 'other', label: 'Other noise source' },
]);

export const PERMISSION_TYPES = Object.freeze([
  { value: 'general-rule', label: 'General rule / time restriction' },
  { value: 'event-specific', label: 'Event-specific permission' },
  { value: 'construction-consent', label: 'Construction permission / consent condition' },
  { value: 'exemption', label: 'Exemption / special order' },
  { value: 'unknown', label: 'Not specified' },
]);

export function normalizeNoiseText(value) {
  return String(value || '').trim().normalize('NFKC').replace(/\s+/g, ' ').toLocaleLowerCase();
}

export function parseTimeToMinutes(value) {
  if (!/^([01]\d|2[0-3]):([0-5]\d)$/.test(String(value || ''))) return null;
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

export function isTimeWithinWindow(time, start, end) {
  const current = parseTimeToMinutes(time);
  const from = parseTimeToMinutes(start);
  const until = parseTimeToMinutes(end);
  if (current === null || from === null || until === null || from === until) return null;
  if (from < until) return current >= from && current < until;
  return current >= from || current < until;
}

export function validateNoiseSource(source) {
  const errors = [];
  if (!source?.authority?.trim()) errors.push('Issuing authority is required.');
  if (!source?.url || !/^https:\/\//i.test(source.url)) errors.push('Official source URL must use HTTPS.');
  if (!source?.checkedAt || !Number.isFinite(Date.parse(source.checkedAt))) errors.push('Source last-checked date is required.');
  if (!source?.effectiveFrom || !Number.isFinite(Date.parse(source.effectiveFrom))) errors.push('Source effective-from date is required.');
  return errors;
}

export function getNoiseSourceState(source, now = Date.now()) {
  if (!source?.authority || !source?.url || !source?.checkedAt || !source?.effectiveFrom) {
    return { status: 'unknown', label: 'Permission source not verified', detail: 'No complete official source and effective date are attached.' };
  }
  const checked = Date.parse(source.checkedAt);
  if (!Number.isFinite(checked) || checked > now + 60000) return { status: 'invalid', label: 'Source date invalid', detail: 'Check the source last-checked date.' };
  if (now - checked > 90 * 86400000) return { status: 'stale', label: 'Source needs rechecking', detail: 'Confirm the current rule or permission with the issuing authority.' };
  return { status: 'current', label: 'Source details entered', detail: 'This is a user-entered source record, not independent legal verification.' };
}

export function validatePermissionRecord(input) {
  const errors = [];
  if (!input?.jurisdiction?.trim() || input.jurisdiction.length > 120) errors.push('State / district / local jurisdiction is required.');
  if (!NOISE_SOURCE_CATEGORIES.some((item) => item.value === input?.sourceCategory)) errors.push('Choose a supported noise source category.');
  if (!PERMISSION_TYPES.some((item) => item.value === input?.permissionType)) errors.push('Choose a permission / rule type.');
  if (input?.startTime && parseTimeToMinutes(input.startTime) === null) errors.push('Start time must use 24-hour HH:mm format.');
  if (input?.endTime && parseTimeToMinutes(input.endTime) === null) errors.push('End time must use 24-hour HH:mm format.');
  if ((input?.startTime && !input?.endTime) || (!input?.startTime && input?.endTime)) errors.push('Enter both start and end times, or leave both unknown.');
  if (input?.startTime && input?.endTime && input.startTime === input.endTime) errors.push('Start and end times cannot be identical.');
  if ((input?.conditions || '').length > 500) errors.push('Conditions must be 500 characters or fewer.');
  errors.push(...validateNoiseSource(input?.source));
  return [...new Set(errors)];
}

export function createPermissionRecord(input, id = 'noise-permission-' + Date.now()) {
  const errors = validatePermissionRecord(input);
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    record: {
      id,
      jurisdiction: input.jurisdiction.trim(),
      sourceCategory: input.sourceCategory,
      permissionType: input.permissionType,
      startTime: input.startTime || null,
      endTime: input.endTime || null,
      conditions: String(input.conditions || '').trim(),
      source: { ...input.source },
      origin: 'community-entered-source-record',
      reviewStatus: 'pending-review',
      createdAt: new Date().toISOString(),
    },
  };
}

export function checkPermissionWindow(record, observedTime, now = Date.now()) {
  const source = getNoiseSourceState(record?.source, now);
  if (source.status !== 'current') return { status: source.status, label: source.label, detail: source.detail, withinWindow: null };
  if (!record?.startTime || !record?.endTime) return { status: 'unknown-window', label: 'Time window not published', detail: 'The source record does not include a complete start and end time.', withinWindow: null };
  const inside = isTimeWithinWindow(observedTime, record.startTime, record.endTime);
  if (inside === null) return { status: 'invalid-window', label: 'Time window invalid', detail: 'Check the published time window.', withinWindow: null };
  return {
    status: inside ? 'within-window' : 'outside-window',
    label: inside ? 'Within the entered time window' : 'Outside the entered time window',
    detail: 'This comparison is based only on the entered source record and local time. Confirm exemptions, permissions and applicable dates with the authority.',
    withinWindow: inside,
  };
}

function dateRangesOverlap(first, second) {
  const firstStart = Date.parse(first.source.effectiveFrom);
  const secondStart = Date.parse(second.source.effectiveFrom);
  const firstEnd = first.source.effectiveTo ? Date.parse(first.source.effectiveTo) : Infinity;
  const secondEnd = second.source.effectiveTo ? Date.parse(second.source.effectiveTo) : Infinity;
  return firstStart <= secondEnd && secondStart <= firstEnd;
}

export function findPermissionSourceConflicts(records) {
  const conflicts = [];
  for (let index = 0; index < (records || []).length; index += 1) {
    for (let next = index + 1; next < records.length; next += 1) {
      const first = records[index];
      const second = records[next];
      const sameScope = normalizeNoiseText(first.jurisdiction) === normalizeNoiseText(second.jurisdiction)
        && first.sourceCategory === second.sourceCategory
        && first.permissionType === second.permissionType;
      if (!sameScope || !dateRangesOverlap(first, second)) continue;
      const differentWindow = first.startTime !== second.startTime || first.endTime !== second.endTime;
      if (differentWindow) conflicts.push({ firstId: first.id, secondId: second.id, jurisdiction: first.jurisdiction, category: first.sourceCategory });
    }
  }
  return conflicts;
}

export function createNoiseObservation(input, id = 'noise-observation-' + Date.now()) {
  if (!input?.date || !Number.isFinite(Date.parse(input.date))) return { ok: false, error: 'Enter a valid observation date.' };
  if (!input?.time || parseTimeToMinutes(input.time) === null) return { ok: false, error: 'Enter a valid local time in 24-hour format.' };
  if (!input?.jurisdiction?.trim()) return { ok: false, error: 'Enter a broad public locality or jurisdiction.' };
  if (input.jurisdiction.length > 120) return { ok: false, error: 'Keep the locality within 120 characters.' };
  if (!NOISE_SOURCE_CATEGORIES.some((item) => item.value === input.sourceCategory)) return { ok: false, error: 'Choose a source category.' };
  if ((input.details || '').length > 300) return { ok: false, error: 'Details must be 300 characters or fewer.' };
  if (/\b(?:name|phone|address|face|child|bystander|recording|audio file)\b/i.test(input.details)) return { ok: false, error: 'Do not record bystanders or include personal details, recordings or audio files.' };
  return {
    ok: true,
    observation: {
      id,
      date: new Date(input.date).toISOString(),
      time: input.time,
      jurisdiction: input.jurisdiction.trim(),
      sourceCategory: input.sourceCategory,
      details: String(input.details || '').trim(),
      audioCaptured: false,
      status: 'private-local-note',
      createdAt: new Date().toISOString(),
    },
  };
}

export function getAudioPrivacyNotice() {
  return 'Do not record or upload bystanders, conversations, faces or private property. A phone microphone is not a calibrated sound-level meter and cannot establish an official decibel reading.';
}

export function buildNeutralNoiseReportChecklist() {
  return [
    'Record the date, local time and broad public locality without identifying bystanders.',
    'Describe the observed source category factually and avoid assumptions about intent.',
    'Check whether a current rule, event-specific permission or exemption is published for the jurisdiction.',
    'Attach the official source URL and distinguish verified conditions from unknown details.',
    'Do not present phone audio or an uncalibrated app reading as an official decibel measurement.',
    'Submit the factual report through the responsible local authority / pollution-control channel and retain the acknowledgement.',
  ];
}

export function readNoiseWorkspace(storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage?.getItem(NOISE_GUIDE_STORAGE_KEY) || '{}');
    return { permissions: Array.isArray(value.permissions) ? value.permissions : [], observations: Array.isArray(value.observations) ? value.observations : [] };
  } catch {
    return { permissions: [], observations: [], error: 'Saved noise guide data could not be read.' };
  }
}

export function writeNoiseWorkspace(workspace, storage = globalThis.localStorage) {
  try {
    storage?.setItem(NOISE_GUIDE_STORAGE_KEY, JSON.stringify(workspace));
    return { ok: true };
  } catch {
    return { ok: false, message: 'Browser storage is unavailable. Copy the report checklist before leaving.' };
  }
}
