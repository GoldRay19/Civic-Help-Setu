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

export const NOISE_RULES_SOURCE_CHECKED_AT = '2026-12-28';

export const NOISE_RULES_SOURCES = Object.freeze([
  {
    id: 'noise-rules-2000',
    title: 'Noise Pollution (Regulation and Control) Rules, 2000 — consolidated rule text',
    authority: 'Ministry of Environment, Forest and Climate Change / India Code',
    url: 'https://upload.indiacode.nic.in/showfile?actid=AC_HR_67_1531_00004_198629_1751961840552&filename=noise_pollution_%28regulation_and_control%29_rules%2C_2000..pdf&type=rule',
    checkedAt: NOISE_RULES_SOURCE_CHECKED_AT,
    effectiveFrom: '2000-02-14',
    effectiveTo: '',
    sections: 'Rules 2–8 and Schedule',
  },
  {
    id: 'noise-amendment-2017',
    title: 'Noise Pollution (Regulation and Control) Amendment Rules, 2017',
    authority: 'Ministry of Environment, Forest and Climate Change / India Code',
    url: 'https://upload.indiacode.nic.in/showfile?actid=AC_CEN_16_18_00011_198629_1517807327582&filename=2555+dated+10.08.2017+noise+pollution+.pdf&type=rule',
    checkedAt: NOISE_RULES_SOURCE_CHECKED_AT,
    effectiveFrom: '2017-08-10',
    effectiveTo: '',
    sections: 'Rule 3(5) silence-zone notification proviso; Rule 5(3) festival exception',
  },
  {
    id: 'cpcb-spcb-directory',
    title: 'CPCB — list of State Pollution Control Boards / Pollution Control Committees',
    authority: 'Central Pollution Control Board',
    url: 'https://cpcb.nic.in/openpdffile.php?id=UHVibGljYXRpb25GaWxlLzQ1NDNfMTcwOTAzODQ4OF9tZWRpYWhvdG8xMDU2MC5wZGY%3D',
    checkedAt: NOISE_RULES_SOURCE_CHECKED_AT,
    effectiveFrom: '2024-02-27',
    effectiveTo: '',
    sections: 'State / UT pollution-control authority directory',
  },
  {
    id: 'cpcb-noise-standards',
    title: 'CPCB — Noise Pollution Rules and ambient standards overview',
    authority: 'Central Pollution Control Board',
    url: 'https://cpcb.nic.in/openpdffile.php?id=VGVuZGVyRmlsZXMvNzUyXzE2NTkwODE2NTNfbWVkaWFwaG90bzI2NjI1LnBkZg%3D%3D',
    checkedAt: NOISE_RULES_SOURCE_CHECKED_AT,
    effectiveFrom: '2000-02-14',
    effectiveTo: '',
    sections: 'Ambient standards, day / night periods and Rule 5 overview',
  },
  {
    id: 'government-directory',
    title: 'Integrated Government Online Directory (IGOD)',
    authority: 'Government of India',
    url: 'https://igod.gov.in/',
    checkedAt: NOISE_RULES_SOURCE_CHECKED_AT,
    effectiveFrom: '2026-12-28',
    effectiveTo: '',
    sections: 'Find State / UT designated enforcement authority, District Magistrate and Police Commissioner office',
  },
]);

export const NOISE_AMBIENT_STANDARDS = Object.freeze([
  { id: 'industrial', label: 'Industrial area', day: 75, night: 70 },
  { id: 'commercial', label: 'Commercial area', day: 65, night: 55 },
  { id: 'residential', label: 'Residential area', day: 55, night: 45 },
  { id: 'silence', label: 'Silence zone (only if State-notified)', day: 50, night: 40 },
]);

export const NOISE_RULES_SUMMARY = Object.freeze({
  dayStart: '06:00',
  nightStart: '22:00',
  loudspeakerPermission: 'A loudspeaker / public-address system requires prior written permission from the authority.',
  nightRestriction: 'A loudspeaker, public-address system, sound-producing instrument, musical instrument or sound amplifier must not be used at night (22:00–06:00), except for communication within closed premises or during a public emergency.',
  festivalException: 'A State Government may permit loudspeakers / public-address systems during 22:00–24:00 for a cultural, religious or festive occasion, subject to conditions, for no more than 15 days in total in a calendar year. The State Government or an authorised District Authority should specify the dates in advance.',
  constructionRestriction: 'Sound-emitting construction equipment must not be used at night in residential areas and silence zones.',
  hornRestriction: 'Horns must not be used in silence zones or during night time in residential areas, except during a public emergency.',
  firecrackerRestriction: 'Sound-emitting firecrackers must not be burst in silence zones or during night time.',
  silenceZone: 'An area within at least 100 metres around a hospital, educational institution or court may be declared a silence zone by the State Government. Since the 2017 amendment, an area is not a silence zone unless the State Government notifies it.',
  complaintThreshold: 'A complaint may be made where noise exceeds the applicable ambient standard by 10 dB(A) or more, or where a night-time restriction under the Rules is violated.',
  publicPlaceBoundary: 'At the boundary of a public place using a loudspeaker / PA system, the noise level must not exceed 10 dB(A) above the ambient standard or 75 dB(A), whichever is lower.',
  privatePlaceBoundary: 'At the boundary of a privately owned sound system / sound-producing instrument, the level must not exceed the ambient standard by more than 5 dB(A).',
});

