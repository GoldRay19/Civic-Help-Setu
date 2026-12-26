import { isValidIsoDate } from '../engine.js';
import { inspectPrivacyRisks } from '../privacy.js';
import { areas, citation, referral } from './sources.js';

export const indicators = {
  material: { label: 'Covered material', cue: 'A sheet or enclosure over loose sand, debris or a vehicle load.' },
  wheels: { label: 'Wheel washing', cue: 'A washing bay, hose or tyre cleaning at an exit. A bay alone cannot show how often it is used.' },
  barrier: { label: 'Barricading or dust screen', cue: 'Screens, panels or barriers along the visible boundary.' },
  notice: { label: 'Site notice', cue: 'A board facing the public area. Leave out names and phone numbers. Ask whether any display rule applies.' },
};

export const visibility = {
  seen: 'Visible from the public area',
  unseen: 'Not visible from my viewpoint',
  unsure: 'Could not tell from a safe distance',
};

export function observation(input, existing, today) {
  const { area, date, indicator, result } = input;
  if (!Object.hasOwn(areas, area) || !Object.hasOwn(indicators, indicator) || !Object.hasOwn(visibility, result)) {
    throw new Error('Choose a jurisdiction, visible control and observation result.');
  }
  if (!isValidIsoDate(date) || !isValidIsoDate(today) || date > today) {
    throw new Error('Enter a real observation date up to today.');
  }
  const locality = typeof input.locality === 'string' ? input.locality.normalize('NFKC').trim().replace(/\s+/gu, ' ') : '';
  if (!/^[\p{L}][\p{L}\p{M} -]{1,49}$/u.test(locality) || !inspectPrivacyRisks(locality).safe ||
      /\b(flat|house|apartment|floor|home|address|street|lane|building|plot|tower|otp|password)\b/i.test(locality)) {
    throw new Error('Use only a broad locality or district name in letters. Omit numbers, streets and private addresses.');
  }
  const duplicate = existing.some(row => row.area === area && row.date === date &&
    row.indicator === indicator && row.result === result && row.locality.toLowerCase() === locality.toLowerCase());
  if (duplicate) throw new Error('Already logged for this date and locality. Review the existing entry below.');
  return { area, date, indicator, result, locality };
}

export function complaint(entry, today, includeDetails = false, records) {
  const { recipient, references } = referral(entry.area, entry.date, today, records);
  return [
    'Request to review construction dust controls',
    recipient ? 'Suggested channel · ' + recipient : 'Recipient unconfirmed. Check the municipal boundary and pollution authority before sending.',
    areas[entry.area].name, includeDetails ? entry.locality + ' · ' + entry.date : 'Observation month · ' + entry.date.slice(0, 7),
    '', 'My observation from a public area',
    indicators[entry.indicator].label + ' · ' + visibility[entry.result] + '.',
    'My view was limited. I cannot establish site-wide conditions, particle levels, responsibility or legal compliance.',
    'Please confirm the appropriate office and applicable controls, review the observation and advise how to follow up.',
    '', 'Reference material for verification',
    ...(references.length ? references.map(citation) : ['No verified local reference for this selection.']),
    '', 'Private draft. No submission has been made by Civic Help Setu.',
  ].join('\n');
}
