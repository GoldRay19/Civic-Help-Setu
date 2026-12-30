export const FEATURE={
  "title": "[NSOC26][level3][feature] Maternity benefit application and workplace grievance navigator",
  "summary": "Help workers understand maternity benefit pathways, identify documents to confirm, prepare employer communication and locate official workplace grievance channels.",
  "jurisdiction": "Statutory maternity entitlements and scheme-specific benefits are distinct and depend on employment category, establishment coverage and current law. Confirm applicability and deadlines with the competent labour authority; this navigator does not determine eligibility.",
  "categories": [
    "Statutory maternity benefit enquiry",
    "Scheme-specific benefit information",
    "Employer communication preparation",
    "Workplace grievance",
    "Document or service record correction",
    "Labour authority escalation"
  ],
  "stages": [
    {
      "title": "Identify the employment pathway",
      "detail": "Record whether the question concerns an organised establishment, eligible unorganised worker pathway or a specific public scheme."
    },
    {
      "title": "Check the applicable law or scheme",
      "detail": "Use current official labour department guidance and distinguish statutory rights from scheme-specific assistance."
    },
    {
      "title": "Confirm coverage and eligibility factors",
      "detail": "Check establishment coverage, qualifying conditions and notice requirements with the competent authority."
    },
    {
      "title": "Prepare a privacy-safe document checklist",
      "detail": "List document categories from official guidance without entering medical details, identity numbers or bank information."
    },
    {
      "title": "Route a workplace grievance",
      "detail": "Use the establishment's published process or competent labour authority channel and retain the acknowledgement privately."
    }
  ],
  "checklist": [
    {
      "id": "pathway",
      "label": "Employment category and possible benefit pathway identified",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "law",
      "label": "Current statutory or scheme source checked",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "coverage",
      "label": "Establishment coverage and qualifying conditions confirmed",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "documents",
      "label": "Official document checklist and accepted alternatives reviewed",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "notice",
      "label": "Notice and time-limit requirements confirmed",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "privacy",
      "label": "Medical and personal identifiers kept private",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "grievance",
      "label": "Competent labour authority and official channel identified",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    }
  ],
  "evidence": [
    "Official law, rule or scheme notice URL",
    "Employment category and establishment type (non-identifying)",
    "Published document checklist and notice date",
    "Employer policy or communication reference without personal details",
    "Official grievance acknowledgement"
  ],
  "scenarios": [
    {
      "title": "A statutory benefit and a scheme are both mentioned",
      "detail": "Check each pathway separately and do not assume that a scheme replaces statutory entitlements."
    },
    {
      "title": "An employer disputes coverage",
      "detail": "Ask the competent labour authority which establishment and worker coverage rules apply."
    },
    {
      "title": "A document is requested that contains medical information",
      "detail": "Share it only through the official secure channel when required; do not enter it into this preparation tool."
    }
  ],
  "privacy": [
    "Do not enter pregnancy details, medical records, diagnosis, identity numbers, bank details or employer login credentials.",
    "Do not publish names or personal details of workers or workplace complainants.",
    "This guide does not determine legal entitlement, calculate benefit amounts or replace advice from a competent authority."
  ],
  "sources": [
    "Ministry of Labour and Employment: https://labour.gov.in/ — official labour laws, schemes and department information.",
    "State/UT Labour Department and Chief Inspectorate official portals.",
    "Employees' State Insurance Corporation: https://www.esic.gov.in/ — official information where the relevant employment pathway is covered."
  ]
};
export const RECORD_STATUSES=Object.freeze(['Unverified','Reviewed recently','Aging source','Outdated source','Date needs checking']);
export function parseIsoDate(value){if(!/^\d{4}-\d{2}-\d{2}$/.test(String(value||'')))return null;const date=new Date(value+'T00:00:00.000Z');return Number.isNaN(date.getTime())||date.toISOString().slice(0,10)!==value?null:date;}
export function isSafeSourceUrl(value){try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password;}catch{return false;}}
export function validateRecord(record){const errors=[];if(!String(record?.title||'').trim())errors.push('A public record title is required.');if(!String(record?.jurisdiction||'').trim())errors.push('A State/UT, district or local authority is required.');if(!isSafeSourceUrl(record?.sourceUrl||''))errors.push('Enter an HTTPS source URL without embedded credentials.');if(record?.publicationDate&&!parseIsoDate(record.publicationDate))errors.push('Publication date must be a valid calendar date.');if(record?.lastChecked&&!parseIsoDate(record.lastChecked))errors.push('Last-checked date must be a valid calendar date.');if(record?.publicationDate&&record?.lastChecked&&parseIsoDate(record.publicationDate)&&parseIsoDate(record.lastChecked)&&parseIsoDate(record.lastChecked)<parseIsoDate(record.publicationDate))errors.push('Last-checked date cannot be earlier than the publication date.');return errors;}
export function classifyRecord(record,today=new Date()){if(!record?.sourceUrl||!isSafeSourceUrl(record.sourceUrl)||!record?.lastChecked)return 'Unverified';const checked=parseIsoDate(record.lastChecked),current=new Date(Date.UTC(today.getUTCFullYear(),today.getUTCMonth(),today.getUTCDate()));if(!checked||checked>current)return 'Date needs checking';const age=Math.floor((current.getTime()-checked.getTime())/86400000);if(age>365)return 'Outdated source';if(age>180)return 'Aging source';return 'Reviewed recently';}
export function filterRecords(records,filters={}){const query=String(filters.query||'').trim().toLowerCase();return records.filter(record=>{const text=[record.title,record.jurisdiction,record.category,record.notes].join(' ').toLowerCase();return(!query||text.includes(query))&&(!filters.category||record.category===filters.category)&&(!filters.status||classifyRecord(record,filters.today)===filters.status);});}
export function summarizeRecords(records,today=new Date()){return records.reduce((result,record)=>{result.total++;const state=classifyRecord(record,today);result[state]=(result[state]||0)+1;return result;},{total:0,'Unverified':0,'Reviewed recently':0,'Aging source':0,'Outdated source':0,'Date needs checking':0});}
export function buildPreparationNote({jurisdiction,concern,notes,records=[]}){const safe=value=>String(value||'').trim().replace(/[<>]/g,'').slice(0,600);return[FEATURE.title,'','Jurisdiction: '+(safe(jurisdiction)||'To be confirmed'),'Concern / request: '+(safe(concern)||'Not specified'),'','Public source records:',...(records.length?records.map(item=>'- '+safe(item.title)+' | '+safe(item.sourceUrl)+' | '+classifyRecord(item)):['- None added in this session']),'','Observations: '+(safe(notes)||'None'),'','Please confirm the applicable process, responsible office and current public information. This is a citizen-prepared enquiry, not an official finding or submission.'].join('\n');}
