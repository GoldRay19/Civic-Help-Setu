export const FEATURE={
  "title": "[NSOC26][level3][feature] Disaster compensation application evidence and appeal planner",
  "summary": "Help applicants organise official disaster relief or compensation requirements, inspection records, acknowledgement receipts and correction or appeal questions.",
  "jurisdiction": "Relief and compensation pathways vary by disaster type, State/UT orders and scheme rules. Eligibility, award amounts and deadlines must be checked against the current official notice; this planner does not promise approval.",
  "categories": [
    "Relief or compensation scheme notice",
    "Application evidence checklist",
    "Inspection or damage assessment",
    "Acknowledgement or status query",
    "Correction or appeal request",
    "Payment or decision clarification"
  ],
  "stages": [
    {
      "title": "Identify the relevant programme",
      "detail": "Find the official State/UT or district order for the disaster and type of assistance."
    },
    {
      "title": "Check current eligibility and deadlines",
      "detail": "Read the applicable notice and distinguish general relief guidance from scheme-specific eligibility conditions."
    },
    {
      "title": "Organise application evidence",
      "detail": "Use the authority's document list and keep identity, bank and ownership records private."
    },
    {
      "title": "Track inspection and acknowledgement",
      "detail": "Record the public application reference privately and ask the office how inspection records or missing documents may be reviewed."
    },
    {
      "title": "Prepare a correction or appeal query",
      "detail": "Use the written order to identify the review authority, time limit and official submission channel."
    }
  ],
  "checklist": [
    {
      "id": "programme",
      "label": "Official disaster and compensation programme identified",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "notice",
      "label": "Current scheme order and publication date checked",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "eligibility",
      "label": "Eligibility not assumed from general guidance",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "documents",
      "label": "Official evidence checklist reviewed",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "inspection",
      "label": "Inspection or assessment record status checked",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "deadline",
      "label": "Review or appeal deadline confirmed from current order",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "privacy",
      "label": "Identity, bank and household records kept private",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    }
  ],
  "evidence": [
    "Official scheme order and issuing authority",
    "Public document checklist title and date",
    "Application acknowledgement reference retained privately",
    "Inspection or damage assessment reference",
    "Decision letter date and published review route"
  ],
  "scenarios": [
    {
      "title": "Inspection has not occurred",
      "detail": "Ask the district or programme office for the official inspection status and any published follow-up process."
    },
    {
      "title": "A document is missing",
      "detail": "Check the current scheme notice for accepted alternatives and correction windows; do not send originals to unofficial intermediaries."
    },
    {
      "title": "An application is delayed or declined",
      "detail": "Request the written reason and applicable review or appeal route from the responsible authority."
    }
  ],
  "privacy": [
    "Never enter Aadhaar, PAN, bank account numbers, OTPs, passwords or full household identifiers.",
    "Do not upload damage photographs that reveal sensitive personal documents or exact household security details.",
    "The planner does not determine eligibility, approve claims or guarantee compensation."
  ],
  "sources": [
    "State/UT Disaster Management Department and District Disaster Management Authority official notices.",
    "Official department or district relief / compensation portal for the relevant disaster.",
    "National Disaster Management Authority: https://ndma.gov.in/ — public disaster management guidance."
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
