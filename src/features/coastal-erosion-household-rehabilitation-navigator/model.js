export const FEATURE = {
  "title": "[NSOC26][level3][feature] Coastal erosion affected household rehabilitation service navigator",
  "summary": "Guide households seeking official information about coastal erosion assessments, rehabilitation support, relocation procedures and grievance channels.",
  "jurisdiction": "District administration, coastal authorities and welfare departments may have different responsibilities. Programme eligibility, rehabilitation terms and relocation processes must be confirmed from current State/UT and local orders.",
  "categories": [
    "Coastal erosion assessment",
    "Rehabilitation or relief programme",
    "Relocation procedure",
    "Household document checklist",
    "Grievance or appeal",
    "District programme notice"
  ],
  "stages": [
    {
      "title": "Identify the locality and public authority",
      "detail": "Record the district, coastal locality and public agency named in a current official notice."
    },
    {
      "title": "Find the official assessment process",
      "detail": "Check whether a district or coastal authority has published an assessment, survey or rehabilitation notice."
    },
    {
      "title": "Separate programme pathways",
      "detail": "Distinguish emergency relief, rehabilitation, relocation and general welfare support."
    },
    {
      "title": "Prepare a privacy-safe checklist",
      "detail": "List documents mentioned by the official programme without uploading identity, land or bank records to this tool."
    },
    {
      "title": "Ask about review and grievance options",
      "detail": "Use the district administration or designated programme authority's published channel to ask about status or corrections."
    }
  ],
  "checklist": [
    {
      "id": "locality",
      "label": "District and coastal locality identified",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "notice",
      "label": "Current official assessment or programme notice located",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "pathway",
      "label": "Relief, rehabilitation and relocation processes distinguished",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "documents",
      "label": "Current official document list checked",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "eligibility",
      "label": "No individual eligibility assumption made",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "privacy",
      "label": "Household and land records kept private",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "grievance",
      "label": "Review or appeal channel confirmed",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    }
  ],
  "evidence": [
    "District and broad coastal locality",
    "Official assessment or programme notice URL",
    "Publication and effective dates",
    "Document checklist title from the authority",
    "Acknowledgement or appeal reference kept privately"
  ],
  "scenarios": [
    {
      "title": "No locality-specific scheme is listed",
      "detail": "Ask the district administration whether a current assessment or programme applies. Do not assume that a neighbouring district's scheme applies."
    },
    {
      "title": "A household record has an error",
      "detail": "Ask the programme office for its correction process and accepted alternatives; do not share identity documents here."
    },
    {
      "title": "Relocation is discussed but no order is published",
      "detail": "Request the official policy, competent authority and written process before making decisions."
    }
  ],
  "privacy": [
    "Do not enter household names, full addresses, identity numbers, bank details or land-document scans.",
    "Do not publish exact locations of vulnerable households or temporary accommodation.",
    "This navigator does not determine eligibility, approve rehabilitation or guarantee compensation."
  ],
  "sources": [
    "District administration and State/UT disaster management authority official notices.",
    "State Coastal Zone Management Authority and relevant coastal department portal.",
    "National Disaster Management Authority: https://ndma.gov.in/ — public disaster preparedness and institutional links."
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
