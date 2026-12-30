export const FEATURE={
  "title": "[NSOC26][level3][feature] Unorganised worker identity and welfare record correction guide",
  "summary": "Help workers understand how to correct mismatched identity, bank, occupation or contact details in official welfare registrations and identify the authority that owns each record.",
  "jurisdiction": "Record ownership differs across worker registration, welfare boards, bank seeding and State/UT schemes. Confirm the issuing department and official correction route before sharing any sensitive document.",
  "categories": [
    "Name or identity-record mismatch",
    "Bank or payment detail correction",
    "Occupation or work-category correction",
    "Contact detail correction",
    "Duplicate or inaccessible profile",
    "Official portal or authority escalation"
  ],
  "stages": [
    {
      "title": "Identify the affected record",
      "detail": "Distinguish the worker registration, welfare board, bank record and scheme account that appears inconsistent."
    },
    {
      "title": "Find the record owner",
      "detail": "Use the official portal or department notice to identify which authority maintains the specific record."
    },
    {
      "title": "Check the correction process",
      "detail": "Review the current official correction form, accepted alternatives and whether an in-person visit is required."
    },
    {
      "title": "Protect sensitive documents",
      "detail": "Keep identity, bank and contact records private; submit them only through the verified secure government channel when required."
    },
    {
      "title": "Track the correction request",
      "detail": "Retain the official acknowledgement and use the record-owning department's published follow-up route."
    }
  ],
  "checklist": [
    {
      "id": "record",
      "label": "Affected registration or welfare record identified",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "owner",
      "label": "Record-owning authority confirmed",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "mismatch",
      "label": "Name, bank, occupation or contact mismatch classified",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "process",
      "label": "Current correction instructions and alternatives reviewed",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "portal",
      "label": "Official portal domain verified independently",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "privacy",
      "label": "Sensitive documents and identifiers kept out of this tool",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "acknowledgement",
      "label": "Correction reference retained privately",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    }
  ],
  "evidence": [
    "Name of the official record or registration type",
    "Record-owning department and portal URL",
    "Public correction instruction or form title",
    "Non-sensitive description of the mismatch type",
    "Official acknowledgement reference"
  ],
  "scenarios": [
    {
      "title": "A name differs across two official records",
      "detail": "Ask each record owner which source record controls the correction and whether supporting evidence is required."
    },
    {
      "title": "A bank detail correction is requested",
      "detail": "Use only the verified official portal or bank channel; never share account numbers, OTPs or PINs in this workspace."
    },
    {
      "title": "The correction portal is unavailable",
      "detail": "Use the department's published help desk or office route and retain the date of the attempt."
    }
  ],
  "privacy": [
    "Never enter Aadhaar, PAN, bank account numbers, IFSC plus account details, passwords, OTPs or document scans.",
    "Do not share personal worker identifiers with unofficial agents or public groups.",
    "This guide does not change an official record or guarantee correction or benefit continuity."
  ],
  "sources": [
    "Ministry of Labour and Employment: https://labour.gov.in/ — official worker and labour welfare information.",
    "e-Shram official portal: https://eshram.gov.in/ — use only for applicable e-Shram record guidance.",
    "Relevant State/UT Labour Department and welfare board official portals."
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
