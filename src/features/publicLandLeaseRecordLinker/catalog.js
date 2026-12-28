/**
 * Verified discovery sources for the public land lease record linker.
 * These are source-finding pointers, not a catalogue of leases, notices, or outcomes.
 */
export const SOURCE_REVIEW_DAYS = 90;
export const SOURCE_CHECKED_ON = '2026-12-28';

export const SOURCE_DIRECTORY = Object.freeze([
  Object.freeze({
    id: 'dolr-dilrmp',
    version: 1,
    state: 'India',
    jurisdiction: 'India · national source pointer',
    title: 'Digital India Land Records Modernization Programme',
    authority: 'Department of Land Resources, Government of India',
    url: 'https://dolr.gov.in/offerings/schemes-and-services/details/dilrmp-UTMwMTMtQWa',
    published: null,
    effective: null,
    checked: SOURCE_CHECKED_ON,
    availability: 'available',
    scope: 'Explains the national land-record modernization programme. It is not a public land lease register and does not establish lease terms or title.',
  }),
  Object.freeze({
    id: 'india-egazette',
    version: 1,
    state: 'India',
    jurisdiction: 'India · central gazette source pointer',
    title: 'Gazette of India eGazette portal',
    authority: 'Department of Publication, Government of India',
    url: 'https://egazette.gov.in/',
    published: null,
    effective: null,
    checked: SOURCE_CHECKED_ON,
    availability: 'available',
    scope: 'Searches central Gazette publications. A portal search result is not a lease decision; retain the exact notice and verify the competent authority and jurisdiction.',
  }),
]);

export const RECORD_TYPES = Object.freeze([
  { id: 'lease-record', label: 'Published lease record' },
  { id: 'renewal-notice', label: 'Renewal notice' },
  { id: 'public-notice', label: 'Public notice' },
  { id: 'objection-record', label: 'Published objection record' },
  { id: 'hearing-record', label: 'Hearing record' },
  { id: 'authority-decision', label: 'Authority decision' },
  { id: 'renewal-order', label: 'Renewal order' },
  { id: 'other', label: 'Other public record' },
]);

export const RELATION_TYPES = Object.freeze([
  { id: 'supersedes', label: 'Supersedes / replaces' },
  { id: 'refers-to', label: 'Refers to' },
  { id: 'same-process', label: 'May concern the same process' },
]);

export const OBSERVATION_TYPES = Object.freeze([
  { id: 'missing-record', label: 'A related public record appears missing' },
  { id: 'date-unclear', label: 'A date or version is unclear' },
  { id: 'possible-duplicate', label: 'Possible duplicate record' },
  { id: 'source-conflict', label: 'Two source records appear to conflict' },
]);
