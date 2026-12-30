export const FEATURE = {
  "title": "[NSOC26][level3][feature] Public building elevator inspection and safety complaint navigator",
  "summary": "Help users identify the authority responsible for elevator registration, inspection and maintenance complaints in public buildings, and prepare a factual safety report.",
  "jurisdiction": "Lift and elevator regulation differs by State/UT and may involve a lift inspector, electrical inspector, municipal building authority or other designated office. Confirm the current competent authority locally.",
  "categories": [
    "Inspection certificate enquiry",
    "Registration or licence record",
    "Maintenance complaint",
    "Lift breakdown report",
    "Suspected safety hazard",
    "Authority response or follow-up"
  ],
  "stages": [
    {
      "title": "Describe the facility type",
      "detail": "Identify whether the lift is in a residential, commercial, institutional or other public facility."
    },
    {
      "title": "Identify the competent authority",
      "detail": "Check the State/UT lift or elevator law, official inspector directory and local building authority guidance."
    },
    {
      "title": "Check public inspection information",
      "detail": "Ask for publicly disclosable registration, inspection or certificate details; do not assume a missing record proves non-compliance."
    },
    {
      "title": "Prepare a factual report",
      "detail": "Record the public facility, lift identifier if displayed, observation date and nature of the issue."
    },
    {
      "title": "Escalate through official channels",
      "detail": "Use facility management for immediate site notification and the designated inspector or authority for formal follow-up."
    }
  ],
  "checklist": [
    {
      "id": "facility",
      "label": "Residential, commercial or public facility type recorded",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "jurisdiction",
      "label": "State/UT rules and competent inspector checked",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "identifier",
      "label": "Only publicly displayed lift or building reference recorded",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "issue",
      "label": "Breakdown, maintenance concern and immediate hazard distinguished",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "evidence",
      "label": "Observation date and factual description prepared",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "privacy",
      "label": "No unnecessary resident, passenger or technician information included",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "followup",
      "label": "Official complaint acknowledgement and next step recorded",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    }
  ],
  "evidence": [
    "Facility type and general public location",
    "Publicly displayed lift identification, if available",
    "Date and non-technical description of the concern",
    "Public inspection notice or certificate reference",
    "Facility or authority acknowledgement"
  ],
  "scenarios": [
    {
      "title": "A lift is out of service",
      "detail": "Notify facility management and use its published assistance process. Do not attempt to operate or repair the lift."
    },
    {
      "title": "A certificate is not displayed",
      "detail": "Ask the competent authority or facility manager how public inspection status may be confirmed; do not conclude that the lift is unregistered."
    },
    {
      "title": "The responsible inspector is unclear",
      "detail": "Check the State/UT government's official lift or electrical inspector directory and ask the building authority to confirm jurisdiction."
    }
  ],
  "privacy": [
    "Do not collect passenger names, phone numbers, health information or identity documents.",
    "Do not publish access codes, maintenance keys, technical bypass instructions or security-sensitive equipment details.",
    "If a person is trapped or faces immediate danger, use the facility's emergency instructions and locally published emergency service."
  ],
  "sources": [
    "State/UT lift inspector, electrical inspector or labour/building department official portal.",
    "Municipal building control or public facility management official notices.",
    "National Government Services Portal: https://services.india.gov.in/ — discovery starting point for State/UT services."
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
