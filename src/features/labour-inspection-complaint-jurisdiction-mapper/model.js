export const FEATURE={
  "title": "[NSOC26][level3][feature] Labour inspection complaint preparation and jurisdiction mapper",
  "summary": "Help workers organise concerns about wages, safety, working conditions and establishments, and identify the labour authority based on State, sector and establishment type.",
  "jurisdiction": "Labour jurisdiction can depend on State/central sphere, industry, establishment type and the subject of the complaint. Distinguish information requests, conciliation and formal complaints; confirm the competent office from current official sources.",
  "categories": [
    "Wage or payment concern",
    "Workplace safety concern",
    "Working conditions complaint",
    "Establishment registration or compliance query",
    "Conciliation or dispute support",
    "Jurisdiction clarification"
  ],
  "stages": [
    {
      "title": "Classify the concern",
      "detail": "Separate wage, safety, working-condition and establishment compliance issues so each can be routed appropriately."
    },
    {
      "title": "Identify the establishment context",
      "detail": "Record the State/UT, sector and establishment type without entering employer login or worker identity details."
    },
    {
      "title": "Check central or State jurisdiction",
      "detail": "Use official labour department and ministry guidance to determine whether the matter falls under a central or State authority."
    },
    {
      "title": "Choose the correct process",
      "detail": "Distinguish a request for information, conciliation, inspector complaint or other formal process."
    },
    {
      "title": "Prepare and submit securely",
      "detail": "Use the authority's official channel and share personal or employment documents only where required through secure official systems."
    }
  ],
  "checklist": [
    {
      "id": "concern",
      "label": "Wage, safety, conditions or establishment issue classified",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "state",
      "label": "State/UT and work location identified",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "sector",
      "label": "Sector and establishment type recorded",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "sphere",
      "label": "Central or State labour jurisdiction checked",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "process",
      "label": "Information, conciliation and formal complaint routes distinguished",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "privacy",
      "label": "Confidential worker information minimised",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "channel",
      "label": "Official complaint or escalation channel confirmed",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    }
  ],
  "evidence": [
    "State/UT and broad work location",
    "Establishment type and sector",
    "Date and factual description of concern",
    "Relevant public labour rule or authority source",
    "Official complaint or conciliation acknowledgement"
  ],
  "scenarios": [
    {
      "title": "The employer operates in multiple States",
      "detail": "Check the specific establishment and work location; do not assume the head office determines every complaint route."
    },
    {
      "title": "The issue may involve both wages and safety",
      "detail": "Record the issues separately and ask the competent authority whether parallel routes are needed."
    },
    {
      "title": "The responsible office is unclear",
      "detail": "Use the State Labour Department or central labour authority's official directory and request jurisdiction clarification."
    }
  ],
  "privacy": [
    "Do not publish worker names, phone numbers, identity numbers, payroll records or private employment documents.",
    "Do not enter passwords, OTPs or employer portal credentials.",
    "This mapper provides preparation guidance and does not file a complaint, initiate an inspection or determine a legal violation."
  ],
  "sources": [
    "Ministry of Labour and Employment: https://labour.gov.in/ — central labour policy and authority information.",
    "State/UT Labour Department and labour commissioner official portals.",
    "Chief Labour Commissioner (Central): https://clc.gov.in/ — central sphere labour administration information."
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