export const NOISE_STATES_AND_UTS = Object.freeze([
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
  'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
  'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim',
  'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand',
  'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir',
  'Ladakh', 'Lakshadweep', 'Puducherry',
]);

export function getAmbientNoiseStandard(zone, period) {
  const item = NOISE_AMBIENT_STANDARDS.find((entry) => entry.id === zone);
  if (!item || !['day', 'night'].includes(period)) return null;
  return { zone: item.label, period, limitDbA: item[period], unit: 'dB(A) Leq' };
}

export function getNoisePeriod(time) {
  const minutes = parseTimeToMinutes(time);
  if (minutes === null) return { period: 'unknown', label: 'Enter a valid local time.' };
  return minutes >= 360 && minutes < 1320
    ? { period: 'day', label: 'Day time (06:00–22:00)' }
    : { period: 'night', label: 'Night time (22:00–06:00)' };
}

export function getNoiseAuthorityGuidance(state) {
  const selected = NOISE_STATES_AND_UTS.find((item) => item === state);
  if (!selected) return 'Select the State / UT first. The designated authority must be identified from the current State / UT notification.';
  return 'For ' + selected + ', check the State Government notification designating the Rule 2(c) authority. The Rules define the authority to include a District Magistrate, Police Commissioner or another officer not below the rank of Deputy Superintendent of Police, as designated. The State Pollution Control Board / Pollution Control Committee has a separate technical data and monitoring role under Rule 4(3).';
}

export function getNoiseAuthorityRoleNotice() {
  return 'Do not assume the local police station, District Magistrate or SPCB is the permit issuer in every district. Rule 2(c) requires the State / UT designated authority to be identified from the applicable notification. SPCB / PCC monitoring and technical data functions are distinct from event permission.';
}

export function getNoisePermissionBoundaryNotice() {
  return 'The 15-day festival exception is not automatic permission. It applies only when the State Government permits it under Rule 5(3), subject to conditions, and the State / authorised District Authority specifies the dates in advance. Written loudspeaker permission under Rule 5(1) is still a separate requirement.';
}

export function getNoiseSourceFreshness(source, now = Date.now()) {
  if (!source?.url || !source?.checkedAt) return { status: 'unknown', label: 'Official source date missing' };
  const checked = Date.parse(source.checkedAt);
  if (!Number.isFinite(checked) || checked > now + 60000) return { status: 'invalid', label: 'Source check date invalid' };
  if (now - checked > 90 * 86400000) return { status: 'stale', label: 'Recheck current State notification / rule' };
  if (source.effectiveFrom && Date.parse(source.effectiveFrom) > now) return { status: 'future', label: 'Source is not yet effective' };
  if (source.effectiveTo && Date.parse(source.effectiveTo) < now) return { status: 'expired', label: 'Source effective period has ended' };
  return { status: 'current', label: 'Official source link checked recently; confirm current local notification' };
}

export function validateStateNightExemption(input) {
  const errors = [];
  const state = String(input?.state || '').trim();
  const authority = String(input?.authority || '').trim();
  const dates = Array.isArray(input?.eventDates) ? input.eventDates : [];
  const start = parseTimeToMinutes(input?.startTime);
  const end = parseRuleEndTime(input?.endTime);
  if (!NOISE_STATES_AND_UTS.includes(state)) errors.push('Choose a State / UT.');
  if (authority.length < 3 || authority.length > 160) errors.push('Enter the State Government / authorised District Authority shown on the order.');
  if (!dates.length || dates.length > 15) errors.push('The published exemption must list between 1 and 15 dates in the calendar year.');
  if (dates.some((date) => !isValidNoiseDate(date))) errors.push('Enter valid event dates from the official order.');
  if (new Set(dates).size !== dates.length) errors.push('Event dates must be unique.');
  if (dates.length && new Set(dates.map((date) => date.slice(0, 4))).size !== 1) errors.push('The exemption dates must belong to one calendar year.');
  if (start === null || end === null || start < 1320 || end > 1440 || end <= start) errors.push('A Rule 5(3) exemption window must fall between 22:00 and midnight.');
  if (!authority) errors.push('The issuing State Government / authorised District Authority is required.');
  if (!input?.source?.url || !/^https:\/\//i.test(input.source.url)) errors.push('An official HTTPS State Government / authorised District Authority order URL is required.');
  if (!input?.source?.checkedAt || !isValidNoiseDate(input.source.checkedAt)) errors.push('Enter the date the official order was last checked.');
  if (!input?.source?.effectiveFrom || !isValidNoiseDate(input.source.effectiveFrom)) errors.push('Enter the order effective-from date.');
  if (input?.source?.effectiveTo && !isValidNoiseDate(input.source.effectiveTo)) errors.push('Enter a valid effective-to date.');
  if (input?.source?.effectiveFrom && dates.some((date) => date < input.source.effectiveFrom || (input.source.effectiveTo && date > input.source.effectiveTo))) errors.push('Every event date must fall within the official order effective period.');
  return [...new Set(errors)];
}

export function createStateNightExemptionRecord(input, id = 'noise-state-exemption-' + Date.now()) {
  const errors = validateStateNightExemption(input);
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    record: {
      id,
      state: input.state,
      authority: input.authority.trim(),
      eventDates: [...input.eventDates].sort(),
      startTime: input.startTime,
      endTime: input.endTime,
      conditions: String(input.conditions || '').trim(),
      source: { ...input.source },
      origin: 'user-entered-official-order',
      reviewStatus: 'pending-independent-review',
      createdAt: new Date().toISOString(),
    },
  };
}

