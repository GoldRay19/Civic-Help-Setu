export const FEATURE = {
  "title": "[NSOC26][level3][feature] Urban animal birth control programme contract transparency explorer",
  "summary": "Organise publicly disclosed municipal animal birth control programme contracts, service areas, monitoring reports and grievance channels while separating contract claims from verified outcomes.",
  "jurisdiction": "Identify the municipal or urban local body responsible for the programme area. Contract boundaries, implementing agencies and monitoring arrangements vary locally; do not infer programme outcomes from a contract record alone.",
  "categories": [
    "Contract award or tender",
    "Programme service-area disclosure",
    "Monitoring or review report",
    "Contractor identity clarification",
    "Public grievance or complaint",
    "Programme correction or response"
  ],
  "stages": [
    {
      "title": "Identify the programme authority",
      "detail": "Start with the municipal veterinary, animal welfare or urban local body department named in an official programme notice."
    },
    {
      "title": "Locate contract disclosures",
      "detail": "Search the authority's procurement and contract pages for current awards, scope, amendments and service areas."
    },
    {
      "title": "Disambiguate contractor identity",
      "detail": "Compare the legal name, tender reference and contract period; distinguish contractors from partner organisations or subcontractors."
    },
    {
      "title": "Review monitoring disclosures",
      "detail": "Record publication dates and scope of public monitoring reports. Do not treat contractual targets as independently verified outcomes."
    },
    {
      "title": "Use the official grievance route",
      "detail": "Submit factual questions or service-area concerns through the responsible authority's published channel."
    }
  ],
  "checklist": [
    {
      "id": "authority",
      "label": "Municipal programme owner identified",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "contract",
      "label": "Official contract or tender reference located",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "period",
      "label": "Contract dates and amendments checked",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "operator",
      "label": "Contractor identity matched to official disclosure",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "area",
      "label": "Service boundary checked against a public source",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "monitoring",
      "label": "Monitoring report date and scope recorded",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "grievance",
      "label": "Official complaint channel confirmed",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    }
  ],
  "evidence": [
    "Public programme and municipal authority name",
    "Tender or contract reference and dates",
    "Published service-area description",
    "Monitoring report title and publication date",
    "Official grievance acknowledgement"
  ],
  "scenarios": [
    {
      "title": "A contractor has similar names in multiple records",
      "detail": "Compare legal entity details and tender references; ask the municipal authority to disambiguate before linking records."
    },
    {
      "title": "A monitoring report is missing",
      "detail": "Ask whether a report is published or available through the authority's records process. Do not infer programme failure."
    },
    {
      "title": "A service boundary appears to have changed",
      "detail": "Record the two dated public sources and request confirmation of the currently applicable area."
    }
  ],
  "privacy": [
    "Do not publish precise animal aggregation or capture locations that could expose animals or field teams to harm.",
    "Do not collect residents' phone numbers, addresses or identity details in public notes.",
    "Separate programme contract commitments from independently verified service outcomes."
  ],
  "sources": [
    "Municipal corporation or urban local body veterinary / animal welfare department official portal.",
    "Official procurement and contract disclosure portal for the relevant local authority.",
    "Animal Welfare Board of India: https://awbi.gov.in/ — national animal welfare information and institutional links."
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
