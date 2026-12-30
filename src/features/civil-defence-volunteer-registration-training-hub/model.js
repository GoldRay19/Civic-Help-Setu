export const FEATURE={
  "title": "[NSOC26][level3][feature] Civil defence volunteer registration and public training information hub",
  "summary": "Help residents find official civil defence volunteer registration information, public training schedules, eligibility guidance and district contact channels.",
  "jurisdiction": "Civil defence enrolment and training are administered through State/UT and district arrangements. Confirm current enrolment windows, eligibility and training details with the official authority; private training advertisements are not government registration.",
  "categories": [
    "Volunteer registration notice",
    "Eligibility or enrolment guidance",
    "Public training schedule",
    "District coverage information",
    "Official contact notice",
    "Programme correction or query"
  ],
  "stages": [
    {
      "title": "Identify the official civil defence authority",
      "detail": "Start with the State/UT Civil Defence department or district controller named on an official government portal."
    },
    {
      "title": "Check current enrolment conditions",
      "detail": "Review the current notice for eligibility, required documents, age conditions and application window."
    },
    {
      "title": "Distinguish official training",
      "detail": "Confirm that a course or schedule is published by the competent authority rather than a private advertisement."
    },
    {
      "title": "Prepare a privacy-safe checklist",
      "detail": "List only the document categories requested by the authority; do not enter identity or medical records here."
    },
    {
      "title": "Confirm district contacts and next steps",
      "detail": "Use the official district office channel to verify coverage, training dates and application status."
    }
  ],
  "checklist": [
    {
      "id": "authority",
      "label": "State/UT or district civil defence authority identified",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "notice",
      "label": "Current enrolment notice and dates checked",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "eligibility",
      "label": "Eligibility conditions read from official source",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "training",
      "label": "Training schedule verified with issuing authority",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "district",
      "label": "District coverage and contact channel confirmed",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "privacy",
      "label": "No identity or medical details entered",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "status",
      "label": "Official acknowledgement or next step recorded",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    }
  ],
  "evidence": [
    "Official enrolment notice URL and publication date",
    "State/UT and district authority name",
    "Public training schedule reference",
    "Official document checklist title",
    "Enquiry acknowledgement or contact reference"
  ],
  "scenarios": [
    {
      "title": "A private course claims government affiliation",
      "detail": "Verify the provider and programme through the official civil defence authority before paying or sharing information."
    },
    {
      "title": "The enrolment window has closed",
      "detail": "Ask the district office whether a later intake has been officially announced; do not rely on an old advertisement."
    },
    {
      "title": "A training date is missing",
      "detail": "Treat the schedule as unconfirmed until the issuing authority publishes a date."
    }
  ],
  "privacy": [
    "Do not collect identity documents, medical history, emergency contacts or personal phone numbers.",
    "Do not publish volunteer rosters, deployment locations or operational instructions.",
    "Do not pay intermediaries or rely on private advertisements as proof of government enrolment."
  ],
  "sources": [
    "State/UT Civil Defence department and district controller official portal.",
    "District administration official notices and public training calendars.",
    "Directorate General of Fire Services, Civil Defence & Home Guards: https://dgfscdhg.gov.in/ — official institutional information."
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
