import { tenders, agencies } from './records.js';

export const issues = {
  dates: 'Dates disagree', link: 'Document link unavailable', version: 'Missing version',
  contact: 'Contact restriction needs checking',
};

export function identify(value) {
  if (!value || typeof value.reason !== 'string' || !Object.hasOwn(issues, value.reason)) return null;
  const tender = tenders.find(t => t.id === value.tender);
  const event = tender?.events.find(e => e.id === value.event);
  return event ? { office: agencies[tender.agency], title: event.title, url: event.url,
    id: [tender.id, event.id, event.version, value.reason].join('_') } : null;
}

export function validAction(value) {
  return !!identify(value) && ['report', 'dismiss', 'correct'].includes(value.action) &&
    Object.keys(value).sort().join() === 'action,event,reason,tender';
}
