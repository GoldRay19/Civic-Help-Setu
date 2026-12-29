import { safeHttpUrl } from '../../utils/safeContent';
const hosts = {
  islrtc: ['islrtc.nic.in', 'www.pib.gov.in', 'ccpdcourt.gov.in'],
  chennai: ['chennai.nic.in', 'www.scd.tn.gov.in'],
  ernakulam: [
    'www.sjd.kerala.gov.in',
    'hpwc.kerala.gov.in',
    'gad.kerala.gov.in',
  ],
};
const text = (value) => typeof value === 'string' && value.trim();
export function validate(rows) {
  if (!Array.isArray(rows)) throw Error('Invalid directory');
  const seen = new Set();
  for (const r of rows) {
    if (
      !Object.hasOwn(hosts, r?.id) ||
      seen.has(r.id) ||
      ![r.area, r.name, r.contact, r.escalation].every(text) ||
      !Array.isArray(r.sources) ||
      !r.sources.length
    )
      throw Error('Incomplete office');
    seen.add(r.id);
    for (const s of r.sources) {
      const url = safeHttpUrl(s?.url);
      if (
        !url ||
        ![...hosts[r.id], 'ccpd.nic.in'].some(
          (host) => new URL(url).origin === 'https://' + host,
        ) ||
        !text(s.title) ||
        !Number.isFinite(Date.parse(s.checked)) ||
        new Date(s.checked).toISOString().slice(0, 10) !== s.checked ||
        !['verified', 'unavailable', 'unverified'].includes(s.status)
      )
        throw Error('Invalid reference');
    }
  }
  return rows;
}
export function health(s, now = Date.now()) {
  if (s.status !== 'verified') return s.status;
  const age = now - Date.parse(s.checked);
  return age < 0 ? 'unverified' : age >= 90 * 86400000 ? 'stale' : 'checked';
}
export const options = [
  [
    'Indian Sign Language interpreter',
    'an Indian Sign Language interpreter, in person or by video',
  ],
  [
    'Accessible notices',
    'a screen-reader friendly text version of the notice with all dates and instructions',
  ],
  [
    'Written communication',
    'written instructions and a visual queue alert instead of a voice-only announcement',
  ],
  [
    'Appointment adjustments',
    'extra appointment time and a quiet space for communication',
  ],
];
export function draft(selected) {
  const requests = options
    .filter(([label]) => selected.includes(label))
    .map(([, request]) => request);
  if (!requests.length) return '';
  return (
    'Please arrange the following for my visit — ' +
    requests.join(' and ') +
    '. Please confirm in writing what is available, how much notice you need and where to meet. If unavailable, please suggest an accessible alternative.'
  );
}
