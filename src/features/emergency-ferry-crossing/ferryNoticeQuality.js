const NOTICE_STATES = new Set(['planned', 'suspended', 'resumed', 'unknown']);
const CROSSING_TYPES = new Set(['public-ferry', 'passenger-boat', 'river-crossing', 'other']);
export function validateFerryNotice(input = {}) {
  const errors = {};
  ['crossingName', 'jurisdiction', 'noticeState', 'publishedOn', 'sourceUrl'].forEach((key) => {
    if (!String(input[key] || '').trim()) errors[key] = 'This field is required.';
  });
  if (input.noticeState && !NOTICE_STATES.has(input.noticeState)) errors.noticeState = 'Choose a supported notice state.';
  if (input.crossingType && !CROSSING_TYPES.has(input.crossingType)) errors.crossingType = 'Choose a supported crossing type.';
  if (input.summary && String(input.summary).length > 600) errors.summary = 'Keep the public summary within 600 characters.';
  if (input.publishedOn && !isCalendarDate(input.publishedOn)) errors.publishedOn = 'Enter a valid calendar date.';
  if (input.sourceUrl && !isPublicHttpsUrl(input.sourceUrl)) errors.sourceUrl = 'Use a public HTTPS authority source.';
  return { valid: Object.keys(errors).length === 0, errors };
}
export function isCalendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
export function isPublicHttpsUrl(value) {
  try {
    const url = new URL(String(value || ''));
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch { return false; }
}
export function classifyCrossingNotice(notice = {}, asOf = new Date().toISOString().slice(0, 10)) {
  if (!NOTICE_STATES.has(notice.noticeState)) return { state: 'unverified', label: 'Notice status is not verified.' };
  if (!isCalendarDate(notice.publishedOn) || notice.publishedOn > asOf) return { state: 'unverified', label: 'Publication date needs verification.' };
  const age = Math.floor((Date.parse(asOf + 'T00:00:00Z') - Date.parse(notice.publishedOn + 'T00:00:00Z')) / 86400000);
  if (age > 14) return { state: 'stale', label: 'Older notice: confirm current crossing status with the operator.' };
  return { state: notice.noticeState, label: 'Published notice; confirm before travel.' };
}
export function passengerSafetySteps(notice = {}) {
  if (notice.noticeState === 'suspended') return ['Do not approach a closed landing or attempt an unauthorised crossing.', 'Check the district or operator notice for alternative routes.', 'Confirm accessibility and operating hours before starting travel.', 'For urgent safety needs, contact local emergency or district authorities.'];
  if (notice.noticeState === 'resumed') return ['Confirm the resumption date and operating window with the operator.', 'Check weather, river conditions and passenger capacity notices.', 'Follow crew instructions and use designated boarding points.', 'Do not assume every route or service has resumed.'];
  return ['Check the latest official operator or district notice.', 'Confirm the notice date and affected crossing.', 'Do not rely on forwarded messages without an official source.', 'Reconfirm status before departure.'];
}
