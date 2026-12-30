export const FEATURE = {
  "title": "[NSOC26][level3][feature] Fire station coverage and public fire safety service directory",
  "summary": "Create a source-led directory workflow for public fire station details, fire safety education, inspection requests and official contact information.",
  "jurisdiction": "Fire service coverage and authority boundaries are determined by State/UT and local arrangements. Show a station or service only when supported by a dated official source; do not infer response times or operational availability.",
  "categories": [
    "Fire station directory record",
    "Public fire safety education",
    "Inspection or advisory request",
    "Community training programme",
    "Official contact notice",
    "Jurisdiction or service-area record"
  ],
  "stages": [
    {
      "title": "Identify the fire service authority",
      "detail": "Start with the State/UT fire services department or local fire authority's official directory."
    },
    {
      "title": "Confirm station identity",
      "detail": "Check the station name, public address, district and source publication date against the authority's record."
    },
    {
      "title": "Separate public services",
      "detail": "Distinguish public education, inspection requests, training and emergency contact information."
    },
    {
      "title": "Mark unknown information",
      "detail": "Leave response times, staffing, live availability and service coverage unknown unless an official source publishes them."
    },
    {
      "title": "Report a directory correction",
      "detail": "Use the department's published contact or grievance channel to report a duplicate, changed address or outdated public detail."
    }
  ],
  "checklist": [
    {
      "id": "authority",
      "label": "State/UT or local fire authority identified",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "station",
      "label": "Station name and public address matched to an official source",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "date",
      "label": "Source publication or last-checked date recorded",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "service",
      "label": "Education, inspection and emergency information separated",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "unknown",
      "label": "Unpublished response times and availability left unknown",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "duplicate",
      "label": "Potential duplicate station records checked",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "routing",
      "label": "Current authority contact or correction channel confirmed",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    }
  ],
  "evidence": [
    "Official station directory or department page URL",
    "Station name and publicly listed locality",
    "Publication or last-checked date",
    "Public education or inspection service notice",
    "Authority correction acknowledgement"
  ],
  "scenarios": [
    {
      "title": "Two listings appear to describe one station",
      "detail": "Compare official names, public addresses and source dates. Ask the authority to confirm before merging records."
    },
    {
      "title": "A station's public details have changed",
      "detail": "Mark the old listing as requiring review and seek a current official directory entry."
    },
    {
      "title": "A user asks for an estimated response time",
      "detail": "Do not calculate or promise response times. Direct them to the official emergency contact instructions for their locality."
    }
  ],
  "privacy": [
    "Do not publish internal staffing, shift schedules, access controls or operational vulnerabilities.",
    "Do not infer station readiness, equipment status or response times from a directory entry.",
    "Emergency contacts must be taken from current official sources; this directory is not an emergency dispatch service."
  ],
  "sources": [
    "State/UT fire and emergency services department official portal.",
    "District administration or municipal fire service directory, where published.",
    "National Disaster Management Authority: https://ndma.gov.in/ — public preparedness information and official institutional links."
  ]
};

export const RECORD_STATUSES = Object.freeze(['Unverified','Reviewed recently','Aging source','Outdated source','Date needs checking']);

export function parseIsoDate(value) {
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(String(value || ''))) return null;
  const date = new Date(value + 'T00:00:00.000Z');
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

export function isSafeSourceUrl(value) {
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password; }
  catch { return false; }
}

export function validateRecord(record) {
  const errors = [];
  if (!String(record?.title || '').trim()) errors.push('A public record title is required.');
  if (!String(record?.jurisdiction || '').trim()) errors.push('A State/UT, district or local authority is required.');
  if (!isSafeSourceUrl(record?.sourceUrl || '')) errors.push('Enter an HTTPS source URL without embedded credentials.');
  if (record?.publicationDate && !parseIsoDate(record.publicationDate)) errors.push('Publication date must be a valid calendar date.');
  if (record?.lastChecked && !parseIsoDate(record.lastChecked)) errors.push('Last-checked date must be a valid calendar date.');
  if (record?.publicationDate && record?.lastChecked && parseIsoDate(record.publicationDate) && parseIsoDate(record.lastChecked) && parseIsoDate(record.lastChecked) < parseIsoDate(record.publicationDate)) errors.push('Last-checked date cannot be earlier than the publication date.');
  return errors;
}

export function classifyRecord(record, today = new Date()) {
  if (!record?.sourceUrl || !isSafeSourceUrl(record.sourceUrl) || !record?.lastChecked) return 'Unverified';
  const checked = parseIsoDate(record.lastChecked);
  const current = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  if (!checked || checked > current) return 'Date needs checking';
  const age = Math.floor((current.getTime() - checked.getTime()) / 86400000);
  if (age > 365) return 'Outdated source';
  if (age > 180) return 'Aging source';
  return 'Reviewed recently';
}

export function filterRecords(records, filters = {}) {
  const query = String(filters.query || '').trim().toLowerCase();
  return records.filter((record) => {
    const text = [record.title, record.jurisdiction, record.category, record.notes].join(' ').toLowerCase();
    return (!query || text.includes(query)) && (!filters.category || record.category === filters.category) && (!filters.status || classifyRecord(record, filters.today) === filters.status);
  });
}

export function summarizeRecords(records, today = new Date()) {
  return records.reduce((result, record) => { result.total += 1; const status = classifyRecord(record, today); result[status] = (result[status] || 0) + 1; return result; }, { total: 0, 'Unverified': 0, 'Reviewed recently': 0, 'Aging source': 0, 'Outdated source': 0, 'Date needs checking': 0 });
}

export function buildPreparationNote({ jurisdiction, concern, notes, records = [] }) {
  const safe = (value) => String(value || '').trim().replace(/[<>]/g, '').slice(0, 600);
  return [FEATURE.title,'','Jurisdiction: ' + (safe(jurisdiction) || 'To be confirmed'),'Concern / request: ' + (safe(concern) || 'Not specified'),'','Public source records:',...(records.length ? records.map((item) => '- ' + safe(item.title) + ' | ' + safe(item.sourceUrl) + ' | ' + classifyRecord(item)) : ['- None added in this session']),'','Observations: ' + (safe(notes) || 'None'),'','Please confirm the applicable process, responsible office and current public information. This is a citizen-prepared enquiry, not an official finding or submission.'].join('\\n');
}
