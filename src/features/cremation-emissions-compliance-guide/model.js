export const FEATURE = {
  "title": "[NSOC26][level3][feature] Public cremation emissions compliance and complaint information guide",
  "summary": "Explain how to find publicly disclosed environmental permissions, emissions information and inspection records for cremation facilities, and how to route factual complaints.",
  "jurisdiction": "Environmental permissions and complaint jurisdiction may involve a State Pollution Control Board, municipal authority or another designated regulator. Missing public records alone do not establish a violation.",
  "categories": [
    "Environmental consent or permission",
    "Emissions monitoring disclosure",
    "Inspection or compliance report",
    "Public nuisance or pollution complaint",
    "Facility response",
    "Public record correction"
  ],
  "stages": [
    {
      "title": "Identify the facility and authority",
      "detail": "Use the facility's public name and locality to identify the municipal owner and relevant State Pollution Control Board."
    },
    {
      "title": "Locate public environmental records",
      "detail": "Check official consent, inspection and monitoring disclosures where the regulator publishes them."
    },
    {
      "title": "Record provenance and dates",
      "detail": "Capture the issuing authority, document title, publication date, effective period and official URL."
    },
    {
      "title": "Describe an observed concern",
      "detail": "Separate direct observations from assumptions and avoid attributing a cause without evidence."
    },
    {
      "title": "Submit through the correct channel",
      "detail": "Use the State Pollution Control Board or local authority's official complaint process and retain its acknowledgement."
    }
  ],
  "checklist": [
    {
      "id": "facility",
      "label": "Public facility identity and locality confirmed",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "regulator",
      "label": "Relevant State Pollution Control Board or municipal authority identified",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "record",
      "label": "Public consent, inspection or monitoring record searched",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "provenance",
      "label": "Publisher, document date and source URL recorded",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "allegation",
      "label": "Observation distinguished from an unverified conclusion",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "privacy",
      "label": "Family and visitor personal information excluded",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "complaint",
      "label": "Official complaint channel and acknowledgement documented",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    }
  ],
  "evidence": [
    "Facility public name and general locality",
    "Date, time and factual description of an observed concern",
    "Official environmental consent or inspection URL",
    "Publication and effective dates shown on the record",
    "Complaint acknowledgement or regulator response"
  ],
  "scenarios": [
    {
      "title": "No emissions report is publicly available",
      "detail": "Ask the regulator how the relevant public record may be accessed. Do not describe the missing document as proof of non-compliance."
    },
    {
      "title": "A monitoring record is older than expected",
      "detail": "Record its publication date and ask whether a newer report or revised consent has been issued."
    },
    {
      "title": "A complaint involves a nearby sensitive event",
      "detail": "Describe the environmental observation without disclosing family, visitor or ceremony details."
    }
  ],
  "privacy": [
    "Do not collect names of bereaved families, visitors, or details about ceremonies.",
    "Do not publish precise personal location data or unverified allegations against operators.",
    "Use official regulator findings when describing compliance status; a user report is not a regulatory determination."
  ],
  "sources": [
    "Relevant State Pollution Control Board or Pollution Control Committee official portal.",
    "Municipal corporation or public cremation facility's official notices.",
    "Central Pollution Control Board: https://cpcb.nic.in/ — national environmental regulatory information and links."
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
