export const FEATURE = {
  "title": "[NSOC26][level3][feature] Public building evacuation plan disclosure and accessibility request guide",
  "summary": "Help residents request publicly shareable evacuation and accessibility information from public building managers and competent authorities, and report barriers safely.",
  "jurisdiction": "Identify the building owner or facility manager and the local building, fire or accessibility authority. Public information requests must not seek restricted security layouts or sensitive operational details.",
  "categories": [
    "Public evacuation information",
    "Accessible evacuation arrangements",
    "Blocked exit or route report",
    "Assembly-area accessibility",
    "Evacuation assistance enquiry",
    "Facility response or correction"
  ],
  "stages": [
    {
      "title": "Identify the public facility",
      "detail": "Record the public building category and responsible owner or facility manager without collecting personal visitor details."
    },
    {
      "title": "Define the information request",
      "detail": "Ask for publicly shareable evacuation instructions, accessible exit information and public assistance arrangements."
    },
    {
      "title": "Respect disclosure boundaries",
      "detail": "Do not request restricted floor plans, security controls, access codes, staff rosters or sensitive building vulnerabilities."
    },
    {
      "title": "Report an observed barrier",
      "detail": "Describe the public area, date and barrier, such as a blocked exit or inaccessible route, without entering restricted areas."
    },
    {
      "title": "Route the request safely",
      "detail": "Use the facility manager or competent local building, fire or accessibility authority's published channel."
    }
  ],
  "checklist": [
    {
      "id": "facility",
      "label": "Public building category and facility owner identified",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "request",
      "label": "Request limited to publicly shareable information",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "access",
      "label": "Accessibility information requested in an appropriate format",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "barrier",
      "label": "Any observed obstruction described factually",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "privacy",
      "label": "No visitor, staff or sensitive security details included",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "authority",
      "label": "Competent facility or local authority identified",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "acknowledgement",
      "label": "Official acknowledgement retained privately",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    }
  ],
  "evidence": [
    "Public building name and general location",
    "Publicly visible barrier description and observation date",
    "Accessible-format request and response reference",
    "Official policy or public notice URL",
    "Facility manager or authority channel"
  ],
  "scenarios": [
    {
      "title": "A floor plan is requested",
      "detail": "Ask only for public evacuation instructions and accessibility arrangements. Do not seek restricted layouts or security-sensitive information."
    },
    {
      "title": "An exit appears obstructed",
      "detail": "Do not enter a restricted area or attempt to move equipment. Notify facility staff or the published emergency/safety channel."
    },
    {
      "title": "Accessibility arrangements are unclear",
      "detail": "Ask the facility manager for publicly shareable assistance procedures and an accessible version of the guidance."
    }
  ],
  "privacy": [
    "Do not publish detailed floor plans, access-control information, security weaknesses or sensitive assembly procedures.",
    "Do not collect visitor names, medical details, disability diagnoses or staff personal contact details.",
    "For an immediate danger, follow posted local emergency instructions and contact the locally designated emergency service."
  ],
  "sources": [
    "Building owner or facility manager's official website and public notices.",
    "State/UT fire and emergency services department: use its official website for public safety guidance.",
    "Local urban development, building control or accessibility authority: confirm the competent office and current process."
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
