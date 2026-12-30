export const FEATURE={
  "title": "[NSOC26][level3][feature] Government apprenticeship stipend delay and employer escalation planner",
  "summary": "Help apprentices organise stipend payment records, identify the responsible training or employer authority and prepare a documented grievance for delayed, partial or disputed payments.",
  "jurisdiction": "Central and State apprenticeship pathways, contract terms and stipend rules can differ. Confirm the applicable scheme, training establishment and current official guidance; this planner does not calculate entitlement or determine employer liability.",
  "categories": [
    "Delayed stipend payment",
    "Partial stipend payment",
    "Attendance or record mismatch",
    "Apprenticeship contract query",
    "Employer or establishment escalation",
    "Training authority grievance"
  ],
  "stages": [
    {
      "title": "Identify the apprenticeship pathway",
      "detail": "Confirm whether the apprenticeship is registered under the central or State system and identify the training authority."
    },
    {
      "title": "Check contract and current stipend rules",
      "detail": "Read the registered contract and current official stipend notification; do not rely on an old general rate."
    },
    {
      "title": "Reconcile attendance and payment periods",
      "detail": "Compare the relevant month, attendance record and payment advice without entering bank credentials."
    },
    {
      "title": "Prepare a factual employer enquiry",
      "detail": "List the period, reported amount and missing or partial payment issue with private identifiers removed."
    },
    {
      "title": "Escalate through official channels",
      "detail": "Use the establishment, apprenticeship adviser or designated government grievance route and retain the acknowledgement."
    }
  ],
  "checklist": [
    {
      "id": "pathway",
      "label": "Central or State apprenticeship route identified",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "contract",
      "label": "Registered contract and training establishment confirmed",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "rule",
      "label": "Current official stipend rule or notification checked",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "period",
      "label": "Affected stipend month and attendance period recorded",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "payment",
      "label": "Payment advice reconciled without bank credentials",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "privacy",
      "label": "Apprentice and bank identifiers kept private",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "escalation",
      "label": "Official employer or training authority route confirmed",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    }
  ],
  "evidence": [
    "Apprenticeship programme and training establishment type",
    "Contract or registration reference kept privately",
    "Relevant stipend month and attendance period",
    "Official stipend notification URL and date",
    "Employer or authority grievance acknowledgement"
  ],
  "scenarios": [
    {
      "title": "Stipend is delayed for one month",
      "detail": "Check the contract, attendance confirmation and current payment notice before asking the establishment for a written status."
    },
    {
      "title": "Only part of the expected amount was received",
      "detail": "Ask the training authority to explain the calculation and applicable deductions using the official scheme rules."
    },
    {
      "title": "Employer and training authority disagree",
      "detail": "Request clarification from the apprenticeship adviser or designated government authority and retain both written responses."
    }
  ],
  "privacy": [
    "Do not enter bank account numbers, UPI identifiers, passwords, OTPs or full apprentice identity numbers.",
    "Do not publish employer allegations without a documented factual basis.",
    "This planner does not calculate legal dues, confirm attendance or guarantee stipend payment."
  ],
  "sources": [
    "Ministry of Skill Development and Entrepreneurship: https://www.msde.gov.in/ — apprenticeship policy and institutional information.",
    "Apprenticeship India: https://www.apprenticeshipindia.gov.in/ — official apprenticeship portal and notices.",
    "Relevant State Apprenticeship Adviser or designated State/UT skill development department."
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