export function evaluateNightLoudspeakerUse(input, now = Date.now()) {
  const time = String(input?.time || '');
  const minutes = parseTimeToMinutes(time);
  if (minutes === null) return { status: 'unknown', label: 'Time invalid', detail: 'Enter a valid 24-hour local time.' };
  if (minutes >= 360 && minutes < 1320) return { status: 'daytime', label: 'Day-time period', detail: 'The night-time restriction does not apply, but Rule 5(1) still requires written permission for loudspeaker / PA use.' };
  if (input?.exceptionType === 'closed-premises') return { status: 'exception-context', label: 'Closed-premises exception context', detail: 'Rule 5(2) contains a limited exception for communication within closed premises. Confirm that the facts and venue fit the rule.' };
  if (input?.exceptionType === 'public-emergency') return { status: 'exception-context', label: 'Public-emergency exception context', detail: 'Rule 5(2) contains a public-emergency exception. This is not a general event exemption.' };
  if (!isValidNoiseDate(input?.date)) return { status: 'unknown', label: 'Event date invalid', detail: 'Enter the event date shown on the official order.' };
  const exemption = input?.stateExemption;
  if (minutes >= 1320 && minutes < 1440 && exemption) {
    const errors = validateStateNightExemption(exemption);
    const sourceState = getNoiseSourceState(exemption.source, now);
    const sameDate = (exemption.eventDates || []).includes(input?.date);
    const start = parseTimeToMinutes(exemption.startTime);
    const end = parseRuleEndTime(exemption.endTime);
    if (!errors.length && sourceState.status === 'current' && sameDate && minutes >= start && minutes < end) {
      return { status: 'state-exemption-recorded', label: 'State exemption source recorded for this date and time', detail: 'This is a user-entered official-order record pending independent verification. Confirm written loudspeaker permission and all conditions with the authority. Also check the cumulative State calendar-year total across all orders; this record alone does not establish the total 15-day allowance.' };
    }
  }
  return { status: 'restricted-night-time', label: 'Night-time restriction applies', detail: 'From 22:00 to 06:00, loudspeaker / PA and specified sound instruments are restricted unless a narrow rule exception or a valid State Government Rule 5(3) permission applies. A festival date alone is not an exemption.' };
}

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

function isValidNoiseDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function parseRuleEndTime(value) {
  return value === '24:00' ? 1440 : parseTimeToMinutes(value);
}

export function validateNoiseSource(source) {
  const errors = [];
  if (!source?.authority?.trim()) errors.push('Issuing authority is required.');
  if (!source?.url || !/^https:\/\//i.test(source.url)) errors.push('Official source URL must use HTTPS.');
  if (!source?.checkedAt || !Number.isFinite(Date.parse(source.checkedAt))) errors.push('Source last-checked date is required.');
  if (!source?.effectiveFrom || !isValidNoiseDate(source.effectiveFrom)) errors.push('Source effective-from date is required.');
  if (source?.effectiveTo && !isValidNoiseDate(source.effectiveTo)) errors.push('Source effective-to date must be valid.');
  return errors;
}

export function getNoiseSourceState(source, now = Date.now()) {
  if (!source?.authority || !source?.url || !source?.checkedAt || !source?.effectiveFrom) {
    return { status: 'unknown', label: 'Permission source not verified', detail: 'No complete official source and effective date are attached.' };
  }
  const checked = Date.parse(source.checkedAt);
  if (!Number.isFinite(checked) || checked > now + 60000) return { status: 'invalid', label: 'Source date invalid', detail: 'Check the source last-checked date.' };
  if (now - checked > 90 * 86400000) return { status: 'stale', label: 'Source needs rechecking', detail: 'Confirm the current rule or permission with the issuing authority.' };
  if (source.effectiveFrom && Date.parse(source.effectiveFrom) > now) return { status: 'future', label: 'Source is not yet effective', detail: 'Do not rely on this permission before its effective date.' };
  if (source.effectiveTo && Date.parse(source.effectiveTo) < now) return { status: 'expired', label: 'Source has expired', detail: 'The source effective period has ended.' };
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
  if (!isValidNoiseDate(input?.date)) return { ok: false, error: 'Enter a valid observation date.' };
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
    return { permissions: Array.isArray(value.permissions) ? value.permissions : [], observations: Array.isArray(value.observations) ? value.observations : [], exemptions: Array.isArray(value.exemptions) ? value.exemptions : [] };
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
