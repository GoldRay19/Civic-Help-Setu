export const FEATURE = {
  "title": "[NSOC26][level3][feature] Public mangrove protection violation reporting and authority routing",
  "summary": "Help residents prepare a safe, factual report about suspected damage to protected mangrove areas and identify the responsible forest, coastal or local authority.",
  "jurisdiction": "Protected-area boundaries and authority responsibilities can overlap across forest, coastal zone, environment and district agencies. Never expose sensitive habitat coordinates or present an unverified report as a confirmed violation.",
  "categories": [
    "Suspected vegetation damage",
    "Waste dumping or pollution",
    "Unauthorised access concern",
    "Boundary or protection-status enquiry",
    "Restoration or protection request",
    "Authority acknowledgement"
  ],
  "stages": [
    {
      "title": "Describe the general area safely",
      "detail": "Use a broad public locality or landmark; do not publish exact coordinates of sensitive habitat or nesting areas."
    },
    {
      "title": "Check public protection information",
      "detail": "Consult official forest, coastal zone and local authority notices for the relevant jurisdiction."
    },
    {
      "title": "Separate observation from conclusion",
      "detail": "Record what was directly observed and when. Avoid asserting intent, ownership or legal violation."
    },
    {
      "title": "Identify the competent authority",
      "detail": "Use official jurisdiction maps or department contact directories; overlapping boundaries may require referral."
    },
    {
      "title": "Submit and track the report",
      "detail": "Use the published forest or coastal authority complaint channel and retain the acknowledgement privately."
    }
  ],
  "checklist": [
    {
      "id": "locality",
      "label": "General locality recorded without sensitive coordinates",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "status",
      "label": "Public protection or boundary source checked",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "observation",
      "label": "Direct observation separated from assumptions",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "evidence",
      "label": "Evidence handled without entering restricted habitat",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "authority",
      "label": "Forest, coastal or district authority identified",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "routing",
      "label": "Overlapping jurisdiction checked",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "acknowledgement",
      "label": "Official complaint reference retained privately",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    }
  ],
  "evidence": [
    "Broad public locality and observation date",
    "Non-sensitive description of the observed condition",
    "Official protected-area or coastal notice URL",
    "Photograph only where lawful and safe",
    "Complaint acknowledgement or referral reference"
  ],
  "scenarios": [
    {
      "title": "The boundary is unclear",
      "detail": "Ask the district forest or coastal authority to confirm the applicable public boundary; do not publish guessed coordinates."
    },
    {
      "title": "A report is based on a social-media post",
      "detail": "Treat it as unverified information and seek an official notice or direct safe observation before filing a factual report."
    },
    {
      "title": "More than one agency appears responsible",
      "detail": "Submit through the published local channel and ask for formal referral to the competent agency."
    }
  ],
  "privacy": [
    "Do not publish exact coordinates, access paths or sensitive habitat features that could facilitate disturbance.",
    "Do not enter restricted, tidal or unsafe areas to gather evidence.",
    "Do not identify private individuals or label an allegation as a confirmed violation without an official finding."
  ],
  "sources": [
    "State Forest Department and district forest office official portals.",
    "State Coastal Zone Management Authority official notices and public maps.",
    "Ministry of Environment, Forest and Climate Change: https://moef.gov.in/ — policy and institutional information."
  ]
};
export const RECORD_STATUSES = Object.freeze(['Unverified','Reviewed recently','Aging source','Outdated source','Date needs checking']);
export function parseIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return null;
  const date = new Date(value + 'T00:00:00.000Z');
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0,10) !== value ? null : date;
}
export function isSafeSourceUrl(value) {
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password; } catch { return false; }
}
export function validateRecord(record) {
  const errors=[];
  if (!String(record?.title || '').trim()) errors.push('A public record title is required.');
  if (!String(record?.jurisdiction || '').trim()) errors.push('A State/UT, district or local authority is required.');
  if (!isSafeSourceUrl(record?.sourceUrl || '')) errors.push('Enter an HTTPS source URL without embedded credentials.');
  if (record?.publicationDate && !parseIsoDate(record.publicationDate)) errors.push('Publication date must be a valid calendar date.');
  if (record?.lastChecked && !parseIsoDate(record.lastChecked)) errors.push('Last-checked date must be a valid calendar date.');
  if (record?.publicationDate && record?.lastChecked && parseIsoDate(record.publicationDate) && parseIsoDate(record.lastChecked) && parseIsoDate(record.lastChecked) < parseIsoDate(record.publicationDate)) errors.push('Last-checked date cannot be earlier than the publication date.');
  return errors;
}
export function classifyRecord(record,today=new Date()) {
  if (!record?.sourceUrl || !isSafeSourceUrl(record.sourceUrl) || !record?.lastChecked) return 'Unverified';
  const checked=parseIsoDate(record.lastChecked), current=new Date(Date.UTC(today.getUTCFullYear(),today.getUTCMonth(),today.getUTCDate()));
  if (!checked || checked>current) return 'Date needs checking';
  const age=Math.floor((current.getTime()-checked.getTime())/86400000);
  if (age>365) return 'Outdated source';
  if (age>180) return 'Aging source';
  return 'Reviewed recently';
}
export function filterRecords(records,filters={}) {
  const query=String(filters.query||'').trim().toLowerCase();
  return records.filter(record=>{const text=[record.title,record.jurisdiction,record.category,record.notes].join(' ').toLowerCase();return (!query||text.includes(query))&&(!filters.category||record.category===filters.category)&&(!filters.status||classifyRecord(record,filters.today)===filters.status);});
}
export function summarizeRecords(records,today=new Date()) {
  return records.reduce((result,record)=>{result.total+=1;const state=classifyRecord(record,today);result[state]=(result[state]||0)+1;return result;},{total:0,'Unverified':0,'Reviewed recently':0,'Aging source':0,'Outdated source':0,'Date needs checking':0});
}
export function buildPreparationNote({jurisdiction,concern,notes,records=[]}) {
  const safe=value=>String(value||'').trim().replace(/[<>]/g,'').slice(0,600);
  return [FEATURE.title,'','Jurisdiction: '+(safe(jurisdiction)||'To be confirmed'),'Concern / request: '+(safe(concern)||'Not specified'),'','Public source records:',...(records.length?records.map(item=>'- '+safe(item.title)+' | '+safe(item.sourceUrl)+' | '+classifyRecord(item)):['- None added in this session']),'','Observations: '+(safe(notes)||'None'),'','Please confirm the applicable process, responsible office and current public information. This is a citizen-prepared enquiry, not an official finding or submission.'].join('\n');
}
